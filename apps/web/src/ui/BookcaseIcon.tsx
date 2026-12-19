import type { ReactElement } from 'react';

interface BookcaseIconProps {
    readonly size: number;
    readonly className?: string | undefined;
}

/**
 * A bookcase on legs. Drawn for the product, as Material Symbols has none;
 * its lines are as thick as those of the icons of `Icon`.
 */
export function BookcaseIcon({
    size,
    className,
}: BookcaseIconProps): ReactElement {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            className={className}
            style={{ flex: 'none' }}
        >
            {/* The case, its shelf and its legs. */}
            <rect
                x="4"
                y="3"
                width="16"
                height="16"
                rx="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
            />
            <rect x="4" y="10" width="16" height="2" />
            <rect x="4" y="19" width="2" height="3" />
            <rect x="18" y="19" width="2" height="3" />
            {/* Two books on each shelf. */}
            <rect x="7" y="5.5" width="2" height="5" />
            <rect x="10.5" y="5.5" width="2" height="5" />
            <rect x="11.5" y="13.5" width="2" height="5" />
            <rect x="15" y="13.5" width="2" height="5" />
        </svg>
    );
}
