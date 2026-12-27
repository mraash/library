import { Trans, useLingui } from '@lingui/react/macro';
import type { ReactElement, ReactNode } from 'react';

import { PageHeader, PageTitle } from '../../../layout/PageHeader';
import { Segmented } from '../../../ui/Segmented';
import { LanguageSelect } from '../components/LanguageSelect';
import { SidebarFields } from '../components/SidebarFields';
import { StorageUsage } from '../components/StorageUsage';
import { useSettings } from '../settings.context';
import { useThemeOptions } from '../use-theme-options';
import styles from './SettingsPage.module.css';

/**
 * E-04: the theme and the interface language, both kept on this device, the
 * fields pinned in the sidebar, and the storage the user's files take up.
 */
export function SettingsPage(): ReactElement {
    const { t } = useLingui();
    const { theme, setTheme } = useSettings();
    const themeOptions = useThemeOptions();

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
                    <LanguageSelect className={styles.languageSelect} />
                </Section>
                <Section
                    title={t({
                        id: 'settings.sidebar.title',
                        message: 'Sidebar pinned fields',
                    })}
                >
                    <SidebarFields />
                </Section>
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
