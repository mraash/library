import { Prisma } from '@coorpus/prisma-client';
import {
    ALIAS_HAS_ALIASES_MESSAGE,
    ALIAS_IN_USE_MESSAGE,
    ALIAS_TAKEN_MESSAGE,
    canHaveAliases,
    fieldItemSchema,
    hasNamedValues,
    type ListedValue,
    type MergeFieldValuesRequest,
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
import {
    type CustomFieldRef,
    type DefaultFieldRef,
    type FieldRef,
    resolveFieldRef,
} from './field-ref';
import { StoredFileMetadataService } from './file-metadata/stored-file-metadata.service';
import { renameLanguage } from './language-options';
import { uniqueItems } from './list-items';
import { MetadataFieldService } from './metadata-field.service';
import { SingleValueService } from './single-value.service';
import { isSameName, type ValueAlias, valueNamed } from './value-aliases';

/** Hundreds of e-books to change take well under this. */
const TRANSACTION_TIMEOUT_MS = 30000;

/** A value on its way to another name. */
interface Renaming {
    readonly name: string;
    /** Whether an e-book that holds this gets the new name in its place. */
    readonly isReplaced: (held: string) => boolean;
}

/** A name in the field, and the value it stands for. */
interface TakenName {
    readonly name: string;
    readonly value: string;
}

/**
 * Changes the values of fields: mostly those of select and list fields, which
 * have aliases.
 */
@Injectable()
export class FieldValueService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly fields: MetadataFieldService,
        private readonly singleValues: SingleValueService,
        private readonly storedFiles: StoredFileMetadataService,
    ) {}

    /**
     * Replaces one value, its aliases included, if the field has such. The e-books that hold the
     * value get the new one, and so do their files. An e-book that holds an
     * alias goes on holding it; so does one with the old value, when that
     * stays as an alias of the new one. When the new name is taken, the value
     * becomes one with the value that has it, if the request allows that.
     */
    public async replace(
        userId: string,
        key: MetadataFieldKey,
        request: ReplaceFieldValueRequest,
    ): Promise<void> {
        const ref = resolveFieldRef(
            key,
            await this.fields.findCustomFields(userId),
        );

        if (request.aliases.length > 0 && !canHaveAliases(key, ref.type)) {
            throw new BadRequestException(
                `The values of the field "${ref.name}" have no aliases`,
            );
        }

        if (!hasNamedValues(ref.type)) {
            await this.singleValues.replace(userId, key, ref, request);

            return;
        }

        const value = String(request.value);
        const newValue = parseName(ref, key, request.newValue);
        const listed = await this.findListedNames(userId, key);

        assertListed(ref, listed, value);

        const aliases = uniqueItems(request.aliases);
        const current = await this.findFieldAliases(userId, key);
        const taken =
            newValue === value
                ? null
                : findTakenName(newValue, value, listed, current);

        if (taken !== null && !request.merge) {
            throw new ConflictException(VALUE_TAKEN_MESSAGE);
        }

        // The taken name stays as it is written, an alias too.
        const { name, value: target } = taken ?? {
            name: newValue,
            value: newValue,
        };
        const others = current.filter(
            (alias) => alias.value !== value && alias.value !== target,
        );

        assertAliasesFree(target, aliases, others);

        const targetAliases = uniqueItems([
            ...(taken === null
                ? []
                : current
                      .filter((alias) => alias.value === target)
                      .map((alias) => alias.alias)),
            ...aliases,
        ]);
        const isKept = aliases.some((alias) => isSameName(alias, value));
        const renaming: Renaming = {
            name,
            isReplaced: (held) =>
                // An alias that becomes the value may differ in letter case.
                (held === value && !isKept) ||
                (isSameName(held, name) &&
                    valueNamed(current, key, held) === value),
        };

        const ebookIds = await this.prisma.$transaction(
            async (tx) => {
                const changedIds =
                    name === value
                        ? []
                        : await renameValue(tx, userId, ref, renaming);

                await tx.fieldValueAlias.deleteMany({
                    where: {
                        userId,
                        fieldKey: key,
                        value: { in: [value, target] },
                    },
                });
                await tx.fieldValueAlias.createMany({
                    data: targetAliases.map((alias) => ({
                        userId,
                        fieldKey: key,
                        value: target,
                        alias,
                    })),
                });

                if (ref.kind === 'custom' && ref.type === 'select') {
                    const options = ref.field.options.map((option) =>
                        option === value || renaming.isReplaced(option)
                            ? target
                            : option,
                    );

                    await replaceOptions(
                        tx,
                        ref,
                        [...new Set(options)],
                        [
                            ...targetAliases,
                            ...others.map((alias) => alias.alias),
                        ],
                    );
                }

                if (key === 'language') {
                    await renameLanguage(tx, userId, value, target);
                }

                return changedIds;
            },
            { timeout: TRANSACTION_TIMEOUT_MS },
        );

        await this.storedFiles.write(ebookIds);
    }

    /**
     * Makes the values one with the target. The e-books that hold any of them
     * get the target instead, and so do their files; an e-book that holds an
     * alias goes on holding it, now as an alias of the target.
     */
    public async merge(
        userId: string,
        key: MetadataFieldKey,
        { values, target }: MergeFieldValuesRequest,
    ): Promise<void> {
        const ref = await this.findNamedField(userId, key);
        const listed = await this.findListedNames(userId, key);

        for (const value of [...values, target]) {
            assertListed(ref, listed, value);
        }

        const aliases = await this.findFieldAliases(userId, key);
        const merged = new Set(values);
        const renaming: Renaming = {
            name: target,
            isReplaced: (held) => merged.has(held),
        };

        const ebookIds = await this.prisma.$transaction(
            async (tx) => {
                const changedIds = await renameValue(tx, userId, ref, renaming);

                await tx.fieldValueAlias.updateMany({
                    where: { userId, fieldKey: key, value: { in: values } },
                    data: { value: target },
                });

                if (ref.kind === 'custom' && ref.type === 'select') {
                    const options = ref.field.options.map((option) =>
                        merged.has(option) ? target : option,
                    );

                    await replaceOptions(
                        tx,
                        ref,
                        [...new Set(options)],
                        aliases.map((alias) => alias.alias),
                    );
                }

                if (key === 'language') {
                    for (const value of merged) {
                        await renameLanguage(tx, userId, value, target);
                    }
                }

                return changedIds;
            },
            { timeout: TRANSACTION_TIMEOUT_MS },
        );

        await this.storedFiles.write(ebookIds);
    }

    /** The field, unless its values cannot be merged. */
    private async findNamedField(
        userId: string,
        key: MetadataFieldKey,
    ): Promise<FieldRef> {
        const ref = resolveFieldRef(
            key,
            await this.fields.findCustomFields(userId),
        );

        if (!hasNamedValues(ref.type)) {
            throw new BadRequestException(
                `The values of the field "${ref.name}" cannot be merged`,
            );
        }

        return ref;
    }

    private async findListedNames(
        userId: string,
        key: MetadataFieldKey,
    ): Promise<string[]> {
        const { items } = await this.fields.findValues(userId, key);

        return items.map((item) => String(item.value));
    }

    private async findFieldAliases(
        userId: string,
        key: MetadataFieldKey,
    ): Promise<ValueAlias[]> {
        return (await this.fields.findAliases(userId)).filter(
            (alias) => alias.fieldKey === key,
        );
    }
}

/** An alias is not listed: it is changed with its value. */
function assertListed(
    ref: FieldRef,
    listed: readonly string[],
    value: string,
): void {
    if (!listed.includes(value)) {
        throw new BadRequestException(
            `"${value}" is not a value of the field "${ref.name}"`,
        );
    }
}

function parseName(
    ref: FieldRef,
    key: MetadataFieldKey,
    name: ListedValue,
): string {
    const result = fieldItemSchema(key).safeParse(String(name));

    if (!result.success) {
        throw new BadRequestException(
            `The value does not suit the field "${ref.name}"`,
        );
    }

    return result.data;
}

/**
 * The same name where another value than the given one has it, itself or as an
 * alias; the one in the same letter case, if there are several.
 */
function findTakenName(
    name: string,
    value: string,
    listed: readonly string[],
    aliases: readonly ValueAlias[],
): TakenName | null {
    const names: readonly TakenName[] = [
        ...listed.map((other) => ({ name: other, value: other })),
        ...aliases.map((other) => ({ name: other.alias, value: other.value })),
    ].filter((other) => other.value !== value && isSameName(other.name, name));

    return names.find((other) => other.name === name) ?? names[0] ?? null;
}

/** A name stands for one value only, and an alias for no other alias. */
function assertAliasesFree(
    value: string,
    aliases: readonly string[],
    others: readonly ValueAlias[],
): void {
    for (const alias of aliases) {
        if (
            isSameName(alias, value) ||
            others.some((other) => isSameName(other.alias, alias))
        ) {
            throw new ConflictException(ALIAS_TAKEN_MESSAGE);
        }

        if (others.some((other) => isSameName(other.value, alias))) {
            throw new ConflictException(ALIAS_HAS_ALIASES_MESSAGE);
        }
    }
}

/** Renames the value on every e-book; returns the ids of those it changed. */
async function renameValue(
    tx: Prisma.TransactionClient,
    userId: string,
    ref: FieldRef,
    renaming: Renaming,
): Promise<string[]> {
    const ebookIds =
        ref.kind === 'default'
            ? await renameDefaultValue(tx, userId, ref, renaming)
            : await renameCustomValue(tx, ref, renaming);

    await tx.ebook.updateMany({
        where: { id: { in: ebookIds } },
        data: { updatedAt: new Date() },
    });

    return ebookIds;
}

async function renameDefaultValue(
    tx: Prisma.TransactionClient,
    userId: string,
    ref: DefaultFieldRef,
    renaming: Renaming,
): Promise<string[]> {
    const isList = ref.type === 'list';
    const column = Prisma.raw(`"${ref.column}"`);
    const items = isList
        ? column
        : Prisma.sql`array_remove(ARRAY[${column}], NULL)`;
    const rows = await tx.$queryRaw<
        { readonly id: string; readonly items: string[] }[]
    >`
        SELECT "id", ${items} AS "items"
        FROM "ebooks"
        WHERE "user_id" = ${userId}::uuid AND cardinality(${items}) > 0`;
    const changed = rows.filter((row) => row.items.some(renaming.isReplaced));

    for (const { id, items } of changed) {
        await tx.ebook.update({
            where: { id },
            data: {
                [ref.key]: isList
                    ? renamedItems(items, renaming)
                    : renaming.name,
            },
        });
    }

    return changed.map((row) => row.id);
}

async function renameCustomValue(
    tx: Prisma.TransactionClient,
    ref: CustomFieldRef,
    renaming: Renaming,
): Promise<string[]> {
    const fieldId = ref.field.id;
    const rows = await tx.ebookFieldValue.findMany({ where: { fieldId } });
    const changed = rows.filter((row) =>
        ref.type === 'list'
            ? row.listValue.some(renaming.isReplaced)
            : row.textValue !== null && renaming.isReplaced(row.textValue),
    );

    for (const { ebookId, listValue } of changed) {
        await tx.ebookFieldValue.update({
            where: { ebookId_fieldId: { ebookId, fieldId } },
            data:
                ref.type === 'list'
                    ? { listValue: renamedItems(listValue, renaming) }
                    : { textValue: renaming.name },
        });
    }

    return changed.map((row) => row.ebookId);
}

/** The items in the same order, with the new name where the old one was. */
function renamedItems(items: readonly string[], renaming: Renaming): string[] {
    return uniqueItems(
        items.map((item) => (renaming.isReplaced(item) ? renaming.name : item)),
    );
}

/**
 * Replaces the options of a custom select. Such a field holds its options and
 * their aliases only, so every value it has must be among them once the given
 * aliases are all there are.
 */
async function replaceOptions(
    tx: Prisma.TransactionClient,
    ref: CustomFieldRef,
    options: readonly string[],
    aliases: readonly string[],
): Promise<void> {
    await tx.metadataField.update({
        where: { id: ref.field.id },
        data: { options: [...options] },
    });

    const orphaned = await tx.ebookFieldValue.findFirst({
        where: {
            fieldId: ref.field.id,
            textValue: { notIn: [...options, ...aliases] },
        },
    });

    if (orphaned !== null) {
        // Undoes the rest too.
        throw new ConflictException(ALIAS_IN_USE_MESSAGE);
    }
}
