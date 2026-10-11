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
                        ? t`Enter a valid email address`
                        : t`Invalid format`;
                case 'invalid_type':
                    return issue.input === undefined || issue.input === null
                        ? t`Required`
                        : t`Invalid value`;
                default:
                    return t`Invalid value`;
            }
        },
    });
}

function tooSmallMessage(origin: string, minimum: number): string {
    if (origin === 'string') {
        return minimum <= 1
            ? t`Required`
            : plural(minimum, {
                  one: 'At least # character',
                  other: 'At least # characters',
              });
    }

    if (origin === 'array' || origin === 'set') {
        return plural(minimum, {
            one: 'At least # item',
            other: 'At least # items',
        });
    }

    return t`At least ${minimum}`;
}

function tooBigMessage(origin: string, maximum: number): string {
    if (origin === 'string') {
        return plural(maximum, {
            one: 'At most # character',
            other: 'At most # characters',
        });
    }

    if (origin === 'array' || origin === 'set') {
        return plural(maximum, {
            one: 'At most # item',
            other: 'At most # items',
        });
    }

    return t`At most ${maximum}`;
}

/**
 * The messages @coorpus/rest-contract sets on its schemas. They come in
 * English from client validation and from the API alike, so both pass
 * through localizeMessage.
 */
const CONTRACT_MESSAGES: ReadonlyMap<string, MessageDescriptor> = new Map([
    [
        'A default field already has this name',
        msg`A default field already has this name`,
    ],
    [
        'A select field needs at least one option',
        msg`A select field needs at least one option`,
    ],
    ['Only a select field has options', msg`Only a select field has options`],
    ['Enter an ISO 639 language code', msg`Enter an ISO 639 language code`],
    ['Enter a year as a whole number', msg`Enter a year as a whole number`],
    ['Enter an ISBN of 10 or 13 digits', msg`Enter an ISBN of 10 or 13 digits`],
    ['Options must be unique', msg`Options must be unique`],
    [
        'Each custom field may change only once',
        msg`Each custom field may change only once`,
    ],
    ['Each field may change only once', msg`Each field may change only once`],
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
