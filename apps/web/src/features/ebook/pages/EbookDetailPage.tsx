import type { UpdateEbookRequest } from '@coorpus/rest-contract';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { Button } from '../../../ui/Button';
import linkStyles from '../../../ui/TextLink.module.css';
import { sessionStore } from '../../auth/session.store';
import { DeleteEbookDialog } from '../components/DeleteEbookDialog';
import { EbookForm } from '../components/EbookForm';
import {
    deleteEbook,
    downloadEbook,
    getEbook,
    triggerDownload,
    updateEbook,
} from '../ebook.api';
import styles from './EbookDetailPage.module.css';

export function EbookDetailPage(): ReactElement {
    const { ebookId } = useParams({ from: '/ebooks/$ebookId' });
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { data, error, isPending } = useQuery({
        queryKey: ['ebooks', ebookId],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                getEbook(ebookId, accessToken),
            ),
    });

    const handleSave = async (request: UpdateEbookRequest): Promise<void> => {
        await sessionStore.authorizedRequest((accessToken) =>
            updateEbook(ebookId, request, accessToken),
        );
        await queryClient.invalidateQueries({ queryKey: ['ebooks'] });
    };

    const handleDownload = async (): Promise<void> => {
        triggerDownload(
            await sessionStore.authorizedRequest((accessToken) =>
                downloadEbook(ebookId, accessToken),
            ),
        );
    };

    const handleDelete = async (): Promise<void> => {
        await sessionStore.authorizedRequest((accessToken) =>
            deleteEbook(ebookId, accessToken),
        );
        await queryClient.invalidateQueries({ queryKey: ['ebooks'] });
        await navigate({ to: '/' });
    };

    return (
        <main className={styles.page}>
            <Link to="/" className={linkStyles.link}>
                ← Back to catalog
            </Link>
            {isPending ? <p>Loading…</p> : null}
            {error === null ? null : <p role="alert">{error.message}</p>}
            {data === undefined ? null : (
                <>
                    <EbookForm defaultTitle={data.title} onSubmit={handleSave} />
                    <div className={styles.actions}>
                        <Button
                            variant="secondary"
                            onClick={() => {
                                void handleDownload();
                            }}
                        >
                            Download
                        </Button>
                        <DeleteEbookDialog
                            title={data.title}
                            onConfirm={() => {
                                void handleDelete();
                            }}
                        >
                            <Button variant="secondary">Delete</Button>
                        </DeleteEbookDialog>
                    </div>
                </>
            )}
        </main>
    );
}
