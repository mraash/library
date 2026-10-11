import { useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import { UNAVAILABLE_TITLE } from './button-look';
import { Icon, type IconName } from './Icon';
import styles from './Segmented.module.css';

export interface SegmentedOption<T extends string> {
    readonly value: T;
    /** Shown as text, or used as the accessible name of an icon option. */
    readonly label: string;
    readonly icon?: IconName;
    /** The feature behind it does not exist yet: drawn as designed, inert. */
    readonly unavailable?: boolean;
}

interface SegmentedProps<T extends string> {
    readonly label: string;
    readonly options: readonly SegmentedOption<T>[];
    readonly value: T;
    readonly onChange: (value: T) => void;
    readonly fullWidth?: boolean;
}

const ICON_SIZE = 18;

/** A row of mutually exclusive options, one of them always selected. */
export function Segmented<T extends string>({
    label,
    options,
    value,
    onChange,
    fullWidth = false,
}: SegmentedProps<T>): ReactElement {
    const { t } = useLingui();

    return (
        <div
            role="radiogroup"
            aria-label={label}
            className={classNames(styles.group, fullWidth && styles.fullWidth)}
        >
            {options.map((option) => {
                const unavailable = option.unavailable ?? false;
                const selected = option.value === value;

                return (
                    <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={
                            option.icon === undefined ? undefined : option.label
                        }
                        title={
                            unavailable
                                ? t(UNAVAILABLE_TITLE)
                                : option.icon === undefined
                                  ? undefined
                                  : option.label
                        }
                        disabled={unavailable}
                        className={classNames(
                            styles.option,
                            option.icon !== undefined && styles.iconOption,
                            selected && styles.selected,
                        )}
                        onClick={() => {
                            onChange(option.value);
                        }}
                    >
                        {option.icon === undefined ? (
                            option.label
                        ) : (
                            <Icon name={option.icon} size={ICON_SIZE} />
                        )}
                    </button>
                );
            })}
        </div>
    );
}
