import type { ReactElement } from 'react';

import { HelloMessage } from '../features/hello/HelloMessage';
import styles from './App.module.css';

export function App(): ReactElement {
    return (
        <main className={styles.app}>
            <h1 className={styles.title}>
                <HelloMessage />
            </h1>
        </main>
    );
}
