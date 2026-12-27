import { Prisma } from '@coorpus/prisma-client';
import {
    canChangeValues,
    type ListedValue,
    listedValueSchemaOf,
    type MetadataFieldKey,
    type ReplaceFieldValueRequest,
    VALUE_TAKEN_MESSAGE,
} from '@coorpus/rest-contract';
import {
    BadRequestException,
    ConflictException,
    Injectable,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { toValueColumns } from './custom-field-values';
import type { FieldRef } from './field-ref';
import { browsedValueSql, fieldValueSql } from './field-sql';
import { StoredFileMetadataService } from './file-metadata/stored-file-metadata.service';

/** What an e-book has in the field. */
interface HeldRow {
    readonly id: string;
    readonly value: ListedValue | null;
}

/** The values of fields that hold one plain value: neither select nor list. */
@Injectable()
export class SingleValueService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly storedFiles: StoredFileMetadataService,
    ) {}

    /**
     * Gives the new value to every e-book that holds the old one, and to its
     * file. Where another e-book has the new value already, the two become one,
     * if the request allows that.
     */
    public async replace(
        userId: string,
        key: MetadataFieldKey,
        ref: FieldRef,
        { value, newValue: input, merge }: ReplaceFieldValueRequest,
    ): Promise<void> {
        if (!canChangeValues(key)) {
            throw new BadRequestException(
                `The values of the field "${ref.name}" cannot be changed`,
            );
        }

        const parsed = listedValueSchemaOf(key, ref.type).safeParse(input);

        if (!parsed.success) {
            throw new BadRequestException(
                `The value does not suit the field "${ref.name}"`,
            );
        }

        const newValue = parsed.data;

        const ebookIds = await this.prisma.$transaction(async (tx) => {
            const rows = await findHeld(tx, userId, ref);
            const ids = rows
                .filter((row) => row.value === value)
                .map((row) => row.id);

            if (ids.length === 0) {
                throw new BadRequestException(
                    `"${String(value)}" is not a value of the field "${ref.name}"`,
                );
            }

            if (newValue === value) {
                return [];
            }

            if (!merge && rows.some((row) => row.value === newValue)) {
                throw new ConflictException(VALUE_TAKEN_MESSAGE);
            }

            await writeValue(tx, ref, ids, newValue);

            return ids;
        });

        await this.storedFiles.write(ebookIds);
    }
}

async function findHeld(
    tx: Prisma.TransactionClient,
    userId: string,
    ref: FieldRef,
): Promise<HeldRow[]> {
    const stored = fieldValueSql(ref);
    // A long text is listed by its start, but only a whole one is replaced.
    const value =
        ref.type === 'longText' ? stored : browsedValueSql(ref, stored);

    return tx.$queryRaw<HeldRow[]>`
        SELECT e."id", ${value} AS "value"
        FROM "ebooks" e
        WHERE e."user_id" = ${userId}::uuid`;
}

async function writeValue(
    tx: Prisma.TransactionClient,
    ref: FieldRef,
    ebookIds: readonly string[],
    value: ListedValue,
): Promise<void> {
    if (ref.kind === 'custom') {
        await tx.ebookFieldValue.updateMany({
            where: { fieldId: ref.field.id, ebookId: { in: [...ebookIds] } },
            data: toValueColumns(ref.field.type, value),
        });
    }

    await tx.ebook.updateMany({
        where: { id: { in: [...ebookIds] } },
        data: {
            ...(ref.kind === 'default' ? { [ref.key]: value } : {}),
            updatedAt: new Date(),
        },
    });
}
