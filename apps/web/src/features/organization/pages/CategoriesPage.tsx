import type { Category } from '@coorpus/rest-contract';
import { t } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQueryClient } from '@tanstack/react-query';
import { type CSSProperties, type ReactElement, useState } from 'react';

import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { toFormError } from '../../../lib/forms';
import { Button } from '../../../ui/Button';
import responsiveStyles from '../../../ui/Responsive.module.css';
import { sessionStore } from '../../auth/session.store';
import { flattenTree, hasChildren } from '../category-tree';
import {
    CategoryDialog,
    type CategoryDialogTarget,
} from '../components/CategoryDialog';
import { ConfirmDeleteDialog } from '../components/ConfirmDeleteDialog';
import { deleteCategory } from '../organization.api';
import { CATEGORIES_QUERY_KEY, useCategories } from '../organization.queries';
import styles from './OrganizationPages.module.css';

/**
 * The category tree. Only an empty category, with no sub-categories and no e-books, can go.
 */
export function CategoriesPage(): ReactElement {
    const queryClient = useQueryClient();
    const { t } = useLingui();
    const { data, error, isPending } = useCategories();
    const [dialog, setDialog] = useState<CategoryDialogTarget | null>(null);
    const [deleting, setDeleting] = useState<Category | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const categories = data ?? [];

    const remove = async (category: Category): Promise<void> => {
        setActionError(null);

        try {
            await sessionStore.authorizedRequest((accessToken) =>
                deleteCategory(category.id, accessToken),
            );
            await queryClient.invalidateQueries({
                queryKey: CATEGORIES_QUERY_KEY,
            });
        } catch (caught: unknown) {
            setActionError(toFormError(caught).message);
        }
    };

    const addTopLevel = (): void => {
        setDialog({ kind: 'create', parentId: null });
    };

    return (
        <>
            <PageHeader withMenu>
                <PageTitle>
                    <Trans>Categories</Trans>
                </PageTitle>
                <PageHeaderSpacer />
                <span className={responsiveStyles.desktopOnly}>
                    <Button leadingIcon="add" onClick={addTopLevel}>
                        <Trans>Add category</Trans>
                    </Button>
                </span>
                <span className={responsiveStyles.mobileOnly}>
                    <HeaderIconButton
                        icon="add"
                        label={t`Add category`}
                        variant="primary"
                        onClick={addTopLevel}
                    />
                </span>
            </PageHeader>
            <main className={styles.content}>
                {isPending ? (
                    <p className={styles.notice}>
                        <Trans>Loading…</Trans>
                    </p>
                ) : null}
                {error === null ? null : (
                    <p role="alert" className={styles.error}>
                        {error.message}
                    </p>
                )}
                {actionError === null ? null : (
                    <p role="alert" className={styles.error}>
                        {actionError}
                    </p>
                )}
                {data === undefined ? null : data.length === 0 ? (
                    <p className={styles.notice}>
                        <Trans>No categories yet.</Trans>
                    </p>
                ) : (
                    <div>
                        <div className={styles.categoryRow}>
                            <span className={styles.heading}>
                                <Trans>Name</Trans>
                            </span>
                            <span />
                        </div>
                        <ul className={styles.list}>
                            {flattenTree(categories).map(
                                ({ category, depth }) => (
                                    <li
                                        key={category.id}
                                        className={styles.categoryRow}
                                    >
                                        <span
                                            className={styles.name}
                                            style={
                                                {
                                                    '--depth': depth,
                                                } as CSSProperties
                                            }
                                        >
                                            {category.name}
                                        </span>
                                        <CategoryActions
                                            category={category}
                                            deleteBlockedReason={deleteBlockedReason(
                                                category,
                                                categories,
                                            )}
                                            onAdd={() => {
                                                setDialog({
                                                    kind: 'create',
                                                    parentId: category.id,
                                                });
                                            }}
                                            onEdit={() => {
                                                setDialog({
                                                    kind: 'edit',
                                                    category,
                                                });
                                            }}
                                            onDelete={() => {
                                                setDeleting(category);
                                            }}
                                        />
                                    </li>
                                ),
                            )}
                        </ul>
                    </div>
                )}
            </main>
            <CategoryDialog
                target={dialog}
                categories={categories}
                onClose={() => {
                    setDialog(null);
                }}
            />
            <ConfirmDeleteDialog
                name={deleting?.name ?? null}
                onClose={() => {
                    setDeleting(null);
                }}
                onConfirm={() => {
                    if (deleting !== null) {
                        void remove(deleting);
                    }
                }}
            />
        </>
    );
}

/** Why the category cannot be deleted, or undefined when it can. */
function deleteBlockedReason(
    category: Category,
    categories: readonly Category[],
): string | undefined {
    if (hasChildren(category.id, categories)) {
        return t`Has sub-categories`;
    }

    if (category.ebookCount > 0) {
        return t`Has e-books`;
    }

    return undefined;
}

interface CategoryActionsProps {
    readonly category: Category;
    readonly deleteBlockedReason: string | undefined;
    readonly onAdd: () => void;
    readonly onEdit: () => void;
    readonly onDelete: () => void;
}

function CategoryActions({
    category,
    deleteBlockedReason: blockedReason,
    onAdd,
    onEdit,
    onDelete,
}: CategoryActionsProps): ReactElement {
    const { t } = useLingui();
    const name = category.name;

    return (
        <span className={styles.actions}>
            <Button
                variant="ghost"
                size="small"
                iconOnly
                leadingIcon="add"
                aria-label={t`Add a sub-category to ${name}`}
                title={t`Add sub-category`}
                onClick={onAdd}
            />
            <Button
                variant="ghost"
                size="small"
                iconOnly
                leadingIcon="edit"
                aria-label={t`Edit ${name}`}
                title={t`Edit`}
                onClick={onEdit}
            />
            <Button
                variant="ghost"
                size="small"
                iconOnly
                leadingIcon="delete"
                aria-label={t`Delete ${name}`}
                title={blockedReason ?? t`Delete`}
                disabled={blockedReason !== undefined}
                onClick={onDelete}
            />
        </span>
    );
}
