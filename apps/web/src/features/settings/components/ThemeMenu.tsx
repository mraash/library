import { useLingui } from '@lingui/react/macro';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import { Icon, type IconName } from '../../../ui/Icon';
import overlayStyles from '../../../ui/Overlay.module.css';
import { useSettings } from '../settings.context';
import { type Theme, themeSchema } from '../theme';
import { useThemeOptions } from '../use-theme-options';
import styles from './ThemeMenu.module.css';

const MENU_OFFSET = 6;

const THEME_ICONS: Readonly<Record<Theme, IconName>> = {
    light: 'light_mode',
    dark: 'dark_mode',
    system: 'computer',
};

/** The theme choice as one icon, where the control of Settings does not fit. */
export function ThemeMenu(): ReactElement {
    const { t } = useLingui();
    const { theme, setTheme } = useSettings();
    const options = useThemeOptions();
    const title = t({ id: 'settings.themeLabel', message: 'Theme' });
    const current = options.find(({ value }) => value === theme);

    return (
        <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger asChild>
                <Button
                    variant="ghost"
                    leadingIcon={THEME_ICONS[theme]}
                    trailingIcon="expand_more"
                    aria-label={
                        current === undefined
                            ? title
                            : `${title}: ${current.label}`
                    }
                    title={title}
                />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    align="end"
                    sideOffset={MENU_OFFSET}
                    className={classNames(overlayStyles.panel, styles.menu)}
                >
                    <DropdownMenu.RadioGroup
                        value={theme}
                        onValueChange={(value) => {
                            setTheme(themeSchema.parse(value));
                        }}
                    >
                        {options.map(({ value, label }) => (
                            <DropdownMenu.RadioItem
                                key={value}
                                value={value}
                                className={overlayStyles.option}
                            >
                                <Icon name={THEME_ICONS[value]} />
                                {label}
                                <DropdownMenu.ItemIndicator
                                    className={styles.check}
                                >
                                    <Icon name="check" />
                                </DropdownMenu.ItemIndicator>
                            </DropdownMenu.RadioItem>
                        ))}
                    </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
