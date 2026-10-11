import { z } from 'zod';

export const THEMES = ['light', 'dark', 'system'] as const;

export const themeSchema = z.enum(THEMES);

export type Theme = z.infer<typeof themeSchema>;

/**
 * The theme is a `data-theme` attribute on the root element; tokens.css
 * switches the palette by it. Following the system means having none.
 */
export function applyTheme(theme: Theme): void {
    const root = document.documentElement;

    if (theme === 'system') {
        root.removeAttribute('data-theme');
    } else {
        root.setAttribute('data-theme', theme);
    }
}
