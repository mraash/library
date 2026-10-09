import { Link, useRouterState } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import { UNAVAILABLE_TITLE } from '../ui/button-look';
import { Icon, type IconName } from '../ui/Icon';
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

    return (
        <nav className={styles.sidebar} aria-label="Main">
            <div className={styles.wordmark}>Library</div>
            <Link
                to="/"
                className={classNames(styles.item, inCatalog && styles.current)}
                aria-current={inCatalog ? 'page' : undefined}
                onClick={onNavigate}
            >
                <ItemIcon name="auto_stories" />
                Catalog
            </Link>
            <Link
                to="/fields"
                className={classNames(styles.item, inFields && styles.current)}
                aria-current={inFields ? 'page' : undefined}
                onClick={onNavigate}
            >
                <ItemIcon name="tune" />
                Fields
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
                Categories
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
                Status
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
                Authors
            </Link>
            <div className={styles.spacer} />
            <Link
                to="/account"
                className={classNames(styles.item, inAccount && styles.current)}
                aria-current={inAccount ? 'page' : undefined}
                onClick={onNavigate}
            >
                <ItemIcon name="person" />
                User
            </Link>
            <UnavailableItem icon="settings" label="Settings" />
        </nav>
    );
}

interface UnavailableItemProps {
    /** Top-level items carry an icon; the items under Fields do not. */
    readonly icon?: IconName;
    readonly label: string;
}

/** A destination whose page does not exist yet. */
function UnavailableItem({ icon, label }: UnavailableItemProps): ReactElement {
    return (
        <button
            type="button"
            disabled
            title={UNAVAILABLE_TITLE}
            className={classNames(
                styles.item,
                icon === undefined && styles.subItem,
            )}
        >
            {icon === undefined ? null : <ItemIcon name={icon} />}
            {label}
        </button>
    );
}

function ItemIcon({ name }: { readonly name: IconName }): ReactElement {
    return <Icon name={name} size={ICON_SIZE} className={styles.itemIcon} />;
}
