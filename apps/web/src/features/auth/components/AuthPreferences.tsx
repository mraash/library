import type { ReactElement } from 'react';

import { LanguageSelect } from '../../settings/components/LanguageSelect';
import { ThemeMenu } from '../../settings/components/ThemeMenu';
import styles from './AuthPreferences.module.css';

/** The theme and the language, for someone who cannot reach Settings yet. */
export function AuthPreferences(): ReactElement {
    return (
        <div className={styles.preferences}>
            <ThemeMenu />
            <LanguageSelect abbreviated className={styles.language} />
        </div>
    );
}
