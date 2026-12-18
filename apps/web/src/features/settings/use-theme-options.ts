import { useLingui } from '@lingui/react/macro';

import type { Theme } from './theme';

export interface ThemeOption {
    readonly value: Theme;
    readonly label: string;
}

/** The themes in the order the design lists them, in the active language. */
export function useThemeOptions(): readonly ThemeOption[] {
    const { t } = useLingui();

    return [
        {
            value: 'light',
            label: t({ id: 'settings.themeOption.light', message: 'Light' }),
        },
        {
            value: 'dark',
            label: t({ id: 'settings.themeOption.dark', message: 'Dark' }),
        },
        {
            value: 'system',
            label: t({ id: 'settings.themeOption.system', message: 'System' }),
        },
    ];
}
