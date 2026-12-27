import type { MetadataField } from '@coorpus/rest-contract';
import { describe, expect, it } from 'vitest';

import {
    canChangeField,
    changeRequest,
    removalKind,
} from '../src/features/metadata/field-changes';

const AUTHORS: MetadataField = {
    key: 'authors',
    name: 'Authors',
    type: 'list',
    options: [],
    isCustom: false,
    isGlobal: true,
    state: 'active',
    ebookCount: 0,
};
const TITLE: MetadataField = {
    ...AUTHORS,
    key: 'title',
    name: 'Title',
    type: 'text',
};
const CUSTOM: MetadataField = {
    ...AUTHORS,
    key: 'custom:00000000-0000-4000-8000-000000000000',
    name: 'Shelf',
    isCustom: true,
};

describe('changes of fields', () => {
    it('remove a custom field for good, and only disable a default one', () => {
        expect(changeRequest(CUSTOM, 'remove')).toBeNull();
        expect(changeRequest(AUTHORS, 'remove')).toEqual({ state: 'disabled' });
        expect(removalKind([CUSTOM])).toBe('delete');
        expect(removalKind([AUTHORS])).toBe('disable');
        expect(removalKind([AUTHORS, CUSTOM])).toBe('deleteAndDisable');
    });

    it('leave the title active', () => {
        expect(canChangeField(TITLE, 'remove')).toBe(false);
        expect(canChangeField(TITLE, 'block')).toBe(false);
        expect(canChangeField(TITLE, 'makeLocal')).toBe(true);
    });

    it('only activate a field that is not active', () => {
        const blocked: MetadataField = { ...CUSTOM, state: 'blocked' };

        expect(canChangeField(CUSTOM, 'activate')).toBe(false);
        expect(canChangeField(blocked, 'activate')).toBe(true);
        expect(canChangeField(blocked, 'remove')).toBe(false);
        expect(canChangeField(blocked, 'makeGlobal')).toBe(false);
    });
});
