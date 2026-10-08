import { useQuery } from '@tanstack/react-query';
import { type ReactElement, useState } from 'react';

import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import responsiveStyles from '../../../ui/Responsive.module.css';
import { sessionStore } from '../../auth/session.store';
import {
    type CatalogSort,
    type CatalogView,
    DEFAULT_SORT,
    type FormatCondition,
} from '../catalog';
import { AddEbooksDialog } from '../components/AddEbooksDialog';
import { CatalogEmptyState } from '../components/CatalogEmptyState';
import { CatalogOptionsSheet } from '../components/CatalogOptionsSheet';
import { CatalogToolbar, SearchField } from '../components/CatalogToolbar';
import { EbookGrid } from '../components/EbookGrid';
import { EbookTable } from '../components/EbookTable';
import { SelectionBar } from '../components/SelectionBar';
import {
    downloadEbooks,
    type EbookListParams,
    listEbooks,
    triggerDownload,
} from '../ebook.api';
import styles from './EbookListPage.module.css';

const PAGE_SIZE = 50;

export function EbookListPage(): ReactElement {
    const [search, setSearch] = useState('');
    const [view, setView] = useState<CatalogView>('grid');
    const [sort, setSort] = useState<CatalogSort>(DEFAULT_SORT);
    const [condition, setCondition] = useState<FormatCondition | null>(null);
    const [page, setPage] = useState(1);
    const [selecting, setSelecting] = useState(false);
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    const [adding, setAdding] = useState(false);
    const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

    const params: EbookListParams = {
        page,
        pageSize: PAGE_SIZE,
        search: search === '' ? undefined : search,
        format: condition?.format,
        sortBy: sort.field,
        sortDir: sort.direction,
    };

    const { data, error, isPending } = useQuery({
        queryKey: ['ebooks', params],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                listEbooks(params, accessToken),
            ),
    });

    const changeSearch = (next: string): void => {
        setSearch(next);
        setPage(1);
    };

    const changeSort = (next: CatalogSort): void => {
        setSort(next);
        setPage(1);
    };

    const changeCondition = (next: FormatCondition | null): void => {
        setCondition(next);
        setPage(1);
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

    const toggleAllOnPage = (): void => {
        const ids = data?.items.map((ebook) => ebook.id) ?? [];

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
        data?.total === 0 && search === '' && condition === null;
    const pageCount =
        data === undefined ? 1 : Math.max(1, Math.ceil(data.total / PAGE_SIZE));

    return (
        <>
            <PageHeader withMenu>
                <PageTitle>Catalog</PageTitle>
                <PageHeaderSpacer />
                <div
                    className={classNames(
                        styles.toolbar,
                        responsiveStyles.desktopOnly,
                    )}
                >
                    <CatalogToolbar
                        search={search}
                        onSearchChange={changeSearch}
                        view={view}
                        onViewChange={setView}
                        selecting={selecting}
                        onSelectingChange={changeSelecting}
                        sort={sort}
                        onSortChange={changeSort}
                        condition={condition}
                        onConditionChange={changeCondition}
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
                        label="Search"
                        aria-pressed={mobileSearchOpen}
                        onClick={() => {
                            setMobileSearchOpen((current) => !current);
                        }}
                    />
                    <CatalogOptionsSheet
                        value={{ view, sort, condition }}
                        onApply={(options) => {
                            setView(options.view);
                            changeSort(options.sort);
                            changeCondition(options.condition);
                        }}
                    />
                    <HeaderIconButton
                        icon="add"
                        label="Add e-books"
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
                            onDownload={() => {
                                void downloadSelected();
                            }}
                            onClose={() => {
                                changeSelecting(false);
                            }}
                        />
                    ) : null}
                    {isPending ? (
                        <p className={styles.notice}>Loading…</p>
                    ) : null}
                    {error === null ? null : (
                        <p role="alert" className={styles.error}>
                            {error.message}
                        </p>
                    )}
                    {data === undefined ? null : (
                        <>
                            {data.items.length === 0 ? (
                                <p className={styles.notice}>
                                    No e-books match the search or filter.
                                </p>
                            ) : null}
                            {data.items.length > 0 && view === 'list' ? (
                                <EbookTable
                                    ebooks={data.items}
                                    sort={sort}
                                    selecting={selecting}
                                    selected={selected}
                                    onToggleSelected={toggleSelected}
                                    onToggleAll={toggleAllOnPage}
                                />
                            ) : null}
                            {data.items.length > 0 && view !== 'list' ? (
                                <EbookGrid
                                    ebooks={data.items}
                                    selecting={selecting}
                                    selected={selected}
                                    onToggleSelected={toggleSelected}
                                />
                            ) : null}
                            {pageCount > 1 ? (
                                <nav
                                    className={styles.pagination}
                                    aria-label="Pages"
                                >
                                    <Button
                                        variant="secondary"
                                        size="small"
                                        disabled={page <= 1}
                                        onClick={() => {
                                            setPage((current) => current - 1);
                                        }}
                                    >
                                        Previous
                                    </Button>
                                    Page {page} of {pageCount}
                                    <Button
                                        variant="secondary"
                                        size="small"
                                        disabled={page >= pageCount}
                                        onClick={() => {
                                            setPage((current) => current + 1);
                                        }}
                                    >
                                        Next
                                    </Button>
                                </nav>
                            ) : null}
                        </>
                    )}
                </main>
            )}
            <AddEbooksDialog open={adding} onOpenChange={setAdding} />
        </>
    );
}
