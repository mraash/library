import type { CSSProperties, ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import styles from './Icon.module.css';

/** Only the icons the design uses; the icon font is subset to match. */
export type IconName = 'check' | 'mail' | 'visibility' | 'visibility_off';

interface IconProps {
    readonly name: IconName;
    readonly size?: number;
    readonly weight?: number;
    readonly className?: string | undefined;
}

const DEFAULT_SIZE = 16;

export function Icon({
    name,
    size = DEFAULT_SIZE,
    weight,
    className,
}: IconProps): ReactElement {
    const style: CSSProperties = {
        fontSize: `${String(size)}px`,
        width: `${String(size)}px`,
        ...(weight === undefined
            ? {}
            : { fontVariationSettings: `'wght' ${String(weight)}` }),
    };

    return (
        <span
            aria-hidden="true"
            className={classNames(styles.icon, className)}
            style={style}
        >
            {name}
        </span>
    );
}
