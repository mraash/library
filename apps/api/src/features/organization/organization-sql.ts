import { Prisma } from '@coorpus/prisma-client';
import {
    FILTER_OPERATORS_BY_TYPE,
    type FilterOperator,
    ORGANIZATION_FIELD_NAMES,
    type OrganizationFieldKey,
} from '@coorpus/rest-contract';
import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

import { NATURAL_COLLATION } from '../../prisma/natural-sort';

/** Organization fields filter with the operators of a select field. */
const ORGANIZATION_OPERATORS = FILTER_OPERATORS_BY_TYPE.select;

const COLUMNS: Readonly<Record<OrganizationFieldKey, Prisma.Sql>> = {
    category: Prisma.sql`e."category_id"`,
    status: Prisma.sql`e."status_id"`,
};

/**
 * The value an organization field sorts by on the e-book aliased `e`: a
 * category's path from the top as an array of lowercased names, which
 * compare one by one in natural order, so a sub-category follows its
 * parent; a status's position. NULL when the e-book has none.
 */
export function organizationSortSql(key: OrganizationFieldKey): Prisma.Sql {
    switch (key) {
        case 'category':
            return Prisma.sql`(
                WITH RECURSIVE path AS (
                    SELECT c."parent_id", ARRAY[lower(c."name")] AS "value"
                    FROM "categories" c
                    WHERE c."id" = e."category_id"
                    UNION ALL
                    SELECT c."parent_id", lower(c."name") || path."value"
                    FROM "categories" c
                    JOIN path ON c."id" = path."parent_id"
                )
                SELECT path."value" COLLATE ${NATURAL_COLLATION}
                FROM path WHERE path."parent_id" IS NULL
            )`;
        case 'status':
            return Prisma.sql`(
                SELECT s."position" FROM "statuses" s
                WHERE s."id" = e."status_id"
            )`;
    }
}

/**
 * A filter condition on an organization field of the e-book aliased `e`.
 * The value is an id; "is" on a category matches its sub-categories too.
 * Ids of another user's rows match nothing, as no e-book of this user
 * refers to them.
 */
export function organizationConditionSql(
    key: OrganizationFieldKey,
    operator: FilterOperator,
    value: unknown,
): Prisma.Sql {
    const column = COLUMNS[key];

    if (!ORGANIZATION_OPERATORS.includes(operator)) {
        throw new BadRequestException(
            `The field "${ORGANIZATION_FIELD_NAMES[key]}" cannot be filtered with "${operator}"`,
        );
    }

    switch (operator) {
        case 'isEmpty':
            return Prisma.sql`${column} IS NULL`;
        case 'isNotEmpty':
            return Prisma.sql`${column} IS NOT NULL`;
        case 'is':
            return Prisma.sql`${column} IN (${matchedIdsSql(key, value)})`;
        case 'isNot':
            return Prisma.sql`(${column} IS NULL OR ${column} NOT IN (${matchedIdsSql(key, value)}))`;
        default:
            // Excluded by the operator check above.
            throw new Error(`Unexpected operator: ${operator}`);
    }
}

/** The ids "is" matches: the status itself, or the category's subtree. */
function matchedIdsSql(key: OrganizationFieldKey, value: unknown): Prisma.Sql {
    const id = z.uuid().safeParse(value);

    if (!id.success) {
        throw new BadRequestException(
            `The filter value does not suit the field "${ORGANIZATION_FIELD_NAMES[key]}"`,
        );
    }

    switch (key) {
        case 'category':
            return Prisma.sql`
                WITH RECURSIVE subtree AS (
                    SELECT c."id" FROM "categories" c
                    WHERE c."id" = ${id.data}::uuid
                    UNION ALL
                    SELECT c."id" FROM "categories" c
                    JOIN subtree ON c."parent_id" = subtree."id"
                )
                SELECT subtree."id" FROM subtree`;
        case 'status':
            return Prisma.sql`SELECT ${id.data}::uuid`;
    }
}
