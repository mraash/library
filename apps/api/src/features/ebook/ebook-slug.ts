import type { Prisma } from '@coorpus/prisma-client';
import { EBOOK_SLUG_MAX_LENGTH } from '@coorpus/rest-contract';
import anyAscii from 'any-ascii';

/** The slug of a title with no letter or digit in any script. */
const FALLBACK_SLUG_WORD = 'untitled';

/** Room kept for a "-<ordinal>" suffix within the length limit. */
const MAX_SUFFIX_LENGTH = '-999999'.length;

/** Separates the advisory locks taken here from any other use of them. */
const SLUG_LOCK_NAMESPACE = 1;

const NON_WORD_CHARACTERS = /[^a-z0-9]+/;
const APOSTROPHES = /'/g;
const ORDINAL_SUFFIX = /-(\d+)$/;

/** The e-book whose slug is replaced; null for a new e-book. */
export interface SluggedEbook {
    readonly id: string;
    readonly slug: string;
}

/**
 * The words of a title's slug: the title in ASCII (any script is
 * transliterated), lowercase, split at everything but letters and digits.
 * Apostrophes go without a split, so "Don't" becomes "dont".
 */
export function slugWords(title: string): readonly string[] {
    const words = anyAscii(title)
        .toLowerCase()
        .replace(APOSTROPHES, '')
        .split(NON_WORD_CHARACTERS)
        .filter((word) => word !== '');

    return words.length === 0 ? [FALLBACK_SLUG_WORD] : words;
}

/**
 * The slug for the given ordinal: the first takes the words alone, every
 * later one a "-<ordinal>" suffix. Either way it fits the length limit and
 * is cut after a whole word, unless the first word alone is too long.
 */
export function slugCandidate(
    words: readonly string[],
    ordinal: number,
): string {
    const suffix = ordinal === 1 ? '' : `-${String(ordinal)}`;

    return `${joinWithin(words, EBOOK_SLUG_MAX_LENGTH - suffix.length)}${suffix}`;
}

/**
 * A slug for the title that no other e-book of the user has. An e-book's
 * current slug is kept while it still suits the title, so a title edit that
 * changes nothing in the slug does not move the e-book to another address.
 *
 * Takes a lock on the user's slugs that holds until the transaction ends,
 * so two transactions cannot both choose the same free slug.
 */
export async function uniqueSlug(
    tx: Prisma.TransactionClient,
    userId: string,
    title: string,
    ebook: SluggedEbook | null,
): Promise<string> {
    const words = slugWords(title);

    if (ebook !== null && suitsWords(ebook.slug, words)) {
        return ebook.slug;
    }

    await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(${SLUG_LOCK_NAMESPACE}::int, hashtext(${userId}))`;

    // Every candidate starts with the shortest one's words.
    const rows = await tx.ebook.findMany({
        where: {
            userId,
            slug: {
                startsWith: joinWithin(
                    words,
                    EBOOK_SLUG_MAX_LENGTH - MAX_SUFFIX_LENGTH,
                ),
            },
            ...(ebook === null ? {} : { id: { not: ebook.id } }),
        },
        select: { slug: true },
    });
    const taken = new Set(rows.map((row) => row.slug));

    let ordinal = 1;

    while (taken.has(slugCandidate(words, ordinal))) {
        ordinal += 1;
    }

    return slugCandidate(words, ordinal);
}

/** Whether the slug is one of the candidates for the words. */
function suitsWords(slug: string, words: readonly string[]): boolean {
    if (slug === slugCandidate(words, 1)) {
        return true;
    }

    const match = ORDINAL_SUFFIX.exec(slug);

    if (match === null) {
        return false;
    }

    const ordinal = Number(match[1]);

    return ordinal >= 2 && slug === slugCandidate(words, ordinal);
}

/**
 * The words joined by hyphens, as many as fit the length. A first word
 * longer than the length is cut inside the word.
 */
function joinWithin(words: readonly string[], maxLength: number): string {
    let joined = '';

    for (const word of words) {
        const next = joined === '' ? word : `${joined}-${word}`;

        if (next.length > maxLength) {
            break;
        }

        joined = next;
    }

    return joined === '' ? (words[0] ?? '').slice(0, maxLength) : joined;
}
