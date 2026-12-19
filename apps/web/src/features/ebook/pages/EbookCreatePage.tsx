import { Trans, useLingui } from '@lingui/react/macro';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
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
import { changeEbookCover, createEmptyEbook } from '../ebook.api';
import { ebookBySlugQueryKey } from '../ebook.queries';
import { refreshEbookCover } from '../use-ebook-cover';
import styles from './EbookPage.module.css';

/** Describes a new e-book, which is created with no file attached (E-06). */
export function EbookCreatePage(): ReactElement {
    const navigate = useNavigate();
    const goBack = useGoBack();
    const { t } = useLingui();
    const queryClient = useQueryClient();
    const formId = useId();

    /** Back where the form was opened from, or the catalog without one. */
    const cancel = async (): Promise<void> => {
        await goBack(() => navigate({ to: '/', replace: true }));
    };

    /**
     * The e-book is created first, then given its cover: if the cover
     * fails, the e-book is already there, and its page says what it lacks.
     */
    const save = async ({
        metadata,
        cover,
    }: EbookFormSubmission): Promise<void> => {
        let created = await sessionStore.authorizedRequest((accessToken) =>
            createEmptyEbook(metadata, accessToken),
        );

        if (cover !== null) {
            created = await sessionStore.authorizedRequest((accessToken) =>
                changeEbookCover(
                    created.id,
                    cover.image,
                    cover.placement,
                    accessToken,
                ),
            );
            await refreshEbookCover(queryClient, created.id);
        }

        queryClient.setQueryData(ebookBySlugQueryKey(created.slug), created);
        await Promise.all([
            // The catalog, and how many e-books each category and status holds.
            invalidateOrganization(queryClient),
            // How many e-books have a value in each field.
            queryClient.invalidateQueries({
                queryKey: METADATA_FIELDS_QUERY_KEY,
            }),
        ]);
        // The form does not stay behind in history.
        await navigate({
            to: '/book/$slug',
            params: { slug: created.slug },
            replace: true,
        });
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
                            void cancel();
                        }}
                    >
                        <Trans id="nav.catalog">Library</Trans>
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
                            void cancel();
                        }}
                    />
                </span>
                <PageTitle className={responsiveStyles.mobileOnly}>
                    <Trans id="ebook.create.title">New book</Trans>
                </PageTitle>
                <PageHeaderSpacer />
                <div className={styles.headerActions}>
                    <span className={responsiveStyles.desktopOnly}>
                        <Button
                            variant="secondary"
                            onClick={() => {
                                void cancel();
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
                <EbookEditForm ebook={null} formId={formId} onSubmit={save} />
            </main>
        </>
    );
}
