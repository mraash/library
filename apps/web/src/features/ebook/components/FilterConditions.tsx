import {
    type EbookFilterField,
    type FilterOperator,
    isOrganizationFieldKey,
    VALUELESS_FILTER_OPERATORS,
} from '@coorpus/rest-contract';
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

const FORMAT_LABEL = 'Format';

function operatorLabel(operator: FilterOperator, shape: FieldShape): string {
    const dated = shape.type === 'date';

    switch (operator) {
        case 'is':
            return 'is';
        case 'isNot':
            return 'is not';
        case 'contains':
            return 'contains';
        case 'lessThan':
            return dated ? 'is before' : 'is less than';
        case 'greaterThan':
            return dated ? 'is after' : 'is more than';
        case 'isEmpty':
            return 'is empty';
        case 'isNotEmpty':
            return 'is not empty';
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
                Add condition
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
    const shape = filterFieldShape(condition.field, fields);

    if (shape === null) {
        return null;
    }

    const operators = operatorsFor(shape);

    return (
        <div className={styles.condition}>
            <Select
                aria-label="Field"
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
                <option value="format">{FORMAT_LABEL}</option>
                {fields
                    .filter((field) => isOrganizationFieldKey(field.key))
                    .map((field) => (
                        <option key={field.key} value={field.key}>
                            {field.name}
                        </option>
                    ))}
            </Select>
            <Select
                aria-label="Operator"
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
                    aria-label="Value"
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
                aria-label="Remove condition"
                title="Remove condition"
                onClick={onRemove}
            />
        </div>
    );
}
