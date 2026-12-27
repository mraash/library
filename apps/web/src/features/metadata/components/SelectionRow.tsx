import type { ReactElement } from 'react';

import { classNames } from '../../../lib/class-names';
import selectionBarStyles from '../../../ui/SelectionBar.module.css';
import styles from './SelectionRow.module.css';

interface SelectionRowProps {
    /** The selection bar; null outside select mode. */
    readonly children: ReactElement | null;
}

/** The place of the selection bar above a table, in and out of select mode. */
export function SelectionRow({ children }: SelectionRowProps): ReactElement {
    return (
        <div
            className={classNames(
                styles.row,
                children !== null && selectionBarStyles.pinnedRow,
            )}
        >
            {children}
        </div>
    );
}
