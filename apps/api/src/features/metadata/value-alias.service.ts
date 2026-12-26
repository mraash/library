import {
    ALIAS_HAS_ALIASES_MESSAGE,
    ALIAS_IN_USE_MESSAGE,
    ALIAS_TAKEN_MESSAGE,
    canHaveAliases,
    type MetadataFieldKey,
    type ReplaceValueAliasesRequest,
} from '@coorpus/rest-contract';
import {
    BadRequestException,
    ConflictException,
    Injectable,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { type FieldRef, resolveFieldRef } from './field-ref';
import { uniqueItems } from './list-items';
import { MetadataFieldService } from './metadata-field.service';
import { isSameName, type ValueAlias } from './value-aliases';

/** The aliases of the values of select and list fields. */
@Injectable()
export class ValueAliasService {
    public constructor(
        private readonly prisma: PrismaService,
        private readonly fields: MetadataFieldService,
    ) {}

    /**
     * Replaces the aliases of one value. The e-books stay as they are: one
     * that holds an alias goes on holding it.
     */
    public async replace(
        userId: string,
        key: MetadataFieldKey,
        request: ReplaceValueAliasesRequest,
    ): Promise<void> {
        const ref = resolveFieldRef(
            key,
            await this.fields.findCustomFields(userId),
        );

        if (!canHaveAliases(key, ref.type)) {
            throw new BadRequestException(
                `The values of the field "${ref.name}" cannot have aliases`,
            );
        }

        const { value } = request;
        const listed = await this.fields.findValues(userId, key);

        // An alias is not listed, so it gets no aliases either.
        if (!listed.items.some((item) => item.value === value)) {
            throw new BadRequestException(
                `"${value}" is not a value of the field "${ref.name}"`,
            );
        }

        const aliases = uniqueItems(request.aliases);
        const others = (await this.fields.findAliases(userId)).filter(
            (alias) => alias.fieldKey === key && alias.value !== value,
        );

        assertAliasesFree(value, aliases, others);
        await this.assertRemovable(ref, [
            ...aliases,
            ...others.map((alias) => alias.alias),
        ]);

        await this.prisma.$transaction([
            this.prisma.fieldValueAlias.deleteMany({
                where: { userId, fieldKey: key, value },
            }),
            this.prisma.fieldValueAlias.createMany({
                data: aliases.map((alias) => ({
                    userId,
                    fieldKey: key,
                    value,
                    alias,
                })),
            }),
        ]);
    }

    /**
     * A custom select holds its options and their aliases only, so every value
     * it has must be among them once the given aliases are all there are.
     */
    private async assertRemovable(
        ref: FieldRef,
        aliases: readonly string[],
    ): Promise<void> {
        if (ref.kind !== 'custom' || ref.type !== 'select') {
            return;
        }

        const orphaned = await this.prisma.ebookFieldValue.findFirst({
            where: {
                fieldId: ref.field.id,
                textValue: { notIn: [...ref.field.options, ...aliases] },
            },
        });

        if (orphaned !== null) {
            throw new ConflictException(ALIAS_IN_USE_MESSAGE);
        }
    }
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
