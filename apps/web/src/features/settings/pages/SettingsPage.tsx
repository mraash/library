import { Trans, useLingui } from '@lingui/react/macro';
import type { ReactElement, ReactNode } from 'react';

import { PageHeader, PageTitle } from '../../../layout/PageHeader';
import { type Locale, LOCALE_NAMES, LOCALES } from '../../../lib/locale';
import { Segmented, type SegmentedOption } from '../../../ui/Segmented';
import { useSettings } from '../settings.context';
import type { Theme } from '../theme';
import styles from './SettingsPage.module.css';

/** E-09: the theme and the interface language, both kept on this device. */
export function SettingsPage(): ReactElement {
    const { t } = useLingui();
    const { theme, locale, setTheme, setLocale } = useSettings();

    const themeOptions: readonly SegmentedOption<Theme>[] = [
        { value: 'light', label: t`Light` },
        { value: 'dark', label: t`Dark` },
        { value: 'system', label: t`System` },
    ];

    const localeOptions: readonly SegmentedOption<Locale>[] = LOCALES.map(
        (value) => ({ value, label: LOCALE_NAMES[value] }),
    );

    return (
        <>
            <PageHeader withMenu>
                <PageTitle>
                    <Trans>Settings</Trans>
                </PageTitle>
            </PageHeader>
            <main className={styles.content}>
                <Section title={t`Theme`}>
                    <Segmented
                        label={t`Theme`}
                        options={themeOptions}
                        value={theme}
                        onChange={setTheme}
                    />
                </Section>
                <Section title={t`Language`}>
                    <Segmented
                        label={t`Language`}
                        options={localeOptions}
                        value={locale}
                        onChange={(next) => {
                            void setLocale(next);
                        }}
                    />
                </Section>
                <p className={styles.note}>
                    <Trans>Both choices apply only on this device.</Trans>
                </p>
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
