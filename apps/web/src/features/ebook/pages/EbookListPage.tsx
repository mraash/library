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
import { type CatalogSort, type CatalogView, DEFAULT_SORT } from '../catalog';
import { useCatalogFields } from '../catalog-fields';
import {
    readStoredCatalogView,
    storeCatalogView,
} from '../catalog-view.storage';
import { AddEbooksDialog } from '../components/AddEbooksDialog';
import { BulkEditDialog } from '../components/BulkEditDialog';
import { CatalogEmptyState } from '../components/CatalogEmptyState';
import { CatalogOptionsSheet } from '../components/CatalogOptionsSheet';
import { CatalogToolbar, SearchField } from '../components/CatalogToolbar';
import { EbookGrid } from '../components/EbookGrid';
import { EbookTable } from '../components/EbookTable';
import { EbookTree } from '../components/EbookTree';
import { SelectionBar } from '../components/SelectionBar';
import {
    downloadEbooks,
    type EbookMatchParams,
    listAllEbooks,
    triggerDownload,
} from '../ebook.api';
import styles from './EbookListPage.module.css';

export function EbookListPage(): ReactElement {
    const { t } = useLingui();
    const [search, setSearch] = useState('');
    const [view, setView] = useState<CatalogView>(readStoredCatalogView);
    const [sort, setSort] = useState<CatalogSort>(DEFAULT_SORT);
    const [conditions, setConditions] = useState<readonly FilterCondition[]>(
        [],
    );
    const [selecting, setSelecting] = useState(false);
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    const [adding, setAdding] = useState(false);
    const [bulkEditing, setBulkEditing] = useState(false);
    const [bulkEditField, setBulkEditField] = useState<
        BulkEditField | undefined
    >(undefined);
    const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

    const matchParams: EbookMatchParams = {
        search: search === '' ? undefined : search,
        filters: conditions,
        sortBy: sort.field,
        sortDir: sort.direction,
    };

    const fields = useCatalogFields();

    // A collection holds tens or hundreds of e-books: every match is shown.
    const {
        data: items,
        error,
        isPending,
    } = useQuery({
        queryKey: ['ebooks', 'all', matchParams],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                listAllEbooks(matchParams, accessToken),
            ),
    });

    const changeView = (next: CatalogView): void => {
        setView(next);
        storeCatalogView(next);
    };

    const changeSearch = (next: string): void => {
        setSearch(next);
    };

    const changeSort = (next: CatalogSort): void => {
        setSort(next);
    };

    const changeConditions = (next: readonly FilterCondition[]): void => {
        setConditions(next);
    };

    const startBulkEdit = (field: BulkEditField | undefined): void => {
        setBulkEditField(field);
        setBulkEditing(true);
    };

    const changeSelecting = (next: boolean): void => {
        setSelecting(next);
        setSelected(new Set());
    };

    const toggleSelected = (id: string): void => {
        setSelected((current) => {
            const next = new Set(current);

            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }

            return next;
        });
    };

    const toggleAll = (): void => {
        const ids = items?.map((ebook) => ebook.id) ?? [];

        setSelected((current) => {
            const allSelected = ids.every((id) => current.has(id));
            const next = new Set(current);

            for (const id of ids) {
                if (allSelected) {
                    next.delete(id);
                } else {
                    next.add(id);
                }
            }

            return next;
        });
    };

    const downloadSelected = async (): Promise<void> => {
        triggerDownload(
            await sessionStore.authorizedRequest((accessToken) =>
                downloadEbooks({ ids: [...selected] }, accessToken),
            ),
        );
    };

    const catalogIsEmpty =
        items?.length === 0 && search === '' && conditions.length === 0;

    return (
        <>
            <PageHeader withMenu>
                <PageTitle className={styles.title}>
                    <Trans id="nav.catalog">Catalog</Trans>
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
                            message: 'Add e-books',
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
                    <SearchField value={search} onChange={changeSearch} />
                </div>
            ) : null}
            {catalogIsEmpty ? (
                <CatalogEmptyState
                    onAdd={() => {
                        setAdding(true);
                    }}
                />
            ) : (
                <main
                    className={classNames(
                        styles.content,
                        (view === 'list' || selecting) && styles.listContent,
                    )}
                >
                    {selecting ? (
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
                            onClose={() => {
                                changeSelecting(false);
                            }}
                        />
                    ) : null}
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
                                        No e-books match the search or filter.
                                    </Trans>
                                </p>
                            ) : null}
                            {items.length > 0 && view === 'list' ? (
                                <EbookTable
                                    ebooks={items}
                                    sort={sort}
                                    selecting={selecting}
                                    selected={selected}
                                    onToggleSelected={toggleSelected}
                                    onToggleAll={toggleAll}
                                />
                            ) : null}
                            {items.length > 0 && view === 'tree' ? (
                                <EbookTree
                                    ebooks={items}
                                    selecting={selecting}
                                    selected={selected}
                                    onToggleSelected={toggleSelected}
                                />
                            ) : null}
                            {items.length > 0 && view === 'grid' ? (
                                <EbookGrid
                                    ebooks={items}
                                    selecting={selecting}
                                    selected={selected}
                                    onToggleSelected={toggleSelected}
                                />
                            ) : null}
                        </>
                    )}
                </main>
            )}
            <AddEbooksDialog open={adding} onOpenChange={setAdding} />
            <BulkEditDialog
                open={bulkEditing}
                onOpenChange={setBulkEditing}
                fields={fields}
                ids={[...selected]}
                initialField={bulkEditField}
            />
        </>
    );
}
