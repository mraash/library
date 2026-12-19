import { Trans, useLingui } from '@lingui/react/macro';
import { Link, useRouterState } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import { BookcaseIcon } from '../ui/BookcaseIcon';
import { Icon, type IconName } from '../ui/Icon';
import { Wordmark } from '../ui/Wordmark';
import styles from './Sidebar.module.css';

const ICON_SIZE = 18;

interface SidebarProps {
    /** Called after a link is followed, so the phone drawer can close. */
    readonly onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: SidebarProps): ReactElement {
    const pathname = useRouterState({
        select: (state) => state.location.pathname,
    });
    const inCatalog = pathname === '/' || pathname.startsWith('/ebooks/');
    const inAccount = pathname === '/account';
    const inAuthors = pathname === '/fields/authors';
    const inFields = pathname.startsWith('/fields') && !inAuthors;
    const inCategories = pathname === '/categories';
    const inStatuses = pathname === '/statuses';
    const inSettings = pathname === '/settings';
    const { t } = useLingui();

    return (
        <nav
            className={styles.sidebar}
            aria-label={t({ id: 'nav.label', message: 'Main' })}
        >
            <div className={styles.wordmark}>
                <Wordmark />
            </div>
            <Link
                to="/"
                className={classNames(styles.item, inCatalog && styles.current)}
                aria-current={inCatalog ? 'page' : undefined}
                onClick={onNavigate}
            >
                <BookcaseIcon size={ICON_SIZE} className={styles.itemIcon} />
                <Trans id="nav.catalog">Library</Trans>
            </Link>
            <Link
                to="/fields"
                className={classNames(styles.item, inFields && styles.current)}
                aria-current={inFields ? 'page' : undefined}
                onClick={onNavigate}
            >
                <ItemIcon name="tune" />
                <Trans id="nav.fields">Fields</Trans>
            </Link>
            <Link
                to="/categories"
                className={classNames(
                    styles.item,
                    styles.subItem,
                    inCategories && styles.current,
                )}
                aria-current={inCategories ? 'page' : undefined}
                onClick={onNavigate}
            >
                <Trans id="nav.categories">Categories</Trans>
            </Link>
            <Link
                to="/statuses"
                className={classNames(
                    styles.item,
                    styles.subItem,
                    inStatuses && styles.current,
                )}
                aria-current={inStatuses ? 'page' : undefined}
                onClick={onNavigate}
            >
                <Trans id="field.status">Status</Trans>
            </Link>
            <Link
                to="/fields/$fieldKey"
                params={{ fieldKey: 'authors' }}
                className={classNames(
                    styles.item,
                    styles.subItem,
                    inAuthors && styles.current,
                )}
                aria-current={inAuthors ? 'page' : undefined}
                onClick={onNavigate}
            >
                <Trans id="field.authors">Authors</Trans>
            </Link>
            <div className={styles.spacer} />
            <Link
                to="/account"
                className={classNames(styles.item, inAccount && styles.current)}
                aria-current={inAccount ? 'page' : undefined}
                onClick={onNavigate}
            >
                <ItemIcon name="person" />
                <Trans id="nav.user">User</Trans>
            </Link>
            <Link
                to="/settings"
                className={classNames(
                    styles.item,
                    inSettings && styles.current,
                )}
                aria-current={inSettings ? 'page' : undefined}
                onClick={onNavigate}
            >
                <ItemIcon name="settings" />
                <Trans id="nav.settings">Settings</Trans>
            </Link>
        </nav>
    );
}

function ItemIcon({ name }: { readonly name: IconName }): ReactElement {
    return <Icon name={name} size={ICON_SIZE} className={styles.itemIcon} />;
}
