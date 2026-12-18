import { Trans, useLingui } from '@lingui/react/macro';
import type { ReactElement, ReactNode } from 'react';

import { PageHeader, PageTitle } from '../../../layout/PageHeader';
import {
    LOCALE_NAMES,
    LOCALES,
    localeSchema,
    SOURCE_LOCALE,
} from '../../../lib/locale';
import { Segmented, type SegmentedOption } from '../../../ui/Segmented';
import { Select } from '../../../ui/Select';
import { StorageUsage } from '../components/StorageUsage';
import { useSettings } from '../settings.context';
import type { Theme } from '../theme';
import styles from './SettingsPage.module.css';

/**
 * The languages alphabetically by their own names: Latin script first, then
 * Cyrillic. The order is the same whichever language is active.
 */
const SORTED_LOCALES = [...LOCALES].sort((left, right) =>
    LOCALE_NAMES[left].localeCompare(LOCALE_NAMES[right], SOURCE_LOCALE),
);

/**
 * E-09: the theme and the interface language, both kept on this device, and
 * the storage the user's files take up.
 */
export function SettingsPage(): ReactElement {
    const { t } = useLingui();
    const { theme, locale, setTheme, setLocale } = useSettings();

    const themeOptions: readonly SegmentedOption<Theme>[] = [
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

    return (
        <>
            <PageHeader withMenu>
                <PageTitle>
                    <Trans id="nav.settings">Settings</Trans>
                </PageTitle>
            </PageHeader>
            <main className={styles.content}>
                <Section
                    title={t({ id: 'settings.themeLabel', message: 'Theme' })}
                >
                    <Segmented
                        label={t({
                            id: 'settings.themeLabel',
                            message: 'Theme',
                        })}
                        options={themeOptions}
                        value={theme}
                        onChange={setTheme}
                    />
                </Section>
                <Section
                    title={t({ id: 'common.language', message: 'Language' })}
                >
                    <Select
                        aria-label={t({
                            id: 'common.language',
                            message: 'Language',
                        })}
                        className={styles.languageSelect}
                        value={locale}
                        onChange={(event) => {
                            const next = localeSchema.parse(event.target.value);

                            void setLocale(next);
                        }}
                    >
                        {SORTED_LOCALES.map((value) => (
                            <option key={value} value={value} lang={value}>
                                {LOCALE_NAMES[value]}
                            </option>
                        ))}
                    </Select>
                </Section>
                <p className={styles.note}>
                    <Trans id="settings.deviceNote">
                        Both choices apply only on this device.
                    </Trans>
                </p>
                <Section
                    title={t({
                        id: 'settings.storage.title',
                        message: 'Storage',
                    })}
                >
                    <StorageUsage />
                </Section>
            </main>
        </>
    );
}

function Section({
    title,
    children,
}: {
    readonly title: string;
    readonly children: ReactNode;
}): ReactElement {
    return (
        <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{title}</h2>
            {children}
        </section>
    );
}
