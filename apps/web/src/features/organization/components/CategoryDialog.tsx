import { type Category, categoryNameSchema } from '@coorpus/rest-contract';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactElement, useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { toFormError } from '../../../lib/forms';
import { localizedResolver } from '../../../lib/validation';
import { Button } from '../../../ui/Button';
import { Field } from '../../../ui/Field';
import overlayStyles from '../../../ui/Overlay.module.css';
import { Select } from '../../../ui/Select';
import { TextField } from '../../../ui/TextField';
import { sessionStore } from '../../auth/session.store';
import { flattenTree, subtreeIds } from '../category-tree';
import { createCategory, updateCategory } from '../organization.api';
import { invalidateOrganization } from '../organization.queries';
import styles from './OrganizationDialog.module.css';

/** What the dialog opens for: a new category under a parent, or an edit. */
export type CategoryDialogTarget =
    | { readonly kind: 'create'; readonly parentId: string | null }
    | { readonly kind: 'edit'; readonly category: Category };

const categoryFormSchema = z.object({
    name: categoryNameSchema,
    /** Empty for the top level. */
    parentId: z.string(),
});

type CategoryForm = z.infer<typeof categoryFormSchema>;

interface CategoryDialogProps {
    readonly target: CategoryDialogTarget | null;
    readonly categories: readonly Category[];
    readonly onClose: () => void;
}

/** Adds a category, or renames and moves one. */
export function CategoryDialog({
    target,
    categories,
    onClose,
}: CategoryDialogProps): ReactElement {
    return (
        <Dialog.Root
            open={target !== null}
            onOpenChange={(next) => {
                if (!next) {
                    onClose();
                }
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay className={overlayStyles.scrim} />
                <Dialog.Content
                    className={overlayStyles.dialog}
                    aria-describedby={undefined}
                >
                    <Dialog.Title className={overlayStyles.dialogTitle}>
                        {target?.kind === 'edit' ? (
                            <Trans id="categories.edit">Edit category</Trans>
                        ) : (
                            <Trans id="categories.add">Add category</Trans>
                        )}
                    </Dialog.Title>
                    {target === null ? null : (
                        <CategoryFormBody
                            target={target}
                            categories={categories}
                            onDone={onClose}
                        />
                    )}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

interface CategoryFormBodyProps {
    readonly target: CategoryDialogTarget;
    readonly categories: readonly Category[];
    readonly onDone: () => void;
}

function CategoryFormBody({
    target,
    categories,
    onDone,
}: CategoryFormBodyProps): ReactElement {
    const queryClient = useQueryClient();
    const formId = useId();
    const parentFieldId = useId();
    const { t } = useLingui();
    const {
        register,
        control,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<CategoryForm>({
        resolver: localizedResolver(zodResolver(categoryFormSchema)),
        defaultValues:
            target.kind === 'edit'
                ? {
                      name: target.category.name,
                      parentId: target.category.parentId ?? '',
                  }
                : { name: '', parentId: target.parentId ?? '' },
    });

    // A category cannot move under itself or its sub-categories.
    const excluded =
        target.kind === 'edit'
            ? subtreeIds(target.category.id, categories)
            : new Set<string>();
    const parents = flattenTree(categories).filter(
        (node) => !excluded.has(node.category.id),
    );

    const submit = async (form: CategoryForm): Promise<void> => {
        const parentId = form.parentId === '' ? null : form.parentId;

        try {
            await sessionStore.authorizedRequest((accessToken) =>
                target.kind === 'edit'
                    ? updateCategory(
                          target.category.id,
                          { name: form.name, parentId },
                          accessToken,
                      )
                    : createCategory(
                          { name: form.name, parentId },
                          accessToken,
                      ),
            );
            // Renaming or moving a category changes how e-books sort by it.
            await invalidateOrganization(queryClient);
            onDone();
        } catch (caught: unknown) {
            setError('root', { message: toFormError(caught).message });
        }
    };

    return (
        <>
            <form
                id={formId}
                className={styles.form}
                noValidate
                onSubmit={(event) => {
                    void handleSubmit(submit)(event);
                }}
            >
                <TextField
                    label={t({ id: 'common.name', message: 'Name' })}
                    error={errors.name?.message}
                    {...register('name')}
                />
                <Field
                    id={parentFieldId}
                    label={t({ id: 'categories.parent', message: 'Parent' })}
                >
                    <Controller
                        control={control}
                        name="parentId"
                        render={({ field }) => (
                            <Select
                                id={parentFieldId}
                                value={field.value}
                                options={[
                                    {
                                        value: '',
                                        label: t({
                                            id: 'category.dialog.topLevel',
                                            message: '— Top level —',
                                        }),
                                    },
                                    ...parents.map((node) => ({
                                        value: node.category.id,
                                        label: node.category.name,
                                        depth: node.depth,
                                    })),
                                ]}
                                onChange={field.onChange}
                            />
                        )}
                    />
                </Field>
                {errors.root?.message === undefined ? null : (
                    <p role="alert" className={styles.error}>
                        {errors.root.message}
                    </p>
                )}
            </form>
            <div className={overlayStyles.dialogFooter}>
                <Dialog.Close asChild>
                    <Button variant="secondary">
                        <Trans id="common.cancel">Cancel</Trans>
                    </Button>
                </Dialog.Close>
                <Button type="submit" form={formId} disabled={isSubmitting}>
                    {target.kind === 'edit' ? (
                        <Trans id="common.save">Save</Trans>
                    ) : (
                        <Trans id="categories.add">Add category</Trans>
                    )}
                </Button>
            </div>
        </>
    );
}
