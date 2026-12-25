import { useLingui } from '@lingui/react/macro';
import * as RadixSelect from '@radix-ui/react-select';
import type { CSSProperties, ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import { UNAVAILABLE_TITLE } from './button-look';
import fieldStyles from './Field.module.css';
import { Icon } from './Icon';
import overlayStyles from './Overlay.module.css';
import styles from './Select.module.css';

const LIST_OFFSET = 4;

/** The gap kept between the list and the edges of the window. */
const WINDOW_PADDING = 8;

export interface SelectOption<Value extends string = string> {
    /** Empty for the option that stands for no value. */
    readonly value: Value;
    readonly label: string;
    readonly disabled?: boolean;
    /** How deep the option sits in a tree; 0 when absent. */
    readonly depth?: number;
    /** The language of the label, when it is not that of the interface. */
    readonly lang?: string;
}

interface SelectProps<Value extends string> {
    readonly id?: string | undefined;
    readonly options: readonly SelectOption<Value>[];
    readonly value: Value;
    readonly onChange: (value: Value) => void;
    readonly disabled?: boolean;
    /** The feature behind it does not exist yet: drawn as designed, inert. */
    readonly unavailable?: boolean;
    readonly className?: string | undefined;
    readonly 'aria-label'?: string | undefined;
    readonly 'aria-invalid'?: boolean | undefined;
}

/** The design's dropdown control; its list stays inside the window. */
export function Select<Value extends string>({
    id,
    options,
    value,
    onChange,
    disabled = false,
    unavailable = false,
    className,
    'aria-label': ariaLabel,
    'aria-invalid': ariaInvalid,
}: SelectProps<Value>): ReactElement {
    const { t } = useLingui();
    const selected = options.find((option) => option.value === value);

    return (
        <span className={classNames(styles.wrapper, className)}>
            <RadixSelect.Root
                value={toItemValue(value)}
                disabled={unavailable || disabled}
                onValueChange={(itemValue) => {
                    // Radix also reports values that no option has.
                    const next = options.find(
                        (option) => toItemValue(option.value) === itemValue,
                    );

                    if (next !== undefined) {
                        onChange(next.value);
                    }
                }}
            >
                <RadixSelect.Trigger
                    id={id}
                    aria-label={ariaLabel}
                    aria-invalid={ariaInvalid}
                    title={unavailable ? t(UNAVAILABLE_TITLE) : undefined}
                    className={classNames(
                        fieldStyles.control,
                        unavailable && fieldStyles.unavailable,
                        styles.trigger,
                        value === '' && styles.empty,
                    )}
                >
                    <span className={styles.label} lang={selected?.lang}>
                        <RadixSelect.Value>
                            {selected?.label ?? ''}
                        </RadixSelect.Value>
                    </span>
                    <Icon name="expand_more" className={styles.chevron} />
                </RadixSelect.Trigger>
                <RadixSelect.Portal>
                    <RadixSelect.Content
                        position="popper"
                        sideOffset={LIST_OFFSET}
                        collisionPadding={WINDOW_PADDING}
                        className={classNames(overlayStyles.panel, styles.list)}
                    >
                        <RadixSelect.Viewport className={styles.viewport}>
                            {options.map((option) => (
                                <SelectItem
                                    key={option.value}
                                    option={option}
                                />
                            ))}
                        </RadixSelect.Viewport>
                    </RadixSelect.Content>
                </RadixSelect.Portal>
            </RadixSelect.Root>
        </span>
    );
}

function SelectItem({
    option,
}: {
    readonly option: SelectOption;
}): ReactElement {
    const depthStyle = { '--depth': option.depth ?? 0 } as CSSProperties;

    return (
        <RadixSelect.Item
            value={toItemValue(option.value)}
            disabled={option.disabled ?? false}
            lang={option.lang}
            className={classNames(overlayStyles.option, styles.option)}
            style={depthStyle}
        >
            <span className={styles.label}>
                <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
            </span>
            <RadixSelect.ItemIndicator className={styles.check}>
                <Icon name="check" />
            </RadixSelect.ItemIndicator>
        </RadixSelect.Item>
    );
}

/** Radix refuses an item with an empty value, so every value is prefixed. */
function toItemValue(value: string): string {
    return `=${value}`;
}
