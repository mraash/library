import {
    type EbookFilterField,
    ebookFormatSchema,
    type EbookSortField,
    FILTER_OPERATORS_BY_TYPE,
    type FilterCondition,
    type FilterOperator,
    type MetadataField,
    type SortDirection,
    VALUELESS_FILTER_OPERATORS,
} from '@coorpus/rest-contract';
import { t } from '@lingui/core/macro';
import { z } from 'zod';

import type { SegmentedOption } from '../../ui/Segmented';
import { type FieldShape, parseDraft } from '../metadata/field-values';
import type { OrganizationField } from '../organization/organization-fields';
import type { EbookFormat } from './ebook.api';

export const catalogViewSchema = z.enum(['grid', 'list', 'tree']);

export type CatalogView = z.infer<typeof catalogViewSchema>;

/** A field the catalog sorts, filters and edits in bulk by. */
export type CatalogField = MetadataField | OrganizationField;

/** The tree view groups the e-books under the category tree. */
export function viewOptions(): readonly SegmentedOption<CatalogView>[] {
    return [
        {
            value: 'grid',
            label: t({ id: 'catalog.viewOption.grid', message: 'Grid' }),
            icon: 'grid_view',
        },
        {
            value: 'list',
            label: t({ id: 'catalog.viewOption.list', message: 'List' }),
            icon: 'view_list',
        },
        {
            value: 'tree',
            label: t({ id: 'catalog.viewOption.tree', message: 'Tree' }),
            icon: 'account_tree',
        },
    ];
}

export interface CatalogSort {
    readonly field: EbookSortField;
    readonly direction: SortDirection;
}

export const DEFAULT_SORT: CatalogSort = {
    field: 'createdAt',
    direction: 'desc',
};

export const EBOOK_FORMATS: readonly EbookFormat[] = ebookFormatSchema.options;

/** A file input's `accept` for the formats the API takes. */
export const EBOOK_FILE_ACCEPT = EBOOK_FORMATS.map(
    (format) => `.${format}`,
).join(',');

/** The API refuses to bundle more e-books than this into one download. */
export const MAX_DOWNLOAD_MANY = 50;

/** A filter condition being edited: the value as its input holds it. */
export interface DraftCondition {
    readonly field: EbookFilterField;
    readonly operator: FilterOperator;
    readonly value: string;
}

/** What Add condition starts a new condition at. */
export const NEW_CONDITION: DraftCondition = {
    field: 'title',
    operator: 'contains',
    value: '',
};

/** The format filters as a select field over the format names. */
const FORMAT_FIELD: FieldShape = {
    key: 'format',
    type: 'select',
    options: EBOOK_FORMATS,
};

/** A filter field's shape; null for a custom field that no longer exists. */
export function filterFieldShape(
    field: EbookFilterField,
    fields: readonly CatalogField[],
): FieldShape | null {
    if (field === 'format') {
        return FORMAT_FIELD;
    }

    return fields.find((candidate) => candidate.key === field) ?? null;
}

/**
 * The input a condition's value needs: a list is matched one item at a
 * time, so it takes a single text.
 */
export function conditionValueShape(shape: FieldShape): FieldShape {
    return shape.type === 'list' ? { ...shape, type: 'text' } : shape;
}

export function operatorsFor(shape: FieldShape): readonly FilterOperator[] {
    return FILTER_OPERATORS_BY_TYPE[shape.type];
}

export function toDraftConditions(
    conditions: readonly FilterCondition[],
): DraftCondition[] {
    return conditions.map((condition) => ({
        field: condition.field,
        operator: condition.operator,
        value: condition.value === undefined ? '' : String(condition.value),
    }));
}

/**
 * The drafts that make a condition. One with a missing or unreadable
 * value, or on a field that is gone, is left out.
 */
export function toFilterConditions(
    drafts: readonly DraftCondition[],
    fields: readonly CatalogField[],
): FilterCondition[] {
    const conditions: FilterCondition[] = [];

    for (const draft of drafts) {
        const shape = filterFieldShape(draft.field, fields);

        if (shape === null || !operatorsFor(shape).includes(draft.operator)) {
            continue;
        }

        if (VALUELESS_FILTER_OPERATORS.includes(draft.operator)) {
            conditions.push({ field: draft.field, operator: draft.operator });
            continue;
        }

        const parsed = parseDraft(conditionValueShape(shape).type, draft.value);

        if (
            parsed.ok &&
            parsed.value !== null &&
            typeof parsed.value !== 'object'
        ) {
            conditions.push({
                field: draft.field,
                operator: draft.operator,
                value: parsed.value,
            });
        }
    }

    return conditions;
}
