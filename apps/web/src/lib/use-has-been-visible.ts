import { type RefObject, useEffect, useState } from 'react';

/** How close to the viewport an element counts as visible, to start early. */
const NEAR_VIEWPORT_MARGIN = '200px';

/**
 * Whether the element has come near the viewport. Once it has, it stays
 * true, so work started for a visible element is not undone by scrolling.
 */
export function useHasBeenVisible(ref: RefObject<Element | null>): boolean {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const element = ref.current;

        if (visible || element === null) {
            return undefined;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setVisible(true);
                }
            },
            { rootMargin: NEAR_VIEWPORT_MARGIN },
        );

        observer.observe(element);

        return () => {
            observer.disconnect();
        };
    }, [ref, visible]);

    return visible;
}
