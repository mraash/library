import type { ReactElement } from 'react';

import styles from './FormatBadge.module.css';

export function FormatBadge({
    format,
}: {
    readonly format: string;
}): ReactElement {
    return <span className={styles.badge}>{format}</span>;
}
