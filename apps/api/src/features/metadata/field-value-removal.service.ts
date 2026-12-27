import { Prisma } from '@coorpus/prisma-client';
import {
    canChangeValues,
    type ListedValue,
    type MetadataFieldKey,
    SELECT_NEEDS_OPTION_MESSAGE,
} from '@coorpus/rest-contract';
import { BadRequestException, Injectable } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { type FieldRef, resolveFieldRef } from './field-ref';
import { browsedValueSql, fieldValueSql } from './field-sql';
import { StoredFileMetadataService } from './file-metadata/stored-file-metadata.service';
import { removeLanguages } from './language-options';
import { MetadataFieldService } from './metadata-field.service';
import { valueNamed } from './value-aliases';

/** Hundreds of e-books to change take well under this. */
const TRANSACTION_TIMEOUT_MS = 30000;

/** Whether a value, as the list of the field's values has it, is deleted. */
type IsRemoved = (held: ListedValue) => boolean;

/** What an e-book has in the field: one value, or the items of a list. */
interface HeldRow {
    readonly id: string;
    readonly value: ListedValue | readonly string[] | null;
}

/** An e-book with a deleted value, and the items of its list that stay. */
interface AffectedEbook {
    readonly id: string;
    readonly remaining: readonly string[];
}

/** Deletes values of a field, whatever its type. */
@Injectable()
export class FieldValueRemovalService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly fields: MetadataFieldService,
        private readonly storedFiles: StoredFileMetadataService,
    ) {}

    /**
     * Deletes the values from every e-book and its file. The aliases of a value
     * go with it, and so do the e-books' values under them; an option of a
     * select is no longer one. Long texts that start the same are one value.
     */
    public async remove(
        userId: string,
        key: MetadataFieldKey,
        values: readonly ListedValue[],
    ): Promise<void> {
        if (!canChangeValues(key)) {
            throw new BadRequestException('A title cannot be deleted');
        }

        const ref = resolveFieldRef(
            key,
            await this.fields.findCustomFields(userId),
        );
        const aliases = await this.fields.findAliases(userId);
        const removed = new Set(values);
        const names = values.filter((value) => typeof value === 'string');
        const isRemoved: IsRemoved = (held) =>
            removed.has(
                typeof held === 'string'
                    ? valueNamed(aliases, key, held)
                    : held,
            );

        const ebookIds = await this.prisma.$transaction(
            async (tx) => {
                const affected = await findAffected(tx, userId, ref, isRemoved);

                await writeRemaining(tx, ref, affected);
                await tx.fieldValueAlias.deleteMany({
                    where: { userId, fieldKey: key, value: { in: names } },
                });

                if (ref.kind === 'custom' && ref.type === 'select') {
                    await removeOptions(tx, ref.field, isRemoved);
                }

                if (key === 'language') {
                    await removeLanguages(tx, userId, names);
                }

                return affected.map((ebook) => ebook.id);
            },
            { timeout: TRANSACTION_TIMEOUT_MS },
        );

        await this.storedFiles.write(ebookIds);
    }
}

async function findAffected(
    tx: Prisma.TransactionClient,
    userId: string,
    ref: FieldRef,
    isRemoved: IsRemoved,
): Promise<AffectedEbook[]> {
    const rows = await tx.$queryRaw<HeldRow[]>`
        SELECT e."id", ${browsedValueSql(ref, fieldValueSql(ref))} AS "value"
        FROM "ebooks" e
        WHERE e."user_id" = ${userId}::uuid`;
    const affected: AffectedEbook[] = [];

    for (const { id, value } of rows) {
        if (value === null) {
            continue;
        }

        if (typeof value !== 'object') {
            if (isRemoved(value)) {
                affected.push({ id, remaining: [] });
            }

            continue;
        }

        const remaining = value.filter((item) => !isRemoved(item));

        if (remaining.length < value.length) {
            affected.push({ id, remaining });
        }
    }

    return affected;
}

/** Leaves the e-books with the remaining items only, or with no value. */
async function writeRemaining(
    tx: Prisma.TransactionClient,
    ref: FieldRef,
    affected: readonly AffectedEbook[],
): Promise<void> {
    const emptiedIds = affected
        .filter((ebook) => ebook.remaining.length === 0)
        .map((ebook) => ebook.id);

    if (ref.kind === 'default') {
        await tx.ebook.updateMany({
            where: { id: { in: emptiedIds } },
            data: { [ref.key]: ref.type === 'list' ? [] : null },
        });
    } else {
        await tx.ebookFieldValue.deleteMany({
            where: { fieldId: ref.field.id, ebookId: { in: emptiedIds } },
        });
    }

    for (const { id, remaining } of affected) {
        if (remaining.length === 0) {
            continue;
        }

        if (ref.kind === 'default') {
            await tx.ebook.update({
                where: { id },
                data: { [ref.key]: [...remaining] },
            });
        } else {
            await tx.ebookFieldValue.update({
                where: {
                    ebookId_fieldId: { ebookId: id, fieldId: ref.field.id },
                },
                data: { listValue: [...remaining] },
            });
        }
    }

    await tx.ebook.updateMany({
        where: { id: { in: affected.map((ebook) => ebook.id) } },
        data: { updatedAt: new Date() },
    });
}

/** A select field cannot be left without any option. */
async function removeOptions(
    tx: Prisma.TransactionClient,
    field: { readonly id: string; readonly options: readonly string[] },
    isRemoved: IsRemoved,
): Promise<void> {
    const options = field.options.filter((option) => !isRemoved(option));

    if (options.length === 0) {
        // Undoes the rest too.
        throw new BadRequestException(SELECT_NEEDS_OPTION_MESSAGE);
    }

    await tx.metadataField.update({
        where: { id: field.id },
        data: { options },
    });
}
