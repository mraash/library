import { useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { ChipInput } from '../../../ui/ChipInput';
import { Select, type SelectOption } from '../../../ui/Select';
import { TextArea } from '../../../ui/TextArea';
import { TextInput } from '../../../ui/TextInput';
import type { DraftValue, FieldShape } from '../field-values';
import { languageOptions } from '../language';

const NO_VALUE_OPTION: SelectOption = { value: '', label: '—' };

interface FieldValueInputProps {
    readonly id?: string | undefined;
    readonly field: FieldShape;
    readonly value: DraftValue;
    readonly onChange: (value: DraftValue) => void;
    readonly invalid?: boolean | undefined;
    readonly placeholder?: string | undefined;
    readonly 'aria-label'?: string | undefined;
}

/** The input that suits a field's type, holding its value as a draft. */
export function FieldValueInput({
    id,
    field,
    value,
    onChange,
    invalid = false,
    placeholder,
    'aria-label': ariaLabel,
}: FieldValueInputProps): ReactElement {
    const { t } = useLingui();
    const text = typeof value === 'string' ? value : '';
    const common = {
        id,
        'aria-label': ariaLabel,
        'aria-invalid': invalid,
    };

    if (field.type === 'list') {
        return (
            <ChipInput
                id={id}
                aria-label={ariaLabel}
                invalid={invalid}
                placeholder={
                    placeholder ?? t({ id: 'common.add', message: 'Add' })
                }
                commaAdds={field.key !== 'publisher'}
                value={typeof value === 'string' ? [] : value}
                onChange={onChange}
            />
        );
    }

    if (field.key === 'language') {
        return (
            <Select
                {...common}
                value={text}
                options={[
                    NO_VALUE_OPTION,
                    ...languageOptions(text === '' ? null : text).map(
                        (option) => ({
                            value: option.code,
                            label: option.name,
                        }),
                    ),
                ]}
                onChange={onChange}
            />
        );
    }

    switch (field.type) {
        case 'longText':
            return (
                <TextArea
                    {...common}
                    invalid={invalid}
                    placeholder={placeholder}
                    value={text}
                    onChange={(event) => {
                        onChange(event.target.value);
                    }}
                />
            );
        case 'boolean':
            return (
                <Select
                    {...common}
                    value={text}
                    options={[
                        NO_VALUE_OPTION,
                        {
                            value: 'true',
                            label: t({ id: 'common.yes', message: 'Yes' }),
                        },
                        {
                            value: 'false',
                            label: t({ id: 'common.no', message: 'No' }),
                        },
                    ]}
                    onChange={onChange}
                />
            );
        case 'select':
            return (
                <Select
                    {...common}
                    value={text}
                    options={[
                        NO_VALUE_OPTION,
                        ...selectableValues(field.options, text).map(
                            (option) => ({
                                value: option,
                                label:
                                    field.optionLabels?.get(option) ?? option,
                            }),
                        ),
                    ]}
                    onChange={onChange}
                />
            );
        case 'text':
        case 'number':
        case 'date':
            return (
                <TextInput
                    {...common}
                    invalid={invalid}
                    type={
                        field.type === 'number'
                            ? 'number'
                            : field.type === 'date'
                              ? 'date'
                              : 'text'
                    }
                    step={field.type === 'number' ? 'any' : undefined}
                    placeholder={placeholder}
                    value={text}
                    onChange={(event) => {
                        onChange(event.target.value);
                    }}
                />
            );
    }
}

/** The options, and the current value when it is an alias of one of them. */
function selectableValues(
    options: readonly string[],
    current: string,
): readonly string[] {
    return current === '' || options.includes(current)
        ? options
        : [...options, current];
}
