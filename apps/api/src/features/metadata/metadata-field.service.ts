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
    languageOptionsSchema,
    LONG_TEXT_START_LENGTH,
    type MetadataField,
    type MetadataFieldKey,
    type MetadataFieldListResponse,
    type MetadataFieldState,
    type MetadataFieldValueListResponse,
    SELECT_NEEDS_OPTION_MESSAGE,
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
import {
    type CustomField,
    fromFileText,
    toStoredFieldType,
    toWireFieldType,
} from './custom-field-values';
import { checkedWrite, type CustomFieldWrite } from './custom-field-writes';
import { convertFieldValues } from './field-conversion';
import {
    type CustomFieldMap,
    type DefaultFieldRef,
    defaultFieldRef,
    type FieldRef,
    resolveFieldRef,
} from './field-ref';
import { fieldValueSql } from './field-sql';
import {
    type FileCustomField,
    type FileMetadata,
    hasDefaultField,
    withoutDefaultFields,
} from './file-metadata/file-metadata';
import { StoredFileMetadataService } from './file-metadata/stored-file-metadata.service';
import { replaceLanguages } from './language-options';
import { type ValueAlias, valueNamed } from './value-aliases';

/** Browsing stops here; a catalog of hundreds of e-books stays well under. */
const MAX_BROWSED_VALUES = 1000;

/** Hundreds of values to convert take well under this. */
const TRANSACTION_TIMEOUT_MS = 30000;

const OPTIONS_ONLY_FOR_SELECT_MESSAGE = 'Only a select field has options';

/** The columns of the users table that list default fields by key. */
type DefaultFieldListColumn =
    | 'local_default_fields'
    | 'disabled_default_fields'
    | 'blocked_default_fields';

/**
 * The keys of the default fields the user made local, disabled and blocked, and
 * the options of the language.
 */
interface DefaultFieldSettings {
    readonly localDefaultFields: readonly string[];
    readonly disabledDefaultFields: readonly string[];
    readonly blockedDefaultFields: readonly string[];
    readonly languages: readonly string[];
}

/** What a file's metadata brings along when the file is added. */
export interface ImportedMetadata {
    /** Without the values of the fields that are not active. */
    readonly metadata: FileMetadata;
    /** Whether the file has a value in a blocked field, to be deleted from it. */
    readonly hasBlockedFields: boolean;
    /** The blocked custom fields of the file, by the name it gives them. */
    readonly blockedCustomFields: readonly string[];
}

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
        const [fields, aliases] = await Promise.all([
            this.prisma.metadataField.findMany({ where: { userId } }),
            this.findAliases(userId),
        ]);

        return new Map(
            fields.map((field) => [field.id, withAliases(field, aliases)]),
        );
    }

    /** Every alias of a value, in any of the user's fields. */
    public async findAliases(userId: string): Promise<ValueAlias[]> {
        return this.prisma.fieldValueAlias.findMany({
            where: { userId },
            orderBy: { alias: 'asc' },
        });
    }

    /** Refuses a language that is not among the user's. */
    public async assertLanguageListed(
        userId: string,
        code: string,
    ): Promise<void> {
        const { languages } = await this.findDefaultSettings(userId);

        if (!languages.includes(code)) {
            throw new BadRequestException(
                `"${code}" is not an option of the field "${defaultFieldRef('language').name}"`,
            );
        }
    }

    /** Sorts out what a file's metadata brings into the user's fields. */
    public async readForImport(
        userId: string,
        metadata: FileMetadata,
    ): Promise<ImportedMetadata> {
        const [settings, blockedFields] = await Promise.all([
            this.findDefaultSettings(userId),
            this.prisma.metadataField.findMany({
                where: { userId, isBlocked: true },
                select: { name: true },
            }),
        ]);
        const disabledKeys = toDefaultKeys(settings.disabledDefaultFields);
        const blockedKeys = toDefaultKeys(settings.blockedDefaultFields);
        const blockedNames = new Set(
            blockedFields.map((field) => field.name.toLowerCase()),
        );
        const isBlocked = (field: FileCustomField): boolean =>
            blockedNames.has(field.name.toLowerCase());
        const blockedCustomFields = metadata.custom
            .filter(isBlocked)
            .map((field) => field.name);

        return {
            metadata: {
                ...withoutDefaultFields(metadata, [
                    ...disabledKeys,
                    ...blockedKeys,
                ]),
                custom: metadata.custom.filter((field) => !isBlocked(field)),
            },
            hasBlockedFields:
                blockedCustomFields.length > 0 ||
                blockedKeys.some((key) => hasDefaultField(metadata, key)),
            blockedCustomFields,
        };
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
        const customFields = [
            ...(await this.findCustomFields(userId)).values(),
        ];

        for (const fileField of fileFields) {
            if (fileField.value === null) {
                continue;
            }

            const name = fileField.name.toLowerCase();
            const field =
                customFields.find(
                    (candidate) => candidate.name.toLowerCase() === name,
                ) ??
                withAliases(
                    // Upsert, as uploads in parallel may bring the same field.
                    await this.prisma.metadataField.upsert({
                        where: {
                            userId_name: { userId, name: fileField.name },
                        },
                        create: {
                            userId,
                            name: fileField.name,
                            type:
                                fileField.value.length > CUSTOM_TEXT_MAX_LENGTH
                                    ? StoredFieldType.LONG_TEXT
                                    : StoredFieldType.TEXT,
                        },
                        update: {},
                    }),
                    [],
                );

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
        const [defaultCounts, defaultSettings, customFields, customCounts] =
            await Promise.all([
                this.countDefaultValues(userId),
                this.findDefaultSettings(userId),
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
                        defaultSettings,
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

    /**
     * A default field is the application's own: it only turns global or local,
     * and changes its state, and the language its options. The title is what an
     * e-book is known by, so it is always active.
     */
    private async updateDefault(
        userId: string,
        key: DefaultMetadataFieldKey,
        request: UpdateMetadataFieldRequest,
    ): Promise<MetadataField> {
        if (request.name !== undefined || request.type !== undefined) {
            throw new BadRequestException(
                'The name and type of a default field cannot be changed',
            );
        }

        const languages =
            request.options === undefined
                ? null
                : parseLanguages(key, request.options);

        if (
            key === 'title' &&
            request.state !== undefined &&
            request.state !== 'active'
        ) {
            throw new BadRequestException(
                'The title cannot be disabled or blocked',
            );
        }

        const clearedIds = await this.prisma.$transaction(async (tx) => {
            if (request.isGlobal !== undefined) {
                await listDefaultField(
                    tx,
                    userId,
                    'local_default_fields',
                    key,
                    !request.isGlobal,
                );
            }

            if (languages !== null) {
                await replaceLanguages(tx, userId, languages);
            }

            if (request.state === undefined) {
                return [];
            }

            await listDefaultField(
                tx,
                userId,
                'disabled_default_fields',
                key,
                request.state === 'disabled',
            );
            await listDefaultField(
                tx,
                userId,
                'blocked_default_fields',
                key,
                request.state === 'blocked',
            );

            return request.state === 'active'
                ? []
                : clearDefaultField(tx, userId, defaultFieldRef(key));
        });

        await this.storedFiles.write(clearedIds);

        const [settings, counts] = await Promise.all([
            this.findDefaultSettings(userId),
            this.countDefaultValues(userId),
        ]);

        return toDefaultResponse(key, settings, counts[key] ?? 0);
    }

    /**
     * A new name also replaces the old one in the files that hold it, and a
     * new type may write the values in another way. Blocking the field deletes
     * its values, from those files too.
     */
    private async updateCustom(
        userId: string,
        key: MetadataFieldKey,
        request: UpdateMetadataFieldRequest,
    ): Promise<MetadataField> {
        const field = await this.findOwnedCustom(userId, key);
        const currentType = toWireFieldType(field.type);
        const type = request.type ?? currentType;

        if (request.state === 'disabled') {
            throw new BadRequestException(
                'Only a default field can be disabled',
            );
        }

        if (request.name !== undefined) {
            await this.assertNameFree(userId, request.name, field.id);
        }

        if (request.options !== undefined && type !== 'select') {
            throw new BadRequestException(OPTIONS_ONLY_FOR_SELECT_MESSAGE);
        }

        const ebookIds = await this.ebookIdsWithValue(field.id);
        const updated = await this.prisma.$transaction(
            async (tx) => {
                let options = request.options;

                if (type !== currentType) {
                    options = await convertFieldValues(
                        tx,
                        field,
                        type,
                        request.options ?? [],
                    );
                } else if (options !== undefined) {
                    if (options.length === 0) {
                        throw new BadRequestException(
                            SELECT_NEEDS_OPTION_MESSAGE,
                        );
                    }

                    await removeOtherOptions(tx, field, key, options);
                }

                if (type === 'longText') {
                    await unpinField(tx, userId, key);
                }

                return tx.metadataField.update({
                    where: { id: field.id },
                    data: {
                        type: toStoredFieldType(type),
                        ...(request.name !== undefined
                            ? { name: request.name }
                            : {}),
                        ...(options !== undefined ? { options } : {}),
                        ...(request.isGlobal !== undefined
                            ? { isGlobal: request.isGlobal }
                            : {}),
                        ...(request.state !== undefined
                            ? { isBlocked: request.state === 'blocked' }
                            : {}),
                        ...(request.state === 'blocked'
                            ? { values: { deleteMany: {} } }
                            : {}),
                    },
                });
            },
            { timeout: TRANSACTION_TIMEOUT_MS },
        );

        if (
            updated.name !== field.name ||
            updated.type !== field.type ||
            request.state === 'blocked'
        ) {
            await this.storedFiles.write(ebookIds, [field.name]);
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
     * the files of those e-books. It is no longer pinned either, and the
     * aliases of its values are gone.
     */
    public async remove(userId: string, key: MetadataFieldKey): Promise<void> {
        const field = await this.findOwnedCustom(userId, key);

        const ebookIds = await this.ebookIdsWithValue(field.id);

        await this.prisma.$transaction(async (tx) => {
            await tx.metadataField.delete({ where: { id: field.id } });
            await tx.fieldValueAlias.deleteMany({
                where: { userId, fieldKey: key },
            });
            await unpinField(tx, userId, key);
        });
        await this.storedFiles.write(ebookIds, [field.name]);
    }

    private async ebookIdsWithValue(fieldId: string): Promise<string[]> {
        const rows = await this.prisma.ebookFieldValue.findMany({
            where: { fieldId },
            select: { ebookId: true },
        });

        return rows.map((row) => row.ebookId);
    }

    /**
     * The distinct values a field holds across the user's e-books; long texts
     * that start the same count as one. An alias counts as its value.
     */
    public async findValues(
        userId: string,
        key: MetadataFieldKey,
    ): Promise<MetadataFieldValueListResponse> {
        const ref = resolveFieldRef(key, await this.findCustomFields(userId));

        if (ref.type === 'list' || ref.type === 'select') {
            return this.findNamedValues(userId, key, ref);
        }

        const rows = await this.prisma.$queryRaw<ValueRow[]>`
            SELECT x."value", count(*)::int AS "ebookCount"
            FROM (
                SELECT ${browsedValueSql(ref, fieldValueSql(ref))} AS "value"
                FROM "ebooks" e
                WHERE e."user_id" = ${userId}::uuid
            ) x
            WHERE x."value" IS NOT NULL
            GROUP BY x."value"
            ORDER BY ${browsedOrderSql(ref)}
            LIMIT ${MAX_BROWSED_VALUES}`;

        return { items: rows.map((row) => ({ ...row, aliases: [] })) };
    }

    /**
     * The values of a select or list field, each with its aliases. The options
     * of a select and the values with aliases are there even when no e-book
     * holds them, unless the field is not in use.
     */
    private async findNamedValues(
        userId: string,
        key: MetadataFieldKey,
        ref: FieldRef,
    ): Promise<MetadataFieldValueListResponse> {
        const aliases = (await this.findAliases(userId)).filter(
            (alias) => alias.fieldKey === key,
        );
        const settings = await this.findDefaultSettings(userId);
        const listed = isActive(ref, settings)
            ? [
                  ...optionsOf(ref, settings).filter(
                      (option) => valueNamed(aliases, key, option) === option,
                  ),
                  ...aliases.map((alias) => alias.value),
              ]
            : [];
        const value = fieldValueSql(ref);
        const items = ref.type === 'list' ? value : Prisma.sql`ARRAY[${value}]`;

        const rows = await this.prisma.$queryRaw<
            { readonly value: string; readonly ebookCount: number }[]
        >`
            SELECT x."value", count(DISTINCT x."ebook_id")::int AS "ebookCount"
            FROM (
                SELECT e."id" AS "ebook_id", COALESCE(a."value", item) AS "value"
                FROM "ebooks" e
                CROSS JOIN LATERAL unnest(${items}) AS item
                LEFT JOIN "field_value_aliases" a
                    ON a."user_id" = e."user_id"
                    AND a."field_key" = ${key}
                    AND lower(a."alias") = lower(item)
                WHERE e."user_id" = ${userId}::uuid AND item IS NOT NULL
                UNION ALL
                SELECT NULL::uuid, name
                FROM unnest(${listed}::text[]) AS name
            ) x
            GROUP BY x."value"
            ORDER BY ${browsedOrderSql(ref)}
            LIMIT ${MAX_BROWSED_VALUES}`;

        return {
            items: rows.map((row) => ({
                ...row,
                aliases: aliases
                    .filter((alias) => alias.value === row.value)
                    .map((alias) => alias.alias),
            })),
        };
    }

    private async findDefaultSettings(
        userId: string,
    ): Promise<DefaultFieldSettings> {
        return this.prisma.user.findUniqueOrThrow({
            where: { id: userId },
            select: {
                localDefaultFields: true,
                disabledDefaultFields: true,
                blockedDefaultFields: true,
                languages: true,
            },
        });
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
}

/** The field with the aliases of its own values. */
function withAliases(
    field: StoredMetadataField,
    aliases: readonly ValueAlias[],
): CustomField {
    const key = customFieldKey(field.id);

    return {
        ...field,
        aliases: aliases
            .filter((alias) => alias.fieldKey === key)
            .map((alias) => alias.alias),
    };
}

/**
 * Clears the way for the options to replace those of the select field. An
 * option still chosen on some e-book, by itself or by an alias, cannot be
 * removed; the aliases of a removed one go with it.
 */
async function removeOtherOptions(
    tx: Prisma.TransactionClient,
    field: StoredMetadataField,
    key: MetadataFieldKey,
    options: readonly string[],
): Promise<void> {
    const ofField = { userId: field.userId, fieldKey: key };

    await tx.fieldValueAlias.deleteMany({
        where: { ...ofField, value: { notIn: [...options] } },
    });

    const aliases = await tx.fieldValueAlias.findMany({ where: ofField });
    const orphaned = await tx.ebookFieldValue.findFirst({
        where: {
            fieldId: field.id,
            textValue: {
                notIn: [...options, ...aliases.map((alias) => alias.alias)],
            },
        },
    });

    if (orphaned !== null) {
        // Undoes the deletion too.
        throw new ConflictException(
            `The option "${orphaned.textValue ?? ''}" is still in use`,
        );
    }
}

async function unpinField(
    tx: Prisma.TransactionClient,
    userId: string,
    key: MetadataFieldKey,
): Promise<void> {
    await tx.$executeRaw`
        UPDATE "users"
        SET "pinned_fields" = array_remove("pinned_fields", ${key})
        WHERE "id" = ${userId}::uuid`;
}

function toDefaultKeys(keys: readonly string[]): DefaultMetadataFieldKey[] {
    return keys.map((key) => defaultMetadataFieldKeySchema.parse(key));
}

/**
 * Puts the field in the user's list or takes it out. The list is changed in
 * place, so that parallel changes do not undo each other.
 */
async function listDefaultField(
    tx: Prisma.TransactionClient,
    userId: string,
    column: DefaultFieldListColumn,
    key: DefaultMetadataFieldKey,
    listed: boolean,
): Promise<void> {
    const list = Prisma.raw(`"${column}"`);
    const others = Prisma.sql`array_remove(${list}, ${key})`;
    const changed = listed
        ? Prisma.sql`array_append(${others}, ${key})`
        : others;

    await tx.$executeRaw`
        UPDATE "users"
        SET ${list} = ${changed}
        WHERE "id" = ${userId}::uuid`;
}

/** Deletes the field's values; returns the ids of the e-books that had one. */
async function clearDefaultField(
    tx: Prisma.TransactionClient,
    userId: string,
    ref: DefaultFieldRef,
): Promise<string[]> {
    const value = fieldValueSql(ref);
    const hasValue =
        ref.type === 'list'
            ? Prisma.sql`cardinality(${value}) > 0`
            : Prisma.sql`${value} IS NOT NULL`;
    const rows = await tx.$queryRaw<{ readonly id: string }[]>`
        SELECT e."id"
        FROM "ebooks" e
        WHERE e."user_id" = ${userId}::uuid AND ${hasValue}`;
    const ids = rows.map((row) => row.id);

    await tx.ebook.updateMany({
        where: { id: { in: ids } },
        data: {
            [ref.key]: ref.type === 'list' ? [] : null,
            updatedAt: new Date(),
        },
    });

    return ids;
}

/**
 * A date browses as YYYY-MM-DD, the way the API carries dates; a long text by
 * its start, with one character more to tell that the text goes on.
 */
function browsedValueSql(ref: FieldRef, value: Prisma.Sql): Prisma.Sql {
    switch (ref.type) {
        case 'date':
            return Prisma.sql`to_char(${value}, 'YYYY-MM-DD')`;
        case 'longText':
            return Prisma.sql`left(${value}, ${LONG_TEXT_START_LENGTH + 1}::int)`;
        default:
            return value;
    }
}

function browsedOrderSql(ref: FieldRef): Prisma.Sql {
    return ref.type === 'text' ||
        ref.type === 'longText' ||
        ref.type === 'select' ||
        ref.type === 'list'
        ? Prisma.sql`${naturalSortSql(Prisma.sql`x."value"`)}, x."value"`
        : Prisma.sql`x."value"`;
}

function isActive(ref: FieldRef, settings: DefaultFieldSettings): boolean {
    return ref.kind === 'custom'
        ? !ref.field.isBlocked
        : defaultFieldState(ref.key, settings) === 'active';
}

/** The allowed values of a select field; none for any other type. */
function optionsOf(
    ref: FieldRef,
    settings: DefaultFieldSettings,
): readonly string[] {
    if (ref.kind === 'custom') {
        return ref.field.options;
    }

    return ref.key === 'language' ? settings.languages : [];
}

/** The options given to a default field: only the language has such. */
function parseLanguages(
    key: DefaultMetadataFieldKey,
    options: readonly string[],
): string[] {
    if (key !== 'language') {
        throw new BadRequestException(OPTIONS_ONLY_FOR_SELECT_MESSAGE);
    }

    const result = languageOptionsSchema.safeParse(options);

    if (!result.success) {
        throw new BadRequestException(result.error.issues[0]?.message);
    }

    return result.data;
}

function defaultFieldState(
    key: DefaultMetadataFieldKey,
    settings: DefaultFieldSettings,
): MetadataFieldState {
    if (settings.blockedDefaultFields.includes(key)) {
        return 'blocked';
    }

    return settings.disabledDefaultFields.includes(key) ? 'disabled' : 'active';
}

function toDefaultResponse(
    key: DefaultMetadataFieldKey,
    settings: DefaultFieldSettings,
    ebookCount: number,
): MetadataField {
    const ref = defaultFieldRef(key);

    return {
        key,
        name: ref.name,
        type: ref.type,
        options: [...optionsOf(ref, settings)],
        isCustom: false,
        isGlobal: !settings.localDefaultFields.includes(key),
        state: defaultFieldState(key, settings),
        ebookCount,
    };
}

function toCustomResponse(
    field: StoredMetadataField,
    ebookCount: number,
): MetadataField {
    return {
        key: customFieldKey(field.id),
        name: field.name,
        type: toWireFieldType(field.type),
        options: field.options,
        isCustom: true,
        isGlobal: field.isGlobal,
        state: field.isBlocked ? 'blocked' : 'active',
        ebookCount,
    };
}
