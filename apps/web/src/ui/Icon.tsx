import type { CSSProperties, ReactElement } from 'react';

import { classNames } from '../lib/class-names';
import styles from './Icon.module.css';

/**
 * Only the icons the design uses; the icon font in index.html is subset to
 * exactly this list, so a name added here must be added there too.
 */
export type IconName =
    | 'account_tree'
    | 'add'
    | 'add_photo_alternate'
    | 'arrow_back'
    | 'arrow_downward'
    | 'arrow_upward'
    | 'attach_file'
    | 'auto_stories'
    | 'block'
    | 'check'
    | 'check_circle'
    | 'checklist'
    | 'chevron_right'
    | 'close'
    | 'computer'
    | 'dark_mode'
    | 'delete'
    | 'download'
    | 'draft'
    | 'edit'
    | 'error'
    | 'expand_more'
    | 'filter_list'
    | 'folder'
    | 'grid_view'
    | 'image'
    | 'key'
    | 'label'
    | 'library_add'
    | 'light_mode'
    | 'logout'
    | 'mail'
    | 'menu'
    | 'merge'
    | 'more_horiz'
    | 'note_add'
    | 'person'
    | 'remove'
    | 'search'
    | 'settings'
    | 'toggle_off'
    | 'tune'
    | 'unfold_less'
    | 'unfold_more'
    | 'upload'
    | 'view_list'
    | 'visibility'
    | 'visibility_off';

interface IconProps {
    readonly name: IconName;
    readonly size?: number;
    readonly weight?: number;
    readonly className?: string | undefined;
}

const DEFAULT_SIZE = 16;

export function Icon({
    name,
    size = DEFAULT_SIZE,
    weight,
    className,
}: IconProps): ReactElement {
    const style: CSSProperties = {
        fontSize: `${String(size)}px`,
        width: `${String(size)}px`,
        ...(weight === undefined
            ? {}
            : { fontVariationSettings: `'wght' ${String(weight)}` }),
    };

    return (
        <span
            aria-hidden="true"
            className={classNames(styles.icon, className)}
            style={style}
        >
            {name}
        </span>
    );
}
