import type { ReactElement } from 'react';

import styles from './Divider.module.css';

interface DividerProps {
    readonly label: string;
}

export function Divider({ label }: DividerProps): ReactElement {
    return (
        <div className={styles.divider}>
            <span className={styles.rule} />
            {label}
            <span className={styles.rule} />
        </div>
    );
}
