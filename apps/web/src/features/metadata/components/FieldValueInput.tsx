import { useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { ChipInput } from '../../../ui/ChipInput';
import { Select, type SelectOption } from '../../../ui/Select';
import { TextArea } from '../../../ui/TextArea';
import { TextInput } from '../../../ui/TextInput';
import type { DraftValue, FieldShape } from '../field-values';
import { commonLanguages, languageLabel, rareLanguages } from '../language';

const NO_VALUE_OPTION: SelectOption = { value: '', label: '—' };

interface FieldValueInputProps {
    readonly id?: string | undefined;
    readonly field: FieldShape;
    readonly value: DraftValue;
    readonly onChange: (value: DraftValue) => void;
    readonly invalid?: boolean | undefined;
    readonly placeholder?: string | undefined;
    /** Lets the user choose a language that is not among theirs yet. */
    readonly offersAllLanguages?: boolean;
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
    offersAllLanguages = false,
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
        const languages = selectableValues(field.options, text);
        const commonCodes = commonLanguages(languages);

        return (
            <Select
                {...common}
                value={text}
                options={[NO_VALUE_OPTION, ...languages.map(languageOption)]}
                more={
                    offersAllLanguages
                        ? [
                              {
                                  label: t({
                                      id: 'language.showMore',
                                      message: 'More languages',
                                  }),
                                  options: () =>
                                      commonCodes.map(languageOption),
                              },
                              {
                                  label: t({
                                      id: 'language.showAll',
                                      message: 'All languages',
                                  }),
                                  options: () =>
                                      rareLanguages(languages).map(
                                          languageOption,
                                      ),
                              },
                          ].slice(commonCodes.length === 0 ? 1 : 0)
                        : undefined
                }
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

function languageOption(code: string): SelectOption {
    return { value: code, label: languageLabel(code), selectedLabel: code };
}

/**
 * The options, and the current value when it is not among them: an alias of
 * one, or a language just chosen.
 */
function selectableValues(
    options: readonly string[],
    current: string,
): readonly string[] {
    return current === '' || options.includes(current)
        ? options
        : [...options, current];
}
