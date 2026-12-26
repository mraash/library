import type { BulkEditField, FilterCondition } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQuery } from '@tanstack/react-query';
import { type ReactElement, useState } from 'react';

import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { classNames } from '../../../lib/class-names';
import responsiveStyles from '../../../ui/Responsive.module.css';
import { sessionStore } from '../../auth/session.store';
import { useMetadataFields } from '../../metadata/metadata.queries';
import type { CatalogSort, CatalogView } from '../catalog';
import { useCatalogFields } from '../catalog-fields';
import {
    applicableQuery,
    type CatalogFilter,
    type CatalogQuery,
} from '../catalog-query';
import {
    readStoredFilter,
    readStoredSort,
    storeFilter,
    storeSort,
} from '../catalog-query.storage';
import {
    readStoredCatalogView,
    storeCatalogView,
} from '../catalog-view.storage';
import { AddEbooksDialog } from '../components/AddEbooksDialog';
import { BulkDeleteDialog } from '../components/BulkDeleteDialog';
import { BulkEditDialog } from '../components/BulkEditDialog';
import { CatalogEmptyState } from '../components/CatalogEmptyState';
import { CatalogOptionsSheet } from '../components/CatalogOptionsSheet';
import { CatalogSearch, CatalogToolbar } from '../components/CatalogToolbar';
import { EbookGrid } from '../components/EbookGrid';
import { EbookTable } from '../components/EbookTable';
import { EbookTree } from '../components/EbookTree';
import { SelectionBar } from '../components/SelectionBar';
import selectionBarStyles from '../components/SelectionBar.module.css';
import {
    downloadEbooks,
    type EbookMatchParams,
    listAllEbooks,
    triggerDownload,
} from '../ebook.api';
import { ALL_EBOOKS_QUERY_KEY } from '../ebook.queries';
import {
    applyGesture,
    type EbookSelection,
    EMPTY_SELECTION,
    type SelectEbook,
} from '../ebook-selection';
import { useClearSelection } from '../use-clear-selection';
import styles from './EbookListPage.module.css';

export function EbookListPage(): ReactElement {
    const { t } = useLingui();
    const [view, setView] = useState<CatalogView>(readStoredCatalogView);
    const [chosenSort, setChosenSort] = useState<CatalogSort>(readStoredSort);
    const [chosenFilter, setChosenFilter] =
        useState<CatalogFilter>(readStoredFilter);
    const [selecting, setSelecting] = useState(false);
    const [selection, setSelection] = useState<EbookSelection>(EMPTY_SELECTION);
    const selected = selection.ids;
    const [adding, setAdding] = useState(false);
    const [bulkEditing, setBulkEditing] = useState(false);
    const [bulkEditField, setBulkEditField] = useState<
        BulkEditField | undefined
    >(undefined);
    const [bulkDeleting, setBulkDeleting] = useState(false);
    const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

    const fields = useCatalogFields();
    // Until the fields are known, a stored query cannot be told to name
    // only fields that exist, so the e-books wait for them.
    const fieldsKnown = useMetadataFields().data !== undefined;
    const chosenQuery: CatalogQuery = { ...chosenFilter, sort: chosenSort };
    const { search, sort, conditions } = fieldsKnown
        ? applicableQuery(chosenQuery, fields)
        : chosenQuery;

    const matchParams: EbookMatchParams = {
        search: search === '' ? undefined : search,
        filters: conditions,
        sortBy: sort.field,
        sortDir: sort.direction,
    };

    // A collection holds tens or hundreds of e-books: every match is shown.
    const {
        data: items,
        error,
        isPending,
    } = useQuery({
        queryKey: [...ALL_EBOOKS_QUERY_KEY, matchParams],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                listAllEbooks(matchParams, accessToken),
            ),
        enabled: fieldsKnown,
    });

    const changeView = (next: CatalogView): void => {
        setView(next);
        storeCatalogView(next);
    };

    const changeFilter = (next: CatalogFilter): void => {
        setChosenFilter(next);
        storeFilter(next);
    };

    const changeSearch = (next: string): void => {
        changeFilter({ search: next, conditions });
    };

    const changeSort = (next: CatalogSort): void => {
        setChosenSort(next);
        storeSort(next);
    };

    const changeConditions = (next: readonly FilterCondition[]): void => {
        changeFilter({ search, conditions: next });
    };

    const startBulkEdit = (field: BulkEditField | undefined): void => {
        setBulkEditField(field);
        setBulkEditing(true);
    };

    const changeSelecting = (next: boolean): void => {
        setSelecting(next);
        setSelection(EMPTY_SELECTION);
    };

    useClearSelection(selecting, () => {
        // Select mode outlasts the selection, so that a plain click goes on
        // selecting; with nothing selected, the same gesture ends it.
        if (selected.size > 0) {
            setSelection(EMPTY_SELECTION);
        } else {
            setSelecting(false);
        }
    });

    const selectEbook: SelectEbook = (id, gesture, order) => {
        // A click with Ctrl or Shift selects outside select mode too.
        setSelecting(true);
        setSelection((current) => applyGesture(current, id, gesture, order));
    };

    const toggleAll = (): void => {
        const ids = items?.map((ebook) => ebook.id) ?? [];

        setSelection((current) => {
            const allSelected = ids.every((id) => current.ids.has(id));
            const next = new Set(current.ids);

            for (const id of ids) {
                if (allSelected) {
                    next.delete(id);
                } else {
                    next.add(id);
                }
            }

            return { ...current, ids: next };
        });
    };

    const downloadSelected = async (): Promise<void> => {
        triggerDownload(
            await sessionStore.authorizedRequest((accessToken) =>
                downloadEbooks({ ids: [...selected] }, accessToken),
            ),
        );
    };

    const showsTree =
        view === 'tree' && items !== undefined && items.length > 0;
    const selectionBar = selecting ? (
        <SelectionBar
            count={selected.size}
            onEdit={() => {
                startBulkEdit(undefined);
            }}
            onSetStatus={() => {
                startBulkEdit('status');
            }}
            onSetCategory={() => {
                startBulkEdit('category');
            }}
            onDownload={() => {
                void downloadSelected();
            }}
            onDelete={() => {
                setBulkDeleting(true);
            }}
            onClose={() => {
                changeSelecting(false);
            }}
        />
    ) : null;

    const catalogIsEmpty =
        items?.length === 0 && search === '' && conditions.length === 0;

    return (
        <>
            <PageHeader withMenu>
                <PageTitle className={styles.title}>
                    <Trans id="nav.catalog">Library</Trans>
                </PageTitle>
                <PageHeaderSpacer />
                <div
                    className={classNames(
                        styles.toolbar,
                        responsiveStyles.desktopOnly,
                    )}
                >
                    <CatalogToolbar
                        fields={fields}
                        search={search}
                        onSearchChange={changeSearch}
                        view={view}
                        onViewChange={changeView}
                        selecting={selecting}
                        onSelectingChange={changeSelecting}
                        sort={sort}
                        onSortChange={changeSort}
                        conditions={conditions}
                        onConditionsChange={changeConditions}
                        onAdd={() => {
                            setAdding(true);
                        }}
                    />
                </div>
                <div
                    className={classNames(
                        styles.mobileActions,
                        responsiveStyles.mobileOnly,
                    )}
                >
                    <HeaderIconButton
                        icon="search"
                        label={t({ id: 'common.search', message: 'Search' })}
                        aria-pressed={mobileSearchOpen}
                        onClick={() => {
                            setMobileSearchOpen((current) => !current);
                        }}
                    />
                    <CatalogOptionsSheet
                        fields={fields}
                        value={{ view, sort, conditions }}
                        onApply={(options) => {
                            changeView(options.view);
                            changeSort(options.sort);
                            changeConditions(options.conditions);
                        }}
                    />
                    <HeaderIconButton
                        icon="add"
                        label={t({
                            id: 'catalog.addEbooks',
                            message: 'Add books',
                        })}
                        variant="primary"
                        onClick={() => {
                            setAdding(true);
                        }}
                    />
                </div>
            </PageHeader>
            {mobileSearchOpen || search !== '' ? (
                <div
                    className={classNames(
                        styles.mobileSearch,
                        responsiveStyles.mobileOnly,
                    )}
                >
                    <CatalogSearch value={search} onChange={changeSearch} />
                </div>
            ) : null}
            {catalogIsEmpty ? (
                <CatalogEmptyState
                    onAdd={() => {
                        setAdding(true);
                    }}
                />
            ) : (
                <main className={styles.content}>
                    {showsTree ? null : (
                        <div
                            className={classNames(
                                styles.selectionRow,
                                selecting && selectionBarStyles.pinnedRow,
                            )}
                        >
                            {selectionBar}
                        </div>
                    )}
                    {isPending ? (
                        <p className={styles.notice}>
                            <Trans id="common.loading">Loading…</Trans>
                        </p>
                    ) : null}
                    {error === null ? null : (
                        <p role="alert" className={styles.error}>
                            {error.message}
                        </p>
                    )}
                    {items === undefined ? null : (
                        <>
                            {items.length === 0 ? (
                                <p className={styles.notice}>
                                    <Trans id="catalog.noMatches">
                                        No books match the search or filter.
                                    </Trans>
                                </p>
                            ) : null}
                            {items.length > 0 && view === 'list' ? (
                                <EbookTable
                                    fields={fields}
                                    ebooks={items}
                                    sort={sort}
                                    selecting={selecting}
                                    selected={selected}
                                    onSelect={selectEbook}
                                    onToggleAll={toggleAll}
                                />
                            ) : null}
                            {showsTree ? (
                                <EbookTree
                                    ebooks={items}
                                    selecting={selecting}
                                    selected={selected}
                                    onSelect={selectEbook}
                                    onSelectionMoved={() => {
                                        changeSelecting(false);
                                    }}
                                    selectionBar={selectionBar}
                                />
                            ) : null}
                            {items.length > 0 && view === 'grid' ? (
                                <EbookGrid
                                    ebooks={items}
                                    selecting={selecting}
                                    selected={selected}
                                    onSelect={selectEbook}
                                />
                            ) : null}
                        </>
                    )}
                </main>
            )}
            <AddEbooksDialog open={adding} onOpenChange={setAdding} />
            <BulkDeleteDialog
                open={bulkDeleting}
                onOpenChange={setBulkDeleting}
                ids={[...selected]}
                onDeleted={() => {
                    changeSelecting(false);
                }}
            />
            <BulkEditDialog
                open={bulkEditing}
                onOpenChange={setBulkEditing}
                fields={fields}
                ids={[...selected]}
                initialField={bulkEditField}
                onSaved={(changes) => {
                    // Moving the selection to a category ends select mode,
                    // as dropping it on one in the tree does.
                    if (changes.some(({ field }) => field === 'category')) {
                        changeSelecting(false);
                    }
                }}
            />
        </>
    );
}
