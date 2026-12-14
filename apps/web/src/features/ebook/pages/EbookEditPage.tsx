import { Trans, useLingui } from '@lingui/react/macro';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from '@tanstack/react-router';
import { type ReactElement, useId } from 'react';

import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { useGoBack } from '../../../lib/use-history-back';
import { Button } from '../../../ui/Button';
import responsiveStyles from '../../../ui/Responsive.module.css';
import { sessionStore } from '../../auth/session.store';
import { METADATA_FIELDS_QUERY_KEY } from '../../metadata/metadata.queries';
import { invalidateOrganization } from '../../organization/organization.queries';
import {
    EbookEditForm,
    type EbookFormSubmission,
} from '../components/EbookEditForm';
import { EbookPageFallback } from '../components/EbookPageFallback';
import { changeEbookCover, updateEbook } from '../ebook.api';
import { ebookBySlugQueryKey, useEbookBySlug } from '../ebook.queries';
import { refreshEbookCover } from '../use-ebook-cover';
import styles from './EbookPage.module.css';

export function EbookEditPage(): ReactElement {
    const { slug } = useParams({ from: '/app/book/$slug/edit' });
    const navigate = useNavigate();
    const goBack = useGoBack();
    const { t } = useLingui();
    const queryClient = useQueryClient();
    const formId = useId();
    const { data, error, isPending } = useEbookBySlug(slug);

    if (data === undefined) {
        return <EbookPageFallback isPending={isPending} error={error} />;
    }

    const showBook = async (bookSlug: string): Promise<void> => {
        await navigate({
            to: '/book/$slug',
            params: { slug: bookSlug },
            replace: true,
        });
    };

    /**
     * Back to the book page. The form is only reached from there, so going
     * back in history returns there and keeps the form out of the browser's
     * history. If the title changed the slug, that entry is then given the
     * new address, since the old one no longer leads to the e-book.
     */
    const leave = async (bookSlug: string): Promise<void> => {
        const wentBack = await goBack(() => showBook(bookSlug));

        if (wentBack && bookSlug !== slug) {
            await showBook(bookSlug);
            queryClient.removeQueries({
                queryKey: ebookBySlugQueryKey(slug),
                exact: true,
            });
        }
    };

    /**
     * The metadata goes first: sending it again is harmless, so if the
     * cover then fails, saving once more repeats nothing that took effect.
     */
    const save = async ({
        metadata,
        filename,
        cover,
    }: EbookFormSubmission): Promise<void> => {
        let saved = await sessionStore.authorizedRequest((accessToken) =>
            updateEbook(
                data.id,
                {
                    ...metadata,
                    ...(filename === undefined ? {} : { filename }),
                },
                accessToken,
            ),
        );

        if (cover !== null) {
            saved = await sessionStore.authorizedRequest((accessToken) =>
                changeEbookCover(
                    data.id,
                    cover.image,
                    cover.placement,
                    accessToken,
                ),
            );
            await refreshEbookCover(queryClient, data.id);
        }

        // A new title may have moved the e-book to a new address.
        queryClient.setQueryData(ebookBySlugQueryKey(saved.slug), saved);
        await Promise.all([
            // Also how many e-books each category and status holds.
            invalidateOrganization(queryClient),
            // How many e-books have a value in each field may have changed.
            queryClient.invalidateQueries({
                queryKey: METADATA_FIELDS_QUERY_KEY,
            }),
        ]);
        await leave(saved.slug);
    };

    return (
        <>
            <PageHeader>
                <span className={responsiveStyles.desktopOnly}>
                    <Button
                        variant="ghost"
                        leadingIcon="arrow_back"
                        className={styles.backLink}
                        onClick={() => {
                            void leave(slug);
                        }}
                    >
                        {data.title}
                    </Button>
                </span>
                <span className={responsiveStyles.mobileOnly}>
                    <HeaderIconButton
                        icon="close"
                        label={t({
                            id: 'common.cancel',
                            message: 'Cancel',
                        })}
                        onClick={() => {
                            void leave(slug);
                        }}
                    />
                </span>
                <PageTitle className={responsiveStyles.mobileOnly}>
                    <Trans id="ebook.edit.title">Edit book</Trans>
                </PageTitle>
                <PageHeaderSpacer />
                <div className={styles.headerActions}>
                    <span className={responsiveStyles.desktopOnly}>
                        <Button
                            variant="secondary"
                            onClick={() => {
                                void leave(slug);
                            }}
                        >
                            <Trans id="common.cancel">Cancel</Trans>
                        </Button>
                    </span>
                    <Button type="submit" form={formId}>
                        <Trans id="common.save">Save</Trans>
                    </Button>
                </div>
            </PageHeader>
            <main>
                <EbookEditForm ebook={data} formId={formId} onSubmit={save} />
            </main>
        </>
    );
}
