import type { Prisma } from '@coorpus/prisma-client';
import {
    BULK_EDIT_OPERATIONS_BY_TYPE,
    type BulkEditChange,
    type BulkEditOperation,
    type BulkEditRequest,
    type BulkEditResponse,
    type DefaultMetadataFieldKey,
} from '@coorpus/rest-contract';
import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import {
    type CustomValue,
    fromValueColumns,
    parseCustomValue,
} from '../metadata/custom-field-values';
import {
    checkedWrite,
    writeCustomField,
} from '../metadata/custom-field-writes';
import {
    type CustomFieldRef,
    DEFAULT_FIELD_VALUE_SCHEMAS,
    type DefaultFieldRef,
    type FieldRef,
    resolveFieldRef,
} from '../metadata/field-ref';
import { addItems, removeItems, uniqueItems } from '../metadata/list-items';
import { MetadataFieldService } from '../metadata/metadata-field.service';
import { EBOOK_INCLUDE, type EbookWithValues } from './ebook-response';

/** Hundreds of e-books with a few changes each take well under this. */
const TRANSACTION_TIMEOUT_MS = 30000;

/** A change checked against its field; the value is parsed for the type. */
interface ResolvedChange {
    readonly ref: FieldRef;
    readonly operation: BulkEditOperation;
    /** Null for clear; for add and remove, the list items. */
    readonly value: unknown;
}

@Injectable()
export class EbookBulkEditService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly metadataFields: MetadataFieldService,
    ) {}

    /** Applies every change to every e-book, or none at all. */
    public async bulkEdit(
        userId: string,
        request: BulkEditRequest,
    ): Promise<BulkEditResponse> {
        const ebooks = await this.prisma.ebook.findMany({
            where: { id: { in: request.ids }, userId },
            include: EBOOK_INCLUDE,
        });

        if (ebooks.length !== new Set(request.ids).size) {
            throw new NotFoundException('One or more e-books were not found');
        }

        const customFields = await this.metadataFields.findCustomFields(userId);
        const changes = request.changes.map((change) =>
            resolveChange(change, resolveFieldRef(change.field, customFields)),
        );

        await this.prisma.$transaction(
            async (tx) => {
                for (const ebook of ebooks) {
                    await applyChanges(tx, ebook, changes);
                }
            },
            { timeout: TRANSACTION_TIMEOUT_MS },
        );

        return { updatedCount: ebooks.length };
    }
}

function resolveChange(change: BulkEditChange, ref: FieldRef): ResolvedChange {
    const { operation } = change;

    if (!BULK_EDIT_OPERATIONS_BY_TYPE[ref.type].includes(operation)) {
        throw new BadRequestException(
            `The field "${ref.name}" cannot be changed with "${operation}"`,
        );
    }

    if (operation === 'clear') {
        if (ref.kind === 'default' && ref.key === 'title') {
            throw new BadRequestException('The title cannot be cleared');
        }

        if (change.value !== undefined) {
            throw new BadRequestException('Clearing a field takes no value');
        }

        return { ref, operation, value: null };
    }

    return { ref, operation, value: parseValue(ref, change.value) };
}

/** Parses a value for a field, with the same rules a single edit has. */
function parseValue(ref: FieldRef, value: unknown): unknown {
    if (ref.kind === 'custom') {
        return parseCustomValue(ref.field, value);
    }

    const result = DEFAULT_FIELD_VALUE_SCHEMAS[ref.key].safeParse(value);

    if (!result.success) {
        throw new BadRequestException(
            `The value does not suit the field "${ref.name}"`,
        );
    }

    return result.data;
}

async function applyChanges(
    tx: Prisma.TransactionClient,
    ebook: EbookWithValues,
    changes: readonly ResolvedChange[],
): Promise<void> {
    let data: Prisma.EbookUpdateInput = { updatedAt: new Date() };

    for (const change of changes) {
        if (change.ref.kind === 'default') {
            data = { ...data, ...defaultFieldData(ebook, change.ref, change) };
        } else {
            await writeCustomField(
                tx,
                ebook.id,
                checkedWrite(
                    change.ref.field,
                    nextCustomValue(ebook, change.ref, change),
                ),
            );
        }
    }

    await tx.ebook.update({ where: { id: ebook.id }, data });
}

function defaultFieldData(
    ebook: EbookWithValues,
    ref: DefaultFieldRef,
    change: ResolvedChange,
): Prisma.EbookUpdateInput {
    const key: DefaultMetadataFieldKey = ref.key;

    switch (key) {
        case 'authors':
        case 'tags':
            return {
                [key]: nextList(ebook[key], change),
            };
        case 'title':
            return { title: change.value as string };
        case 'year':
            return { year: change.value as number | null };
        case 'seriesNumber':
            return { seriesNumber: change.value as number | null };
        case 'language':
        case 'publisher':
        case 'isbn':
        case 'series':
        case 'description':
            return { [key]: change.value as string | null };
    }
}

/** The custom field's next value; null clears it. */
function nextCustomValue(
    ebook: EbookWithValues,
    ref: CustomFieldRef,
    change: ResolvedChange,
): CustomValue | null {
    if (change.operation === 'set') {
        return change.value as CustomValue;
    }

    if (change.operation === 'clear') {
        return null;
    }

    const row = ebook.fieldValues.find(
        (value) => value.fieldId === ref.field.id,
    );
    const current =
        row === undefined
            ? []
            : (fromValueColumns(ref.field.type, row) as string[]);

    return nextList(current, change);
}

function nextList(
    current: readonly string[],
    change: ResolvedChange,
): string[] {
    const items = change.value as string[] | null;

    switch (change.operation) {
        case 'set':
            return uniqueItems(items ?? []);
        case 'clear':
            return [];
        case 'add':
            return addItems(current, items ?? []);
        case 'remove':
            return removeItems(current, items ?? []);
    }
}
