import { Trans } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { Outlet } from '@tanstack/react-router';
import { type ReactElement, useMemo, useState } from 'react';

import { classNames } from '../lib/class-names';
import overlayStyles from '../ui/Overlay.module.css';
import responsiveStyles from '../ui/Responsive.module.css';
import styles from './AppShell.module.css';
import {
    type NavigationDrawer,
    NavigationDrawerContext,
} from './navigation-drawer.context';
import { Sidebar } from './Sidebar';

/**
 * Frame of every signed-in screen: the sidebar beside the page on desktop,
 * the same sidebar in a drawer on a phone.
 */
export function AppShell(): ReactElement {
    const [drawerOpen, setDrawerOpen] = useState(false);
    const drawer = useMemo<NavigationDrawer>(
        () => ({
            open: () => {
                setDrawerOpen(true);
            },
        }),
        [],
    );

    return (
        <NavigationDrawerContext value={drawer}>
            <div className={styles.shell}>
                <aside
                    className={classNames(
                        styles.aside,
                        responsiveStyles.desktopOnly,
                    )}
                >
                    <Sidebar />
                </aside>
                <div className={styles.main}>
                    <Outlet />
                </div>
            </div>
            <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
                <Dialog.Portal>
                    <Dialog.Overlay className={overlayStyles.scrim} />
                    <Dialog.Content
                        className={styles.drawer}
                        aria-describedby={undefined}
                    >
                        <Dialog.Title className={styles.visuallyHidden}>
                            <Trans id="nav.title">Navigation</Trans>
                        </Dialog.Title>
                        <Sidebar
                            onNavigate={() => {
                                setDrawerOpen(false);
                            }}
                        />
                    </Dialog.Content>
                </Dialog.Portal>
            </Dialog.Root>
        </NavigationDrawerContext>
    );
}
