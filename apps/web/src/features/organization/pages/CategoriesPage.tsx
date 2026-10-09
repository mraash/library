import type { Category } from '@coorpus/rest-contract';
import { useQueryClient } from '@tanstack/react-query';
import { type CSSProperties, type ReactElement, useState } from 'react';

import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { classNames } from '../../../lib/class-names';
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
 * The category tree with how many e-books each category holds directly.
 * Only an empty category, with no sub-categories and no e-books, can go.
 */
export function CategoriesPage(): ReactElement {
    const queryClient = useQueryClient();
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
                <PageTitle>Categories</PageTitle>
                <PageHeaderSpacer />
                <span className={responsiveStyles.desktopOnly}>
                    <Button leadingIcon="add" onClick={addTopLevel}>
                        Add category
                    </Button>
                </span>
                <span className={responsiveStyles.mobileOnly}>
                    <HeaderIconButton
                        icon="add"
                        label="Add category"
                        variant="primary"
                        onClick={addTopLevel}
                    />
                </span>
            </PageHeader>
            <main className={styles.content}>
                {isPending ? <p className={styles.notice}>Loading…</p> : null}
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
                    <p className={styles.notice}>No categories yet.</p>
                ) : (
                    <div>
                        <div className={styles.categoryRow}>
                            <span className={styles.heading}>Name</span>
                            <span
                                className={classNames(
                                    styles.heading,
                                    styles.number,
                                )}
                            >
                                E-books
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
                                        <span
                                            className={classNames(
                                                styles.muted,
                                                styles.number,
                                            )}
                                        >
                                            {category.ebookCount}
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
        return 'Has sub-categories';
    }

    if (category.ebookCount > 0) {
        return 'Has e-books';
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
    return (
        <span className={styles.actions}>
            <Button
                variant="ghost"
                size="small"
                iconOnly
                leadingIcon="add"
                aria-label={`Add a sub-category to ${category.name}`}
                title="Add sub-category"
                onClick={onAdd}
            />
            <Button
                variant="ghost"
                size="small"
                iconOnly
                leadingIcon="edit"
                aria-label={`Edit ${category.name}`}
                title="Edit"
                onClick={onEdit}
            />
            <Button
                variant="ghost"
                size="small"
                iconOnly
                leadingIcon="delete"
                aria-label={`Delete ${category.name}`}
                title={blockedReason ?? 'Delete'}
                disabled={blockedReason !== undefined}
                onClick={onDelete}
            />
        </span>
    );
}
