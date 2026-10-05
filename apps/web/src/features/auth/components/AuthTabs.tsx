import { Link } from '@tanstack/react-router';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import styles from './AuthTabs.module.css';

interface AuthTabsProps {
    readonly active: 'log-in' | 'sign-up';
}

export function AuthTabs({ active }: AuthTabsProps): ReactElement {
    return (
        <nav className={styles.tabs}>
            <Link
                to="/login"
                className={classNames(
                    styles.tab,
                    active === 'log-in' && styles.tabActive,
                )}
            >
                Log in
            </Link>
            <Link
                to="/signup"
                className={classNames(
                    styles.tab,
                    active === 'sign-up' && styles.tabActive,
                )}
            >
                Sign up
            </Link>
        </nav>
    );
}
