import { useLingui } from '@lingui/react/macro';
import * as RadixSelect from '@radix-ui/react-select';
import {
    type CSSProperties,
    Fragment,
    type ReactElement,
    type Ref,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { classNames } from '../lib/class-names';
import { UNAVAILABLE_TITLE } from './button-look';
import fieldStyles from './Field.module.css';
import { Icon } from './Icon';
import overlayStyles from './Overlay.module.css';
import styles from './Select.module.css';

const LIST_OFFSET = 4;

/** The gap kept between the list and the edges of the window. */
const WINDOW_PADDING = 8;

/** The item that shows further options; no option has such a value. */
const MORE_ITEM_VALUE = 'more';

export interface SelectOption<Value extends string = string> {
    /** Empty for the option that stands for no value. */
    readonly value: Value;
    readonly label: string;
    /** What the closed control shows in place of the label, once chosen. */
    readonly selectedLabel?: string;
    readonly disabled?: boolean;
    /** How deep the option sits in a tree; 0 when absent. */
    readonly depth?: number;
    /** The language of the label, when it is not that of the interface. */
    readonly lang?: string;
}

/** A group of options under a line, behind a button at the end of the list. */
interface MoreOptions<Value extends string> {
    readonly label: string;
    /** Called once they are to be shown; no other group may have any of them. */
    readonly options: () => readonly SelectOption<Value>[];
}

interface SelectProps<Value extends string> {
    readonly id?: string | undefined;
    readonly options: readonly SelectOption<Value>[];
    readonly value: Value;
    /**
     * Opened one after another, and shown until the list closes; a chosen
     * option has to join the first ones.
     */
    readonly more?: readonly MoreOptions<Value>[] | undefined;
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
    options: firstOptions,
    value,
    more = [],
    onChange,
    disabled = false,
    unavailable = false,
    className,
    'aria-label': ariaLabel,
    'aria-invalid': ariaInvalid,
}: SelectProps<Value>): ReactElement {
    const { t } = useLingui();
    const [open, setOpen] = useState(false);
    /** The groups of further options that are no longer behind a button. */
    const [openedGroups, setOpenedGroups] = useState<
        readonly (readonly SelectOption<Value>[])[]
    >([]);
    const keepsOpen = useRef(false);
    const firstOpenedItem = useRef<HTMLDivElement>(null);
    const nextGroup = more[openedGroups.length];
    const options = [...firstOptions, ...openedGroups.flat()];
    const selected = options.find((option) => option.value === value);

    // The focus goes on from the button, which is gone.
    useLayoutEffect(() => {
        if (openedGroups.length > 0) {
            firstOpenedItem.current?.focus();
        }
    }, [openedGroups]);

    return (
        <span className={classNames(styles.wrapper, className)}>
            <RadixSelect.Root
                value={toItemValue(value)}
                disabled={unavailable || disabled}
                open={open}
                onOpenChange={(next) => {
                    // Radix closes the list after any item is chosen.
                    if (keepsOpen.current) {
                        keepsOpen.current = false;

                        return;
                    }

                    setOpen(next);
                    setOpenedGroups([]);
                }}
                onValueChange={(itemValue) => {
                    if (
                        itemValue === MORE_ITEM_VALUE &&
                        nextGroup !== undefined
                    ) {
                        keepsOpen.current = true;
                        setOpenedGroups([...openedGroups, nextGroup.options()]);

                        return;
                    }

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
                            {selected?.selectedLabel ?? selected?.label ?? ''}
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
                            {firstOptions.map((option) => (
                                <SelectItem
                                    key={option.value}
                                    option={option}
                                />
                            ))}
                            {openedGroups.map((group, groupIndex) => (
                                <Fragment key={groupIndex}>
                                    <RadixSelect.Separator
                                        className={overlayStyles.separator}
                                    />
                                    {group.map((option, index) => (
                                        <SelectItem
                                            key={option.value}
                                            ref={
                                                index === 0 &&
                                                groupIndex ===
                                                    openedGroups.length - 1
                                                    ? firstOpenedItem
                                                    : undefined
                                            }
                                            option={option}
                                        />
                                    ))}
                                </Fragment>
                            ))}
                            {nextGroup === undefined ? null : (
                                // Keyed, as Radix keeps the text of an item.
                                <Fragment key={openedGroups.length}>
                                    <RadixSelect.Separator
                                        className={overlayStyles.separator}
                                    />
                                    <RadixSelect.Item
                                        value={MORE_ITEM_VALUE}
                                        className={classNames(
                                            overlayStyles.option,
                                            styles.option,
                                            styles.more,
                                        )}
                                    >
                                        <span className={styles.label}>
                                            <RadixSelect.ItemText>
                                                {nextGroup.label}
                                            </RadixSelect.ItemText>
                                        </span>
                                        <Icon name="expand_more" />
                                    </RadixSelect.Item>
                                </Fragment>
                            )}
                        </RadixSelect.Viewport>
                    </RadixSelect.Content>
                </RadixSelect.Portal>
            </RadixSelect.Root>
        </span>
    );
}

function SelectItem({
    ref,
    option,
}: {
    readonly ref?: Ref<HTMLDivElement> | undefined;
    readonly option: SelectOption;
}): ReactElement {
    const depthStyle = { '--depth': option.depth ?? 0 } as CSSProperties;

    return (
        <RadixSelect.Item
            ref={ref}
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
