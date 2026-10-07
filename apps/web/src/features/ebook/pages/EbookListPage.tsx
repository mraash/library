import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import type { ReactElement } from 'react';
import { useState } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import buttonStyles from '../../../ui/Button.module.css';
import linkStyles from '../../../ui/TextLink.module.css';
import { sessionStore } from '../../auth/session.store';
import {
    EbookFilterBar,
    type EbookFilters,
} from '../components/EbookFilterBar';
import { EbookListItem } from '../components/EbookListItem';
import {
    deleteEbook,
    downloadEbook,
    downloadEbooks,
    type EbookListParams,
    listEbooks,
    triggerDownload,
} from '../ebook.api';
import styles from './EbookListPage.module.css';

const PAGE_SIZE = 20;

const DEFAULT_FILTERS: EbookFilters = {
    search: '',
    format: '',
    sortBy: 'createdAt',
    sortDir: 'desc',
};

export function EbookListPage(): ReactElement {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const [filters, setFilters] = useState<EbookFilters>(DEFAULT_FILTERS);
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

    const params: EbookListParams = {
        page,
        pageSize: PAGE_SIZE,
        search: filters.search === '' ? undefined : filters.search,
        format: filters.format === '' ? undefined : filters.format,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
    };

    const { data, error, isPending } = useQuery({
        queryKey: ['ebooks', params],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                listEbooks(params, accessToken),
            ),
    });

    const invalidate = (): void => {
        void queryClient.invalidateQueries({ queryKey: ['ebooks'] });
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

    const handleDownload = async (id: string): Promise<void> => {
        triggerDownload(
            await sessionStore.authorizedRequest((accessToken) =>
                downloadEbook(id, accessToken),
            ),
        );
    };

    const handleDelete = async (id: string): Promise<void> => {
        await sessionStore.authorizedRequest((accessToken) =>
            deleteEbook(id, accessToken),
        );

        setSelected((current) => {
            const next = new Set(current);

            next.delete(id);

            return next;
        });
        invalidate();
    };

    const handleDownloadSelected = async (): Promise<void> => {
        const ids = [...selected];

        if (ids.length === 0) {
            return;
        }

        triggerDownload(
            await sessionStore.authorizedRequest((accessToken) =>
                downloadEbooks({ ids }, accessToken),
            ),
        );
    };

    const logOut = async (): Promise<void> => {
        await sessionStore.logOut();
        queryClient.clear();
        await navigate({ to: '/login' });
    };

    return (
        <main className={styles.page}>
            <header className={styles.header}>
                <span className={styles.wordmark}>Library</span>
                <nav className={styles.nav}>
                    <Link to="/account" className={linkStyles.link}>
                        Account
                    </Link>
                    <Button
                        variant="secondary"
                        onClick={() => {
                            void logOut();
                        }}
                    >
                        Log out
                    </Button>
                </nav>
            </header>
            <div className={styles.toolbar}>
                <EbookFilterBar
                    filters={filters}
                    onChange={(next) => {
                        setFilters(next);
                        setPage(1);
                    }}
                />
                <div className={styles.toolbarActions}>
                    <Button
                        variant="secondary"
                        disabled={selected.size === 0}
                        onClick={() => {
                            void handleDownloadSelected();
                        }}
                    >
                        Download selected
                    </Button>
                    <Link
                        to="/ebooks/new"
                        className={classNames(
                            buttonStyles.button,
                            buttonStyles.primary,
                        )}
                    >
                        Upload
                    </Link>
                </div>
            </div>
            {isPending ? <p>Loading…</p> : null}
            {error === null ? null : <p role="alert">{error.message}</p>}
            {data === undefined ? null : (
                <>
                    <ul className={styles.list}>
                        {data.items.map((ebook) => (
                            <EbookListItem
                                key={ebook.id}
                                ebook={ebook}
                                selected={selected.has(ebook.id)}
                                onToggleSelected={() => {
                                    toggleSelected(ebook.id);
                                }}
                                onDownload={() => {
                                    void handleDownload(ebook.id);
                                }}
                                onDelete={() => {
                                    void handleDelete(ebook.id);
                                }}
                            />
                        ))}
                    </ul>
                    {data.items.length === 0 ? (
                        <p className={styles.empty}>No e-books yet.</p>
                    ) : null}
                    <div className={styles.pagination}>
                        <Button
                            variant="secondary"
                            disabled={page <= 1}
                            onClick={() => {
                                setPage((current) => current - 1);
                            }}
                        >
                            Previous
                        </Button>
                        <Button
                            variant="secondary"
                            disabled={page * PAGE_SIZE >= data.total}
                            onClick={() => {
                                setPage((current) => current + 1);
                            }}
                        >
                            Next
                        </Button>
                    </div>
                </>
            )}
        </main>
    );
}
