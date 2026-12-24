import { useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { ChipInput } from '../../../ui/ChipInput';
import { Select } from '../../../ui/Select';
import { TextArea } from '../../../ui/TextArea';
import { TextInput } from '../../../ui/TextInput';
import type { DraftValue, FieldShape } from '../field-values';
import { languageOptions } from '../language';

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
                onChange={(event) => {
                    onChange(event.target.value);
                }}
            >
                <option value="">—</option>
                {languageOptions(text === '' ? null : text).map((option) => (
                    <option key={option.code} value={option.code}>
                        {option.name}
                    </option>
                ))}
            </Select>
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
                    onChange={(event) => {
                        onChange(event.target.value);
                    }}
                >
                    <option value="">—</option>
                    <option value="true">
                        {t({ id: 'common.yes', message: 'Yes' })}
                    </option>
                    <option value="false">
                        {t({ id: 'common.no', message: 'No' })}
                    </option>
                </Select>
            );
        case 'select':
            return (
                <Select
                    {...common}
                    value={text}
                    onChange={(event) => {
                        onChange(event.target.value);
                    }}
                >
                    <option value="">—</option>
                    {field.options.map((option) => (
                        <option key={option} value={option}>
                            {field.optionLabels?.get(option) ?? option}
                        </option>
                    ))}
                </Select>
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
