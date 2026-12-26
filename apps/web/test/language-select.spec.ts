import { LANGUAGE_CODES } from '@coorpus/rest-contract';
import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FieldValueInput } from '../src/features/metadata/components/FieldValueInput';
import type { DraftValue } from '../src/features/metadata/field-values';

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

    beforeEach(() => {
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

    it("lists the user's languages by name and code", () => {
        render('ru', false);
        open();

        expect(labels()).toEqual([NO_VALUE, 'krievu (ru)', 'angļu (en)']);
    });

    it('stays open to show every other language, and takes one', () => {
        render('', true);
        open();
        expect(labels()).toHaveLength(4);

        press(items()[3] ?? null, 'Enter');
        expect(onChange).not.toHaveBeenCalled();
        expect(labels()).toHaveLength(LANGUAGE_CODES.length + 1);
        expect(labels().slice(0, 3)).toEqual([
            NO_VALUE,
            'krievu (ru)',
            'angļu (en)',
        ]);
        expect(document.activeElement).toBe(items()[3]);
        // The line stands between the user's languages and the others.
        expect(items()[2]?.nextElementSibling?.nextElementSibling).toBe(
            items()[3],
        );

        const latvian = labels().indexOf('latviešu (lv)');

        press(items()[latvian] ?? null, 'Enter');
        expect(onChange).toHaveBeenCalledExactlyOnceWith('lv');
        expect(items()).toHaveLength(0);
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
