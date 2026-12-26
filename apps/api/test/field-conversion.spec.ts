import { MetadataFieldType } from '@coorpus/prisma-client';
import { describe, expect, it } from 'vitest';

import type { CustomValue } from '../src/features/metadata/custom-field-values';
import { convertValue } from '../src/features/metadata/field-conversion';

const { TEXT, LONG_TEXT, NUMBER, DATE, BOOLEAN, SELECT, LIST } =
    MetadataFieldType;

type Case = readonly [
    MetadataFieldType,
    CustomValue,
    MetadataFieldType,
    CustomValue,
];

describe('convertValue', () => {
    it.each<Case>([
        [TEXT, ' 320 ', NUMBER, 320],
        [TEXT, '-1.5', NUMBER, -1.5],
        [TEXT, '2026-02-28', DATE, '2026-02-28'],
        [TEXT, 'Yes', BOOLEAN, true],
        [TEXT, 'Year 1', SELECT, 'Year 1'],
        [TEXT, 'a, b, A', LIST, ['a', 'b']],
        [NUMBER, 1e21, TEXT, '1e+21'],
        [NUMBER, 0, BOOLEAN, false],
        [BOOLEAN, true, TEXT, 'true'],
        [DATE, '2026-02-28', LONG_TEXT, '2026-02-28'],
        [SELECT, 'Farrar, Straus', LIST, ['Farrar, Straus']],
        [LIST, ['a', 'b'], TEXT, 'a, b'],
        [LIST, ['7'], NUMBER, 7],
        [LIST, ['a'], SELECT, 'a'],
    ])('turns %s %j into %s', (from, value, to, expected) => {
        expect(convertValue(from, to, value)).toEqual(expected);
    });

    it.each<readonly [MetadataFieldType, CustomValue, MetadataFieldType]>([
        [TEXT, 'abc', NUMBER],
        [TEXT, '0x10', NUMBER],
        [TEXT, '1,5', NUMBER],
        [TEXT, '2026-02-30', DATE],
        [TEXT, '2026-02-28 about', DATE],
        [TEXT, 'maybe', BOOLEAN],
        [TEXT, ',', LIST],
        [TEXT, 'x'.repeat(201), SELECT],
        [LONG_TEXT, 'x'.repeat(1001), TEXT],
        [LONG_TEXT, 'First.\n\nSecond.', TEXT],
        [LONG_TEXT, 'First.\n\nSecond.', LIST],
        [BOOLEAN, true, NUMBER],
        [NUMBER, 2, BOOLEAN],
        [NUMBER, 2026, DATE],
        [LIST, ['a', 'b'], SELECT],
        [LIST, ['1', '2'], NUMBER],
    ])('cannot turn %s %j into %s', (from, value, to) => {
        expect(convertValue(from, to, value)).toBeNull();
    });
});
