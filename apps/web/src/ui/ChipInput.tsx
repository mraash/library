import { useLingui } from '@lingui/react/macro';
import { type ReactElement, useState } from 'react';

import { classNames } from '../lib/class-names';
import styles from './ChipInput.module.css';
import fieldStyles from './Field.module.css';
import { Icon } from './Icon';

const REMOVE_ICON_SIZE = 14;

interface ChipInputProps {
    readonly id?: string | undefined;
    readonly value: readonly string[];
    readonly onChange: (value: string[]) => void;
    readonly placeholder?: string | undefined;
    readonly invalid?: boolean | undefined;
    readonly maxLength?: number | undefined;
    /** Whether a comma adds the item; otherwise it is a part of the text. */
    readonly commaAdds?: boolean | undefined;
    readonly 'aria-label'?: string | undefined;
}

/**
 * A list of short texts. Enter, or a comma, adds what is typed; Backspace in
 * an empty input removes the last item. An item equal to one already there,
 * ignoring case, is not added twice.
 */
export function ChipInput({
    id,
    value,
    onChange,
    placeholder,
    invalid = false,
    maxLength,
    commaAdds = true,
    'aria-label': ariaLabel,
}: ChipInputProps): ReactElement {
    const { t } = useLingui();
    const [draft, setDraft] = useState('');

    const commit = (): void => {
        const item = draft.trim();

        setDraft('');

        if (
            item === '' ||
            value.some(
                (existing) => existing.toLowerCase() === item.toLowerCase(),
            )
        ) {
            return;
        }

        onChange([...value, item]);
    };

    return (
        <div
            className={classNames(
                fieldStyles.control,
                styles.control,
                invalid && fieldStyles.controlInvalid,
            )}
        >
            {value.map((item, index) => (
                <span key={item} className={styles.chip}>
                    {item}
                    <button
                        type="button"
                        aria-label={t({
                            id: 'chips.remove',
                            message: `Remove ${item}`,
                        })}
                        title={t({
                            id: 'chips.remove',
                            message: `Remove ${item}`,
                        })}
                        className={styles.remove}
                        onClick={() => {
                            onChange(
                                value.filter((_, other) => other !== index),
                            );
                        }}
                    >
                        <Icon name="close" size={REMOVE_ICON_SIZE} />
                    </button>
                </span>
            ))}
            <input
                id={id}
                aria-label={ariaLabel}
                aria-invalid={invalid}
                className={classNames(fieldStyles.bareInput, styles.input)}
                placeholder={placeholder}
                maxLength={maxLength}
                value={draft}
                onChange={(event) => {
                    setDraft(event.target.value);
                }}
                onKeyDown={(event) => {
                    if (
                        event.key === 'Enter' ||
                        (commaAdds && event.key === ',')
                    ) {
                        event.preventDefault();
                        commit();
                    } else if (
                        event.key === 'Backspace' &&
                        draft === '' &&
                        value.length > 0
                    ) {
                        onChange(value.slice(0, -1));
                    }
                }}
                onBlur={commit}
            />
        </div>
    );
}
