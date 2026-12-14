import { Prisma } from '@coorpus/prisma-client';

/**
 * The ICU collation a migration creates: digits within text compare as
 * numbers, so "Volume 2" sorts before "Volume 10". Arrays of text compare
 * item by item with it.
 */
export const NATURAL_COLLATION = Prisma.raw('"natural"');

/** Text as it sorts: ignoring case, with numbers in it in numeric order. */
export function naturalSortSql(text: Prisma.Sql): Prisma.Sql {
    return Prisma.sql`lower(${text}) COLLATE ${NATURAL_COLLATION}`;
}
