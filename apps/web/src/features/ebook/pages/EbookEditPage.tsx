import type { UpdateEbookRequest } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { useQueryClient } from '@tanstack/react-query';
import {
    useCanGoBack,
    useNavigate,
    useParams,
    useRouter,
} from '@tanstack/react-router';
import { type ReactElement, useId } from 'react';

import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { Button } from '../../../ui/Button';
import responsiveStyles from '../../../ui/Responsive.module.css';
import { sessionStore } from '../../auth/session.store';
import { METADATA_FIELDS_QUERY_KEY } from '../../metadata/metadata.queries';
import { invalidateOrganization } from '../../organization/organization.queries';
import type { CoverChange } from '../components/ChangeCoverButton';
import { EbookEditForm } from '../components/EbookEditForm';
import { EbookPageFallback } from '../components/EbookPageFallback';
import { changeEbookCover, updateEbook } from '../ebook.api';
import { ebookBySlugQueryKey, useEbookBySlug } from '../ebook.queries';
import { refreshEbookCover } from '../use-ebook-cover';
import styles from './EbookPage.module.css';

export function EbookEditPage(): ReactElement {
    const { slug } = useParams({ from: '/app/book/$slug/edit' });
    const router = useRouter();
    const navigate = useNavigate();
    const canGoBack = useCanGoBack();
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
     * Back to the book page. The form is only reached from there, so when
     * the app has a page to go back to, it is the book page: going back to
     * it keeps the form out of the browser's history. If the title changed
     * the slug, that entry is then given the new address.
     */
    const leave = (bookSlug: string): void => {
        if (!canGoBack) {
            void showBook(bookSlug);

            return;
        }

        if (bookSlug !== slug) {
            const unsubscribe = router.subscribe('onResolved', () => {
                unsubscribe();
                void showBook(bookSlug).then(() => {
                    queryClient.removeQueries({
                        queryKey: ebookBySlugQueryKey(slug),
                        exact: true,
                    });
                });
            });
        }

        router.history.back();
    };

    /**
     * The metadata goes first: sending it again is harmless, so if the
     * cover then fails, saving once more repeats nothing that took effect.
     */
    const save = async (
        request: UpdateEbookRequest,
        cover: CoverChange | null,
    ): Promise<void> => {
        let saved = await sessionStore.authorizedRequest((accessToken) =>
            updateEbook(data.id, request, accessToken),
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
        leave(saved.slug);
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
                            leave(slug);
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
                            leave(slug);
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
                                leave(slug);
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
