import { Trans, useLingui } from '@lingui/react/macro';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { type ReactElement, useState } from 'react';

import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
} from '../../../layout/PageHeader';
import { classNames } from '../../../lib/class-names';
import { useGoBack } from '../../../lib/use-history-back';
import { Button, ButtonContent } from '../../../ui/Button';
import { buttonClassName } from '../../../ui/button-look';
import { Icon } from '../../../ui/Icon';
import overlayStyles from '../../../ui/Overlay.module.css';
import responsiveStyles from '../../../ui/Responsive.module.css';
import { sessionStore } from '../../auth/session.store';
import { invalidateOrganization } from '../../organization/organization.queries';
import { BackToCatalog } from '../components/BackToCatalog';
import { DeleteEbookDialog } from '../components/DeleteEbookDialog';
import { EbookDetails } from '../components/EbookDetails';
import { EbookPageFallback } from '../components/EbookPageFallback';
import { deleteEbook, downloadEbook, triggerDownload } from '../ebook.api';
import { ebookBySlugQueryKey, useEbookBySlug } from '../ebook.queries';
import styles from './EbookPage.module.css';

const MENU_OFFSET = 6;

export function EbookDetailPage(): ReactElement {
    const { slug } = useParams({ from: '/app/book/$slug' });
    const navigate = useNavigate();
    const { t } = useLingui();
    const queryClient = useQueryClient();
    const goBack = useGoBack();
    const [deleting, setDeleting] = useState(false);
    const { data, error, isPending } = useEbookBySlug(slug);

    if (data === undefined) {
        return <EbookPageFallback isPending={isPending} error={error} />;
    }

    const download = async (): Promise<void> => {
        triggerDownload(
            await sessionStore.authorizedRequest((accessToken) =>
                downloadEbook(data.id, accessToken),
            ),
        );
    };

    const remove = async (): Promise<void> => {
        await sessionStore.authorizedRequest((accessToken) =>
            deleteEbook(data.id, accessToken),
        );
        // The deleted e-book's page does not stay behind in history.
        await goBack(() => navigate({ to: '/', replace: true }));
        // Refetching the deleted e-book would only end in a 404.
        queryClient.removeQueries({
            queryKey: ebookBySlugQueryKey(slug),
            exact: true,
        });
        await invalidateOrganization(queryClient);
    };

    const edit = (): void => {
        void navigate({ to: '/book/$slug/edit', params: { slug } });
    };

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
                    <Link
                        to="/book/$slug/edit"
                        params={{ slug }}
                        className={buttonClassName({
                            variant: 'secondary',
                            leadingIcon: 'edit',
                        })}
                    >
                        <ButtonContent leadingIcon="edit">
                            <Trans id="common.edit">Edit</Trans>
                        </ButtonContent>
                    </Link>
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
                        onClick={edit}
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
