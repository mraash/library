import {
    type EbookFilterField,
    type FilterOperator,
    isOrganizationFieldKey,
    VALUELESS_FILTER_OPERATORS,
} from '@coorpus/rest-contract';
import { t } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { Button } from '../../../ui/Button';
import { Select } from '../../../ui/Select';
import { FieldValueInput } from '../../metadata/components/FieldValueInput';
import type { FieldShape } from '../../metadata/field-values';
import {
    type CatalogField,
    conditionValueShape,
    type DraftCondition,
    filterFieldShape,
    NEW_CONDITION,
    operatorsFor,
} from '../catalog';
import styles from './FilterConditions.module.css';

function operatorLabel(operator: FilterOperator, shape: FieldShape): string {
    const dated = shape.type === 'date';

    switch (operator) {
        case 'is':
            return t({ id: 'filter.operator.is', message: 'is' });
        case 'isNot':
            return t({ id: 'filter.operator.isNot', message: 'is not' });
        case 'contains':
            return t({ id: 'filter.operator.contains', message: 'contains' });
        case 'lessThan':
            return dated
                ? t({ id: 'filter.operator.isBefore', message: 'is before' })
                : t({
                      id: 'filter.operator.isLessThan',
                      message: 'is less than',
                  });
        case 'greaterThan':
            return dated
                ? t({ id: 'filter.operator.isAfter', message: 'is after' })
                : t({
                      id: 'filter.operator.isMoreThan',
                      message: 'is more than',
                  });
        case 'isEmpty':
            return t({ id: 'filter.operator.isEmpty', message: 'is empty' });
        case 'isNotEmpty':
            return t({
                id: 'filter.operator.isNotEmpty',
                message: 'is not empty',
            });
    }
}

interface FilterConditionsProps {
    readonly fields: readonly CatalogField[];
    readonly value: readonly DraftCondition[];
    readonly onChange: (conditions: DraftCondition[]) => void;
}

/** The condition rows of a filter; the conditions combine with AND. */
export function FilterConditions({
    fields,
    value,
    onChange,
}: FilterConditionsProps): ReactElement {
    const replace = (index: number, condition: DraftCondition): void => {
        onChange(value.map((other, at) => (at === index ? condition : other)));
    };

    return (
        <div className={styles.conditions}>
            {value.map((condition, index) => (
                <ConditionRow
                    // Rows have no identity of their own; order is stable.
                    key={index}
                    fields={fields}
                    condition={condition}
                    onChange={(next) => {
                        replace(index, next);
                    }}
                    onRemove={() => {
                        onChange(value.filter((_, at) => at !== index));
                    }}
                />
            ))}
            <Button
                variant="ghost"
                size="small"
                leadingIcon="add"
                className={styles.addCondition}
                onClick={() => {
                    onChange([...value, NEW_CONDITION]);
                }}
            >
                <Trans id="filter.addCondition">Add condition</Trans>
            </Button>
        </div>
    );
}

interface ConditionRowProps {
    readonly fields: readonly CatalogField[];
    readonly condition: DraftCondition;
    readonly onChange: (condition: DraftCondition) => void;
    readonly onRemove: () => void;
}

function ConditionRow({
    fields,
    condition,
    onChange,
    onRemove,
}: ConditionRowProps): ReactElement | null {
    const { t } = useLingui();
    const shape = filterFieldShape(condition.field, fields);

    if (shape === null) {
        return null;
    }

    const operators = operatorsFor(shape);

    return (
        <div className={styles.condition}>
            <Select
                aria-label={t({ id: 'common.field', message: 'Field' })}
                value={condition.field}
                onChange={(event) => {
                    const field = event.target.value as EbookFilterField;
                    const next = filterFieldShape(field, fields);

                    if (next !== null) {
                        onChange({
                            field,
                            operator: operatorsFor(next)[0] ?? 'is',
                            value: '',
                        });
                    }
                }}
            >
                {fields
                    .filter((field) => !isOrganizationFieldKey(field.key))
                    .map((field) => (
                        <option key={field.key} value={field.key}>
                            {field.name}
                        </option>
                    ))}
                <option value="format">
                    {t({ id: 'common.format', message: 'Format' })}
                </option>
                {fields
                    .filter((field) => isOrganizationFieldKey(field.key))
                    .map((field) => (
                        <option key={field.key} value={field.key}>
                            {field.name}
                        </option>
                    ))}
            </Select>
            <Select
                aria-label={t({
                    id: 'filter.operatorLabel',
                    message: 'Operator',
                })}
                value={condition.operator}
                onChange={(event) => {
                    onChange({
                        ...condition,
                        operator: event.target.value as FilterOperator,
                    });
                }}
            >
                {operators.map((operator) => (
                    <option key={operator} value={operator}>
                        {operatorLabel(operator, shape)}
                    </option>
                ))}
            </Select>
            {VALUELESS_FILTER_OPERATORS.includes(condition.operator) ? (
                <span />
            ) : (
                <FieldValueInput
                    aria-label={t({ id: 'common.value', message: 'Value' })}
                    field={conditionValueShape(shape)}
                    value={condition.value}
                    onChange={(next) => {
                        onChange({
                            ...condition,
                            value: typeof next === 'string' ? next : '',
                        });
                    }}
                />
            )}
            <Button
                variant="ghost"
                size="small"
                iconOnly
                leadingIcon="close"
                aria-label={t({
                    id: 'filter.removeCondition',
                    message: 'Remove condition',
                })}
                title={t({
                    id: 'filter.removeCondition',
                    message: 'Remove condition',
                })}
                onClick={onRemove}
            />
        </div>
    );
}
