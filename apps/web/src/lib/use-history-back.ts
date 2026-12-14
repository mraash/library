import { useCanGoBack, useRouter } from '@tanstack/react-router';
import type { MouseEvent } from 'react';

/**
 * Goes back in history, as the browser's Back does, when the app has a page
 * to go back to; otherwise runs the fallback, which should navigate with
 * replace so the page left does not stay behind in history. Resolves once
 * the page gone back to is shown, with whether it went back.
 */
export function useGoBack(): (
    fallback: () => Promise<void>,
) => Promise<boolean> {
    const router = useRouter();
    const canGoBack = useCanGoBack();

    return async (fallback) => {
        if (!canGoBack) {
            await fallback();

            return false;
        }

        await new Promise<void>((resolve) => {
            const unsubscribe = router.subscribe('onResolved', () => {
                unsubscribe();
                resolve();
            });
            router.history.back();
        });

        return true;
    };
}

/**
 * The click handler of an in-app Back link: goes back in history, as the
 * browser's Back does, when the app has a page to go back to. Otherwise, and
 * for a click that opens a new tab or window, the link's own navigation
 * runs, which should replace the current page.
 */
export function useBackLinkClick(): (
    event: MouseEvent<HTMLAnchorElement>,
) => void {
    const router = useRouter();
    const canGoBack = useCanGoBack();

    return (event) => {
        const opensElsewhere =
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey;

        if (!canGoBack || opensElsewhere || event.defaultPrevented) {
            return;
        }

        event.preventDefault();
        router.history.back();
    };
}
