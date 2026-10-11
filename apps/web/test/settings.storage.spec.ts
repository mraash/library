import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    readStoredLocale,
    readStoredTheme,
    storeLocale,
    storeTheme,
} from '../src/features/settings/settings.storage';

function useBrowserLanguages(languages: readonly string[]): void {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue([...languages]);
}

function blockStorage(): void {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('Storage is blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('Storage is blocked');
    });
}

beforeEach(() => {
    localStorage.clear();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('theme storage', () => {
    it('follows the system without a stored choice', () => {
        expect(readStoredTheme()).toBe('system');
    });

    it('reads back a stored choice', () => {
        storeTheme('dark');

        expect(readStoredTheme()).toBe('dark');
    });

    it('ignores a value it does not know', () => {
        localStorage.setItem('coorpus.theme', 'sepia');

        expect(readStoredTheme()).toBe('system');
    });

    it('falls back to the system when storage is blocked', () => {
        blockStorage();

        expect(() => {
            storeTheme('light');
        }).not.toThrow();
        expect(readStoredTheme()).toBe('system');
    });
});

describe('locale storage', () => {
    it('reads back a stored choice over the browser languages', () => {
        useBrowserLanguages(['ru-RU']);
        storeLocale('la');

        expect(readStoredLocale()).toBe('la');
    });

    it('takes the first browser language the interface has', () => {
        useBrowserLanguages(['de-DE', 'lv-LV', 'ru']);

        expect(readStoredLocale()).toBe('lv');
    });

    it('falls back to English when no browser language matches', () => {
        useBrowserLanguages(['de-DE', 'fr']);

        expect(readStoredLocale()).toBe('en');
    });

    it('ignores a stored value it does not know', () => {
        useBrowserLanguages(['ru']);
        localStorage.setItem('coorpus.locale', 'xx');

        expect(readStoredLocale()).toBe('ru');
    });

    it('uses the browser languages when storage is blocked', () => {
        useBrowserLanguages(['lv']);
        blockStorage();

        expect(() => {
            storeLocale('en');
        }).not.toThrow();
        expect(readStoredLocale()).toBe('lv');
    });
});
