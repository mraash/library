import {
    type MetadataField as StoredMetadataField,
    MetadataFieldType as StoredFieldType,
    Prisma,
} from '@coorpus/prisma-client';
import {
    type CreateMetadataFieldRequest,
    CUSTOM_TEXT_MAX_LENGTH,
    customFieldIdOf,
    customFieldKey,
    DEFAULT_METADATA_FIELDS,
    type DefaultMetadataFieldKey,
    defaultMetadataFieldKeySchema,
    type MetadataField,
    type MetadataFieldKey,
    type MetadataFieldListResponse,
    type MetadataFieldValueListResponse,
    type UpdateMetadataFieldRequest,
} from '@coorpus/rest-contract';
import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { naturalSortSql } from '../../prisma/natural-sort';
import { PrismaService } from '../../prisma/prisma.service';
import { fromFileText, toStoredFieldType } from './custom-field-values';
import { checkedWrite, type CustomFieldWrite } from './custom-field-writes';
import {
    type CustomFieldMap,
    customFieldRef,
    defaultFieldRef,
    type FieldRef,
    resolveFieldRef,
} from './field-ref';
import { fieldValueSql } from './field-sql';
import type { FileCustomField } from './file-metadata/file-metadata';
import { StoredFileMetadataService } from './file-metadata/stored-file-metadata.service';

/** Browsing stops here; a catalog of hundreds of e-books stays well under. */
const MAX_BROWSED_VALUES = 1000;

interface ValueRow {
    readonly value: string | number | boolean;
    readonly ebookCount: number;
}

@Injectable()
export class MetadataFieldService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly storedFiles: StoredFileMetadataService,
    ) {}

    /** The user's custom fields, by id, to resolve field keys against. */
    public async findCustomFields(userId: string): Promise<CustomFieldMap> {
        const fields = await this.prisma.metadataField.findMany({
            where: { userId },
        });

        return new Map(fields.map((field) => [field.id, field]));
    }

    /**
     * The writes that store a file's custom fields: each goes to the user's
     * field of the same name (ignoring case), created as text if there is
     * none. A value that does not suit an existing field is left out.
     */
    public async fieldsForImport(
        userId: string,
        fileFields: readonly FileCustomField[],
    ): Promise<CustomFieldWrite[]> {
        const writes: CustomFieldWrite[] = [];

        for (const fileField of fileFields) {
            if (fileField.value === null) {
                continue;
            }

            const field =
                (await this.prisma.metadataField.findFirst({
                    where: {
                        userId,
                        name: {
                            equals: fileField.name,
                            mode: Prisma.QueryMode.insensitive,
                        },
                    },
                })) ??
                // Upsert, as uploads in parallel may bring the same field.
                (await this.prisma.metadataField.upsert({
                    where: { userId_name: { userId, name: fileField.name } },
                    create: {
                        userId,
                        name: fileField.name,
                        type:
                            fileField.value.length > CUSTOM_TEXT_MAX_LENGTH
                                ? StoredFieldType.LONG_TEXT
                                : StoredFieldType.TEXT,
                    },
                    update: {},
                }));

            try {
                const write = checkedWrite(
                    field,
                    fromFileText(field.type, fileField.value),
                );

                if (write.value !== null) {
                    writes.push(write);
                }
            } catch (error) {
                if (!(error instanceof BadRequestException)) {
                    throw error;
                }
            }
        }

        return writes;
    }

    public async findAll(userId: string): Promise<MetadataFieldListResponse> {
        const [defaultCounts, localDefaultKeys, customFields, customCounts] =
            await Promise.all([
                this.countDefaultValues(userId),
                this.findLocalDefaultKeys(userId),
                this.prisma.metadataField.findMany({
                    where: { userId },
                    orderBy: { name: 'asc' },
                }),
                this.prisma.ebookFieldValue.groupBy({
                    by: ['fieldId'],
                    where: { field: { userId } },
                    _count: { _all: true },
                }),
            ]);

        const countByFieldId = new Map(
            customCounts.map((row) => [row.fieldId, row._count._all]),
        );

        return {
            items: [
                ...DEFAULT_METADATA_FIELDS.map((field) =>
                    toDefaultResponse(
                        field.key,
                        !localDefaultKeys.includes(field.key),
                        defaultCounts[field.key] ?? 0,
                    ),
                ),
                ...customFields.map((field) =>
                    toCustomResponse(field, countByFieldId.get(field.id) ?? 0),
                ),
            ],
        };
    }

    public async create(
        userId: string,
        request: CreateMetadataFieldRequest,
    ): Promise<MetadataField> {
        await this.assertNameFree(userId, request.name, null);

        const created = await this.prisma.metadataField.create({
            data: {
                userId,
                name: request.name,
                type: toStoredFieldType(request.type),
                options: request.options,
            },
        });

        return toCustomResponse(created, 0);
    }

    public async update(
        userId: string,
        key: MetadataFieldKey,
        request: UpdateMetadataFieldRequest,
    ): Promise<MetadataField> {
        return customFieldIdOf(key) === null
            ? this.updateDefault(
                  userId,
                  defaultMetadataFieldKeySchema.parse(key),
                  request,
              )
            : this.updateCustom(userId, key, request);
    }

    /** A default field is the application's own: it only turns global or local. */
    private async updateDefault(
        userId: string,
        key: DefaultMetadataFieldKey,
        request: UpdateMetadataFieldRequest,
    ): Promise<MetadataField> {
        if (request.name !== undefined || request.options !== undefined) {
            throw new BadRequestException(
                'A default field can only be made global or local',
            );
        }

        if (request.isGlobal !== undefined) {
            // Changed in place, so that parallel changes do not undo each other.
            const others = Prisma.sql`array_remove("local_default_fields", ${key})`;
            const changed = request.isGlobal
                ? others
                : Prisma.sql`array_append(${others}, ${key})`;

            await this.prisma.$executeRaw`
                UPDATE "users"
                SET "local_default_fields" = ${changed}
                WHERE "id" = ${userId}::uuid`;
        }

        const [localKeys, counts] = await Promise.all([
            this.findLocalDefaultKeys(userId),
            this.countDefaultValues(userId),
        ]);

        return toDefaultResponse(
            key,
            !localKeys.includes(key),
            counts[key] ?? 0,
        );
    }

    /** A new name also replaces the old one in the files that hold it. */
    private async updateCustom(
        userId: string,
        key: MetadataFieldKey,
        request: UpdateMetadataFieldRequest,
    ): Promise<MetadataField> {
        const field = await this.findOwnedCustom(userId, key);

        if (request.name !== undefined) {
            await this.assertNameFree(userId, request.name, field.id);
        }

        if (request.options !== undefined) {
            await this.assertOptionsCoverValues(field, request.options);
        }

        const updated = await this.prisma.metadataField.update({
            where: { id: field.id },
            data: {
                ...(request.name !== undefined ? { name: request.name } : {}),
                ...(request.options !== undefined
                    ? { options: request.options }
                    : {}),
                ...(request.isGlobal !== undefined
                    ? { isGlobal: request.isGlobal }
                    : {}),
            },
        });

        if (updated.name !== field.name) {
            await this.storedFiles.write(
                await this.ebookIdsWithValue(field.id),
                field.name,
            );
        }

        return toCustomResponse(
            updated,
            await this.prisma.ebookFieldValue.count({
                where: { fieldId: field.id },
            }),
        );
    }

    /**
     * Deleting a field deletes its values on every e-book with it, and from
     * the files of those e-books. It is no longer pinned either.
     */
    public async remove(userId: string, key: MetadataFieldKey): Promise<void> {
        const field = await this.findOwnedCustom(userId, key);

        const ebookIds = await this.ebookIdsWithValue(field.id);

        await this.prisma.$transaction([
            this.prisma.metadataField.delete({ where: { id: field.id } }),
            this.prisma.$executeRaw`
                UPDATE "users"
                SET "pinned_fields" = array_remove("pinned_fields", ${key})
                WHERE "id" = ${userId}::uuid`,
        ]);
        await this.storedFiles.write(ebookIds, field.name);
    }

    private async ebookIdsWithValue(fieldId: string): Promise<string[]> {
        const rows = await this.prisma.ebookFieldValue.findMany({
            where: { fieldId },
            select: { ebookId: true },
        });

        return rows.map((row) => row.ebookId);
    }

    /** The distinct values a field holds across the user's e-books. */
    public async findValues(
        userId: string,
        key: MetadataFieldKey,
    ): Promise<MetadataFieldValueListResponse> {
        const ref = resolveFieldRef(key, await this.findCustomFields(userId));

        if (ref.type === 'longText') {
            throw new BadRequestException(
                'A long text field has no distinct values to browse',
            );
        }

        const value = fieldValueSql(ref);

        const rows =
            ref.type === 'list'
                ? await this.prisma.$queryRaw<ValueRow[]>`
                    SELECT item AS "value", count(*)::int AS "ebookCount"
                    FROM "ebooks" e CROSS JOIN LATERAL unnest(${value}) AS item
                    WHERE e."user_id" = ${userId}::uuid
                    GROUP BY item
                    ORDER BY ${naturalSortSql(Prisma.sql`item`)}, item
                    LIMIT ${MAX_BROWSED_VALUES}`
                : await this.prisma.$queryRaw<ValueRow[]>`
                    SELECT x."value", count(*)::int AS "ebookCount"
                    FROM (
                        SELECT ${browsedValueSql(ref, value)} AS "value"
                        FROM "ebooks" e
                        WHERE e."user_id" = ${userId}::uuid
                    ) x
                    WHERE x."value" IS NOT NULL
                    GROUP BY x."value"
                    ORDER BY ${browsedOrderSql(ref)}
                    LIMIT ${MAX_BROWSED_VALUES}`;

        return { items: rows };
    }

    /** The keys of the default fields the user made local. */
    private async findLocalDefaultKeys(
        userId: string,
    ): Promise<readonly string[]> {
        const user = await this.prisma.user.findUniqueOrThrow({
            where: { id: userId },
            select: { localDefaultFields: true },
        });

        return user.localDefaultFields;
    }

    private async countDefaultValues(
        userId: string,
    ): Promise<Partial<Record<string, number>>> {
        const counts = DEFAULT_METADATA_FIELDS.map((field) => {
            const ref = defaultFieldRef(field.key);
            const value = fieldValueSql(ref);
            const alias = Prisma.raw(`"${field.key}"`);

            return ref.type === 'list'
                ? Prisma.sql`count(*) FILTER (WHERE cardinality(${value}) > 0)::int AS ${alias}`
                : Prisma.sql`count(${value})::int AS ${alias}`;
        });

        const rows = await this.prisma.$queryRaw<Record<string, number>[]>`
            SELECT ${Prisma.join(counts)}
            FROM "ebooks" e
            WHERE e."user_id" = ${userId}::uuid`;

        return rows[0] ?? {};
    }

    private async findOwnedCustom(
        userId: string,
        key: MetadataFieldKey,
    ): Promise<StoredMetadataField> {
        const id = customFieldIdOf(key);

        if (id === null) {
            throw new BadRequestException('A default field cannot be deleted');
        }

        const field = await this.prisma.metadataField.findFirst({
            where: { id, userId },
        });

        if (field === null) {
            throw new NotFoundException('Metadata field not found');
        }

        return field;
    }

    /** Names are unique per user ignoring case. */
    private async assertNameFree(
        userId: string,
        name: string,
        exceptId: string | null,
    ): Promise<void> {
        const existing = await this.prisma.metadataField.findFirst({
            where: {
                userId,
                name: { equals: name, mode: Prisma.QueryMode.insensitive },
                ...(exceptId !== null ? { id: { not: exceptId } } : {}),
            },
        });

        if (existing !== null) {
            throw new ConflictException(
                'A field with this name already exists',
            );
        }
    }

    /** An option still chosen on some e-book cannot be removed. */
    private async assertOptionsCoverValues(
        field: StoredMetadataField,
        options: readonly string[],
    ): Promise<void> {
        if (field.type !== StoredFieldType.SELECT) {
            throw new BadRequestException('Only a select field has options');
        }

        const orphaned = await this.prisma.ebookFieldValue.findFirst({
            where: { fieldId: field.id, textValue: { notIn: [...options] } },
        });

        if (orphaned !== null) {
            throw new ConflictException(
                `The option "${orphaned.textValue ?? ''}" is still in use`,
            );
        }
    }
}

/** A date browses as YYYY-MM-DD, the way the API carries dates. */
function browsedValueSql(ref: FieldRef, value: Prisma.Sql): Prisma.Sql {
    return ref.type === 'date'
        ? Prisma.sql`to_char(${value}, 'YYYY-MM-DD')`
        : value;
}

function browsedOrderSql(ref: FieldRef): Prisma.Sql {
    return ref.type === 'text' || ref.type === 'select'
        ? Prisma.sql`${naturalSortSql(Prisma.sql`x."value"`)}, x."value"`
        : Prisma.sql`x."value"`;
}

function toDefaultResponse(
    key: DefaultMetadataFieldKey,
    isGlobal: boolean,
    ebookCount: number,
): MetadataField {
    const ref = defaultFieldRef(key);

    return {
        key,
        name: ref.name,
        type: ref.type,
        options: [],
        isCustom: false,
        isGlobal,
        ebookCount,
    };
}

function toCustomResponse(
    field: StoredMetadataField,
    ebookCount: number,
): MetadataField {
    const ref = customFieldRef(field);

    return {
        key: customFieldKey(field.id),
        name: ref.name,
        type: ref.type,
        options: field.options,
        isCustom: true,
        isGlobal: field.isGlobal,
        ebookCount,
    };
}
