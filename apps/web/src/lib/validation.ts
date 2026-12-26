import {
    ALIAS_HAS_ALIASES_MESSAGE,
    ALIAS_IN_USE_MESSAGE,
    ALIAS_TAKEN_MESSAGE,
    ENCRYPTED_PDF_MESSAGE,
    FILENAME_CHARACTERS_MESSAGE,
    NOT_CONVERTIBLE_MESSAGE,
    SELECT_NEEDS_OPTION_MESSAGE,
    SIGNED_PDF_MESSAGE,
    STORAGE_FULL_MESSAGE,
    TYPE_WITHOUT_ALIASES_MESSAGE,
} from '@coorpus/rest-contract';
import { i18n, type MessageDescriptor } from '@lingui/core';
import { msg, plural, t } from '@lingui/core/macro';
import type { FieldValues, Resolver } from 'react-hook-form';
import { z } from 'zod';

/**
 * Zod's own messages, for the checks the forms meet, in the active language.
 * A message a schema sets itself wins over these (see localizeMessage).
 */
export function configureValidationMessages(): void {
    z.config({
        customError: (issue) => {
            switch (issue.code) {
                case 'too_small':
                    return tooSmallMessage(issue.origin, Number(issue.minimum));
                case 'too_big':
                    return tooBigMessage(issue.origin, Number(issue.maximum));
                case 'invalid_format':
                    return issue.format === 'email'
                        ? t({
                              id: 'validation.email',
                              message: 'Enter a valid email address',
                          })
                        : t({
                              id: 'validation.format',
                              message: 'Invalid format',
                          });
                case 'invalid_type':
                    return issue.input === undefined || issue.input === null
                        ? t({ id: 'validation.required', message: 'Required' })
                        : t({
                              id: 'validation.value',
                              message: 'Invalid value',
                          });
                default:
                    return t({
                        id: 'validation.value',
                        message: 'Invalid value',
                    });
            }
        },
    });
}

function tooSmallMessage(origin: string, minimum: number): string {
    if (origin === 'string') {
        return minimum <= 1
            ? t({ id: 'validation.required', message: 'Required' })
            : t({
                  id: 'validation.string.tooShort',
                  message: plural(minimum, {
                      one: 'At least # character',
                      other: 'At least # characters',
                  }),
              });
    }

    if (origin === 'array' || origin === 'set') {
        return t({
            id: 'validation.list.tooShort',
            message: plural(minimum, {
                one: 'At least # item',
                other: 'At least # items',
            }),
        });
    }

    const limit = String(minimum);

    return t({
        id: 'validation.number.tooSmall',
        message: `At least ${limit}`,
    });
}

function tooBigMessage(origin: string, maximum: number): string {
    if (origin === 'string') {
        return t({
            id: 'validation.string.tooLong',
            message: plural(maximum, {
                one: 'At most # character',
                other: 'At most # characters',
            }),
        });
    }

    if (origin === 'array' || origin === 'set') {
        return t({
            id: 'validation.list.tooLong',
            message: plural(maximum, {
                one: 'At most # item',
                other: 'At most # items',
            }),
        });
    }

    const limit = String(maximum);

    return t({ id: 'validation.number.tooBig', message: `At most ${limit}` });
}

/**
 * The messages @coorpus/rest-contract sets on its schemas or names for the
 * API to answer with. They come in English from client validation and from
 * the API alike, so both pass through localizeMessage.
 */
const CONTRACT_MESSAGES: ReadonlyMap<string, MessageDescriptor> = new Map([
    [
        'A default field already has this name',
        msg({
            id: 'validation.contract.defaultFieldName',
            message: 'A default field already has this name',
        }),
    ],
    [
        SELECT_NEEDS_OPTION_MESSAGE,
        msg({
            id: 'validation.contract.selectNeedsOption',
            message: 'A select field needs at least one option',
        }),
    ],
    [
        'Only a select field has options',
        msg({
            id: 'validation.contract.optionsOnlyForSelect',
            message: 'Only a select field has options',
        }),
    ],
    [
        'Enter an ISO 639 language code',
        msg({
            id: 'validation.contract.languageCode',
            message: 'Enter an ISO 639 language code',
        }),
    ],
    [
        'Enter a year as a whole number',
        msg({
            id: 'validation.contract.year',
            message: 'Enter a year as a whole number',
        }),
    ],
    [
        'Enter an ISBN of 10 or 13 digits',
        msg({
            id: 'validation.contract.isbn',
            message: 'Enter an ISBN of 10 or 13 digits',
        }),
    ],
    [
        'Options must be unique',
        msg({
            id: 'validation.contract.uniqueOptions',
            message: 'Options must be unique',
        }),
    ],
    [
        NOT_CONVERTIBLE_MESSAGE,
        msg({
            id: 'validation.contract.notConvertible',
            message: 'Some values cannot be converted to this type',
        }),
    ],
    [
        TYPE_WITHOUT_ALIASES_MESSAGE,
        msg({
            id: 'validation.contract.typeWithoutAliases',
            message: 'The values of this field have aliases',
        }),
    ],
    [
        ALIAS_TAKEN_MESSAGE,
        msg({
            id: 'validation.contract.aliasTaken',
            message: 'An alias can belong to only one value',
        }),
    ],
    [
        ALIAS_HAS_ALIASES_MESSAGE,
        msg({
            id: 'validation.contract.aliasHasAliases',
            message: 'A value that has aliases cannot be an alias itself',
        }),
    ],
    [
        ALIAS_IN_USE_MESSAGE,
        msg({
            id: 'validation.contract.aliasInUse',
            message: 'An alias that is in use cannot be removed',
        }),
    ],
    [
        'Each custom field may change only once',
        msg({
            id: 'validation.contract.customFieldOnce',
            message: 'Each custom field may change only once',
        }),
    ],
    [
        'Each field may change only once',
        msg({
            id: 'validation.contract.fieldOnce',
            message: 'Each field may change only once',
        }),
    ],
    [
        FILENAME_CHARACTERS_MESSAGE,
        msg({
            id: 'validation.contract.filenameCharacters',
            message: 'A file name cannot contain slashes or control characters',
        }),
    ],
    [
        STORAGE_FULL_MESSAGE,
        msg({
            id: 'validation.contract.storageFull',
            message: 'Not enough storage space left',
        }),
    ],
    [
        ENCRYPTED_PDF_MESSAGE,
        msg({
            id: 'validation.contract.encryptedPdf',
            message: 'Encrypted PDF files are not supported',
        }),
    ],
    [
        SIGNED_PDF_MESSAGE,
        msg({
            id: 'validation.contract.signedPdf',
            message: 'Digitally signed PDF files are not supported',
        }),
    ],
]);

/** A contract message in the active language; any other text as it is. */
export function localizeMessage(message: string): string {
    const descriptor = CONTRACT_MESSAGES.get(message);

    return descriptor === undefined ? message : i18n._(descriptor);
}

/** Runs a resolver and localizes the contract messages among its errors. */
export function localizedResolver<
    TFieldValues extends FieldValues,
    TContext,
    TTransformedValues,
>(
    resolver: Resolver<TFieldValues, TContext, TTransformedValues>,
): Resolver<TFieldValues, TContext, TTransformedValues> {
    return async (values, context, options) => {
        const result = await resolver(values, context, options);

        localizeErrorTree(result.errors);

        return result;
    };
}

/** Rewrites every `message` in a fresh error tree in place. */
function localizeErrorTree(node: unknown): void {
    if (typeof node !== 'object' || node === null) {
        return;
    }

    const record = node as Record<string, unknown>;

    for (const [key, value] of Object.entries(record)) {
        if (key === 'ref') {
            continue;
        }

        if (key === 'message' && typeof value === 'string') {
            record[key] = localizeMessage(value);
        } else {
            localizeErrorTree(value);
        }
    }
}
