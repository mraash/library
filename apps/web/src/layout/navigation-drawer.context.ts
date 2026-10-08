import { createContext, useContext } from 'react';

/** Opens the phone layout's navigation drawer from a page's header. */
export interface NavigationDrawer {
    readonly open: () => void;
}

export const NavigationDrawerContext = createContext<NavigationDrawer | null>(
    null,
);

export function useNavigationDrawer(): NavigationDrawer {
    const drawer = useContext(NavigationDrawerContext);

    if (drawer === null) {
        throw new Error('useNavigationDrawer must be used inside AppShell');
    }

    return drawer;
}
