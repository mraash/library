import type { ReactElement, ReactNode } from 'react';

import styles from './Field.module.css';

interface FieldProps {
    readonly id: string;
    readonly label: string;
    readonly hint?: string | undefined;
    readonly error?: string | undefined;
    readonly children: ReactNode;
}

/** Label, control and, below it, either the field's hint or its error. */
export function Field({
    id,
    label,
    hint,
    error,
    children,
}: FieldProps): ReactElement {
    return (
        <div className={styles.field}>
            <label className={styles.label} htmlFor={id}>
                {label}
            </label>
            {children}
            {error === undefined && hint !== undefined ? (
                <span className={styles.hint}>{hint}</span>
            ) : null}
            {error === undefined ? null : (
                <span className={styles.error}>{error}</span>
            )}
        </div>
    );
}
