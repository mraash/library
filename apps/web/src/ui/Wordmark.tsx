import type { ReactElement } from 'react';

import styles from './Wordmark.module.css';

const MARK_SIZE = 18;

/** The logo and the product's name. The mark is the one in favicon.svg. */
export function Wordmark(): ReactElement {
    return (
        <span className={styles.wordmark}>
            <svg
                width={MARK_SIZE}
                height={MARK_SIZE}
                viewBox="4 6.5 55 55"
                aria-hidden="true"
                className={styles.mark}
            >
                <rect x="5" y="10" width="13" height="48" rx="2" />
                <rect
                    x="21"
                    y="20"
                    width="11"
                    height="38"
                    rx="2"
                    className={styles.second}
                />
                <rect
                    width="13"
                    height="44"
                    rx="2"
                    transform="translate(34.5 15.5) rotate(-14)"
                />
            </svg>
            Coorpus
        </span>
    );
}
