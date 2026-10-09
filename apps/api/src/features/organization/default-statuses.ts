import type { Prisma } from '@coorpus/prisma-client';

/** The statuses every account starts with, in display order. */
const DEFAULT_STATUS_NAMES: readonly string[] = [
    'Planned',
    'Reading',
    'Abandoned',
    'Finished',
];

/** The nested create that gives a new user the default statuses. */
export function defaultStatusesCreate(): Prisma.StatusCreateNestedManyWithoutUserInput {
    return {
        create: DEFAULT_STATUS_NAMES.map((name, position) => ({
            name,
            position,
        })),
    };
}
