import type { ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import fieldStyles from './Field.module.css';
import { Icon } from './Icon';
import styles from './SearchField.module.css';

interface SearchFieldProps {
    /** Names the field; shown inside it while it is empty. */
    readonly label: string;
    readonly value: string;
    readonly onChange: (value: string) => void;
    readonly className?: string | undefined;
}

export function SearchField({
    label,
    value,
    onChange,
    className,
}: SearchFieldProps): ReactElement {
    return (
        <label
            className={classNames(
                fieldStyles.control,
                styles.control,
                className,
            )}
        >
            <Icon name="search" />
            <input
                type="search"
                aria-label={label}
                placeholder={label}
                className={classNames(fieldStyles.bareInput, styles.input)}
                value={value}
                onChange={(event) => {
                    onChange(event.target.value);
                }}
            />
        </label>
    );
}
