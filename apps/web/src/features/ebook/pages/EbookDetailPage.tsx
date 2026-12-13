import type { UpdateEbookRequest } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { type ReactElement, useId, useState } from 'react';

import { headerIconLinkClassName } from '../../../layout/page-header-classes';
import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { classNames } from '../../../lib/class-names';
import { Button, ButtonContent } from '../../../ui/Button';
import { buttonClassName } from '../../../ui/button-look';
import { Icon } from '../../../ui/Icon';
import overlayStyles from '../../../ui/Overlay.module.css';
import responsiveStyles from '../../../ui/Responsive.module.css';
import { sessionStore } from '../../auth/session.store';
import { METADATA_FIELDS_QUERY_KEY } from '../../metadata/metadata.queries';
import { invalidateOrganization } from '../../organization/organization.queries';
import type { CoverChange } from '../components/ChangeCoverButton';
import { DeleteEbookDialog } from '../components/DeleteEbookDialog';
import { EbookDetails } from '../components/EbookDetails';
import { EbookEditForm } from '../components/EbookEditForm';
import {
    changeEbookCover,
    deleteEbook,
    downloadEbook,
    getEbook,
    triggerDownload,
    updateEbook,
} from '../ebook.api';
import { refreshEbookCover } from '../use-ebook-cover';
import styles from './EbookDetailPage.module.css';

const MENU_OFFSET = 6;

export function EbookDetailPage(): ReactElement {
    const { ebookId } = useParams({ from: '/app/ebooks/$ebookId' });
    const navigate = useNavigate();
    const { t } = useLingui();
    const queryClient = useQueryClient();
    const formId = useId();
    const [editing, setEditing] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const { data, error, isPending } = useQuery({
        queryKey: ['ebooks', ebookId],
        queryFn: () =>
            sessionStore.authorizedRequest((accessToken) =>
                getEbook(ebookId, accessToken),
            ),
    });

    /**
     * The metadata goes first: sending it again is harmless, so if the
     * cover then fails, saving once more repeats nothing that took effect.
     */
    const save = async (
        request: UpdateEbookRequest,
        cover: CoverChange | null,
    ): Promise<void> => {
        await sessionStore.authorizedRequest((accessToken) =>
            updateEbook(ebookId, request, accessToken),
        );

        if (cover !== null) {
            await sessionStore.authorizedRequest((accessToken) =>
                changeEbookCover(
                    ebookId,
                    cover.image,
                    cover.placement,
                    accessToken,
                ),
            );
            await refreshEbookCover(queryClient, ebookId);
        }

        await Promise.all([
            // Also how many e-books each category and status holds.
            invalidateOrganization(queryClient),
            // How many e-books have a value in each field may have changed.
            queryClient.invalidateQueries({
                queryKey: METADATA_FIELDS_QUERY_KEY,
            }),
        ]);
        setEditing(false);
    };

    const download = async (): Promise<void> => {
        triggerDownload(
            await sessionStore.authorizedRequest((accessToken) =>
                downloadEbook(ebookId, accessToken),
            ),
        );
    };

    const remove = async (): Promise<void> => {
        await sessionStore.authorizedRequest((accessToken) =>
            deleteEbook(ebookId, accessToken),
        );
        // Refetching the deleted e-book would only retry into 404s.
        queryClient.removeQueries({
            queryKey: ['ebooks', ebookId],
            exact: true,
        });
        await navigate({ to: '/' });
        await invalidateOrganization(queryClient);
    };

    if (data === undefined) {
        return (
            <>
                <PageHeader>
                    <BackToCatalog />
                </PageHeader>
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
            </>
        );
    }

    if (editing) {
        return (
            <>
                <PageHeader>
                    <span className={responsiveStyles.desktopOnly}>
                        <Button
                            variant="ghost"
                            leadingIcon="arrow_back"
                            className={styles.backLink}
                            onClick={() => {
                                setEditing(false);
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
                                setEditing(false);
                            }}
                        />
                    </span>
                    <PageTitle className={responsiveStyles.mobileOnly}>
                        <Trans id="ebook.edit.title">Edit e-book</Trans>
                    </PageTitle>
                    <PageHeaderSpacer />
                    <div className={styles.headerActions}>
                        <span className={responsiveStyles.desktopOnly}>
                            <Button
                                variant="secondary"
                                onClick={() => {
                                    setEditing(false);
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
                    <EbookEditForm
                        ebook={data}
                        formId={formId}
                        onSubmit={save}
                    />
                </main>
            </>
        );
    }

    return (
        <>
            <PageHeader>
                <BackToCatalog />
                <PageHeaderSpacer />
                <div
                    className={classNames(
                        styles.headerActions,
                        responsiveStyles.desktopOnly,
                    )}
                >
                    <Button
                        variant="secondary"
                        leadingIcon="download"
                        disabled={data.format === null}
                        onClick={() => {
                            void download();
                        }}
                    >
                        <Trans id="common.download">Download</Trans>
                    </Button>
                    <Button
                        variant="secondary"
                        leadingIcon="edit"
                        onClick={() => {
                            setEditing(true);
                        }}
                    >
                        <Trans id="common.edit">Edit</Trans>
                    </Button>
                    <ActionsMenu
                        trigger={
                            <DropdownMenu.Trigger
                                aria-label={t({
                                    id: 'common.moreActions',
                                    message: 'More actions',
                                })}
                                title={t({
                                    id: 'common.moreActions',
                                    message: 'More actions',
                                })}
                                className={buttonClassName({
                                    variant: 'secondary',
                                    iconOnly: true,
                                    leadingIcon: 'more_horiz',
                                })}
                            >
                                <ButtonContent leadingIcon="more_horiz" />
                            </DropdownMenu.Trigger>
                        }
                        onDelete={() => {
                            setDeleting(true);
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
                        icon="download"
                        label={t({
                            id: 'common.download',
                            message: 'Download',
                        })}
                        disabled={data.format === null}
                        onClick={() => {
                            void download();
                        }}
                    />
                    <HeaderIconButton
                        icon="edit"
                        label={t({ id: 'common.edit', message: 'Edit' })}
                        onClick={() => {
                            setEditing(true);
                        }}
                    />
                    <ActionsMenu
                        trigger={
                            <DropdownMenu.Trigger asChild>
                                <HeaderIconButton
                                    icon="more_horiz"
                                    label={t({
                                        id: 'common.moreActions',
                                        message: 'More actions',
                                    })}
                                />
                            </DropdownMenu.Trigger>
                        }
                        onDelete={() => {
                            setDeleting(true);
                        }}
                    />
                </div>
            </PageHeader>
            <main>
                <EbookDetails ebook={data} />
            </main>
            <DeleteEbookDialog
                open={deleting}
                onOpenChange={setDeleting}
                title={data.title}
                onConfirm={() => {
                    void remove();
                }}
            />
        </>
    );
}

/** Desktop: a labelled link back; phone: an arrow before the e-book title. */
function BackToCatalog(): ReactElement {
    const { t } = useLingui();

    return (
        <>
            <Link
                to="/"
                className={classNames(
                    buttonClassName({
                        variant: 'ghost',
                        leadingIcon: 'arrow_back',
                    }),
                    styles.backLink,
                    responsiveStyles.desktopOnly,
                )}
            >
                <ButtonContent leadingIcon="arrow_back">
                    <Trans id="nav.catalog">Catalog</Trans>
                </ButtonContent>
            </Link>
            <Link
                to="/"
                aria-label={t({
                    id: 'ebook.backToCatalog',
                    message: 'Back to catalog',
                })}
                title={t({
                    id: 'ebook.backToCatalog',
                    message: 'Back to catalog',
                })}
                className={classNames(
                    buttonClassName({
                        variant: 'ghost',
                        iconOnly: true,
                        leadingIcon: 'arrow_back',
                    }),
                    headerIconLinkClassName,
                    responsiveStyles.mobileOnly,
                )}
            >
                <ButtonContent leadingIcon="arrow_back" />
            </Link>
        </>
    );
}

interface ActionsMenuProps {
    readonly trigger: ReactElement;
    readonly onDelete: () => void;
}

function ActionsMenu({ trigger, onDelete }: ActionsMenuProps): ReactElement {
    return (
        <DropdownMenu.Root modal={false}>
            {trigger}
            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    align="end"
                    sideOffset={MENU_OFFSET}
                    className={classNames(overlayStyles.panel, styles.menu)}
                >
                    <DropdownMenu.Item
                        className={classNames(
                            overlayStyles.option,
                            overlayStyles.optionDanger,
                        )}
                        onSelect={onDelete}
                    >
                        <Icon name="delete" />
                        <Trans id="common.delete">Delete</Trans>
                    </DropdownMenu.Item>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
