import { afterEach, describe, expect, it } from 'vitest';

import { applyTheme } from '../src/features/settings/theme';

afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
});

describe('applyTheme', () => {
    it('marks the root with a chosen theme', () => {
        applyTheme('dark');

        expect(document.documentElement.getAttribute('data-theme')).toBe(
            'dark',
        );
    });

    it('leaves the root unmarked to follow the system', () => {
        applyTheme('light');
        applyTheme('system');

        expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    });
});
