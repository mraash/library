import { EBOOK_SLUG_MAX_LENGTH } from '@coorpus/rest-contract';
import { describe, expect, it } from 'vitest';

import { slugCandidate, slugWords } from '../src/features/ebook/ebook-slug';

function slugOf(title: string): string {
    return slugCandidate(slugWords(title), 1);
}

describe('e-book slugs', () => {
    it('transliterates Cyrillic into lowercase words', () => {
        expect(
            slugOf(
                'Христианская традиция. История развития вероучения. Том I. Возникновение кафолической традиции (100–600)',
            ),
        ).toBe(
            'khristianskaya-traditsiya-istoriya-razvitiya-veroucheniya-tom-i-vozniknovenie-kafolicheskoy-traditsii-100-600',
        );
    });

    it('drops diacritics and punctuation', () => {
        expect(slugOf('Ēriks un Žanis: ceļš uz mājām!')).toBe(
            'eriks-un-zanis-cels-uz-majam',
        );
    });

    it('keeps an apostrophe from splitting a word', () => {
        expect(slugOf("Don't Panic")).toBe('dont-panic');
    });

    it('falls back to a word when the title has no letter or digit', () => {
        expect(slugOf('?!…')).toBe('untitled');
    });

    it('cuts a long title after a whole word', () => {
        const slug = slugOf('word '.repeat(100));

        expect(slug.length).toBeLessThanOrEqual(EBOOK_SLUG_MAX_LENGTH);
        expect(slug).toMatch(/^word(?:-word)*$/);
    });

    it('cuts inside a first word that is too long by itself', () => {
        expect(slugOf('a'.repeat(300))).toBe('a'.repeat(EBOOK_SLUG_MAX_LENGTH));
    });

    it('keeps a numbered slug within the length limit', () => {
        const slug = slugCandidate(slugWords('word '.repeat(100)), 12);

        expect(slug.length).toBeLessThanOrEqual(EBOOK_SLUG_MAX_LENGTH);
        expect(slug).toMatch(/^word(?:-word)*-12$/);
    });
});
