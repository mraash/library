import { LANGUAGE_CODES } from '@coorpus/rest-contract';
import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FieldValueInput } from '../src/features/metadata/components/FieldValueInput';
import type { DraftValue } from '../src/features/metadata/field-values';
import { COMMON_LANGUAGE_CODES } from '../src/features/metadata/language';
import { languageName, loadLanguageNames } from '../src/lib/language-names';

/** The empty option stands before the languages. */
const NO_VALUE = '—';

describe('the language select', () => {
    let container: HTMLElement;
    let root: Root;
    let onChange: ReturnType<typeof vi.fn<(value: DraftValue) => void>>;

    function render(value: string, offersAllLanguages: boolean): void {
        act(() => {
            root.render(
                createElement(
                    I18nProvider,
                    { i18n },
                    createElement(FieldValueInput, {
                        field: {
                            key: 'language',
                            type: 'select',
                            options: ['ru', 'en'],
                        },
                        id: 'book-language',
                        value,
                        offersAllLanguages,
                        onChange,
                    }),
                ),
            );
        });
    }

    function press(element: Element | null, key: string): void {
        act(() => {
            element?.dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true }),
            );
        });
    }

    function open(): void {
        press(container.querySelector('[role=combobox]'), 'Enter');
    }

    function items(): readonly HTMLElement[] {
        return [...document.querySelectorAll<HTMLElement>('[role=option]')];
    }

    function labels(): readonly (string | null)[] {
        return items().map(
            (item) => item.querySelector('span')?.textContent ?? null,
        );
    }

    function isLineBetween(
        before: HTMLElement | undefined,
        after: HTMLElement | undefined,
    ): boolean {
        const line = before?.nextElementSibling;

        return (
            line?.getAttribute('role') !== 'option' &&
            line?.nextElementSibling === after
        );
    }

    beforeEach(async () => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        // What Radix needs and jsdom lacks.
        vi.stubGlobal(
            'ResizeObserver',
            class {
                public readonly observe = vi.fn();
                public readonly unobserve = vi.fn();
                public readonly disconnect = vi.fn();
            },
        );
        Element.prototype.scrollIntoView = vi.fn();
        await loadLanguageNames('lv');
        i18n.loadAndActivate({ locale: 'lv', messages: {} });
        onChange = vi.fn<(value: DraftValue) => void>();
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => {
            root.unmount();
        });
        container.remove();
        vi.unstubAllGlobals();
    });

    it('shows the chosen language by its code only', () => {
        render('ru', false);

        expect(
            container.querySelector('[role=combobox] span')?.textContent,
        ).toBe('ru');
    });

    it('gives the control the id that its label points to', () => {
        render('ru', true);

        expect(container.querySelector('[role=combobox]')?.id).toBe(
            'book-language',
        );
    });

    it("lists the user's languages by name and code", () => {
        render('ru', false);
        open();

        expect(labels()).toEqual([NO_VALUE, 'krievu (ru)', 'angļu (en)']);
    });

    it('stays open to show the common languages, then all the others', () => {
        render('', true);
        open();
        expect(labels()).toEqual([
            NO_VALUE,
            'krievu (ru)',
            'angļu (en)',
            'More languages',
        ]);

        press(items()[3] ?? null, 'Enter');

        // The user's two are common ones, so the empty option and the button
        // make up for them.
        const buttonIndex = COMMON_LANGUAGE_CODES.length + 1;

        expect(labels()).toHaveLength(buttonIndex + 1);
        expect(labels()[3]).toBe('albāņu (sq)');
        expect(labels()).toContain('sengrieķu (grc)');
        expect(labels()).not.toContain('afāru (aa)');
        expect(labels()[buttonIndex]).toBe('All languages');
        expect(document.activeElement).toBe(items()[3]);
        expect(isLineBetween(items()[2], items()[3])).toBe(true);

        press(items()[buttonIndex] ?? null, 'Enter');

        const named = LANGUAGE_CODES.filter(
            (code) => languageName(code) !== undefined,
        );

        expect(labels()).toHaveLength(named.length + 1);
        expect(new Set(labels()).size).toBe(named.length + 1);
        expect(labels()).toContain('afāru (aa)');
        expect(document.activeElement).toBe(items()[buttonIndex]);
        expect(
            isLineBetween(items()[buttonIndex - 1], items()[buttonIndex]),
        ).toBe(true);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('takes a language of an opened group', () => {
        render('', true);
        open();
        press(items()[3] ?? null, 'Enter');
        press(items()[labels().indexOf('latviešu (lv)')] ?? null, 'Enter');

        expect(onChange).toHaveBeenCalledExactlyOnceWith('lv');
        expect(items()).toHaveLength(0);
    });

    it('has a name for every common language', () => {
        expect(
            COMMON_LANGUAGE_CODES.filter(
                (code) => languageName(code) === undefined,
            ),
        ).toEqual([]);
    });

    it('starts with the first languages again, the chosen one among them', () => {
        render('lv', true);
        open();
        press(items()[4] ?? null, 'Enter');
        press(document.activeElement, 'Escape');
        expect(items()).toHaveLength(0);

        open();
        expect(labels().slice(0, 4)).toEqual([
            NO_VALUE,
            'krievu (ru)',
            'angļu (en)',
            'latviešu (lv)',
        ]);
        expect(labels()).toHaveLength(5);
    });
});
