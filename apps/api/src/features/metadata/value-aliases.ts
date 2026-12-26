import type { FieldValueAlias } from '@coorpus/prisma-client';
import type { MetadataFieldKey } from '@coorpus/rest-contract';

/** One alias of a value, in one of the user's fields. */
export type ValueAlias = Pick<FieldValueAlias, 'fieldKey' | 'value' | 'alias'>;

/** Names compare ignoring case, as list items do. */
export function isSameName(left: string, right: string): boolean {
    return left.toLowerCase() === right.toLowerCase();
}

/** The value a name stands for in the field: the name itself, or its value. */
export function valueNamed(
    aliases: readonly ValueAlias[],
    key: MetadataFieldKey,
    name: string,
): string {
    return (
        aliases.find(
            (candidate) =>
                candidate.fieldKey === key && isSameName(candidate.alias, name),
        )?.value ?? name
    );
}

/**
 * Every name an e-book may hold the value under, given any one of them: the
 * value and its aliases.
 */
export function namesOfValue(
    aliases: readonly ValueAlias[],
    key: MetadataFieldKey,
    name: string,
): string[] {
    const value = valueNamed(aliases, key, name);

    return [
        ...new Set([
            name,
            value,
            ...aliases
                .filter(
                    (candidate) =>
                        candidate.fieldKey === key &&
                        isSameName(candidate.value, value),
                )
                .map((candidate) => candidate.alias),
        ]),
    ];
}
