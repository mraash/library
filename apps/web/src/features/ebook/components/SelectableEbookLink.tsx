import type { Ebook } from '@coorpus/rest-contract';
import { useLingui } from '@lingui/react/macro';
import { Link } from '@tanstack/react-router';
import type { ComponentProps, ReactElement, ReactNode } from 'react';

import { modifierGesture, type SelectGesture } from '../ebook-selection';

/** What a view sets on the anchor itself, the tree's drag listeners included. */
type AnchorProps = Pick<
    ComponentProps<'a'>,
    | 'ref'
    | 'className'
    | 'style'
    | 'draggable'
    | 'onDragStart'
    | 'onMouseDown'
    | 'onTouchStart'
>;

interface SelectableEbookLinkProps extends AnchorProps {
    readonly ebook: Ebook;
    /** In select mode any click selects; else only one with Ctrl or Shift. */
    readonly selecting: boolean;
    readonly selected: boolean;
    readonly onSelect: (gesture: SelectGesture) => void;
    readonly children: ReactNode;
}

/**
 * An e-book in the catalog: a link to its page that becomes a checkbox in
 * select mode. It is the same element in both, since a new one would draw
 * the cover anew, with a flicker.
 */
export function SelectableEbookLink({
    ebook,
    selecting,
    selected,
    onSelect,
    ...anchor
}: SelectableEbookLinkProps): ReactElement {
    const { t } = useLingui();
    const title = ebook.title;
    const checkbox = selecting
        ? ({
              role: 'checkbox',
              'aria-checked': selected,
              'aria-label': t({
                  id: 'selection.selectEbook',
                  message: `Select ${title}`,
              }),
          } as const)
        : {};

    return (
        <Link
            {...anchor}
            {...checkbox}
            to="/book/$slug"
            params={{ slug: ebook.slug }}
            onClick={(event) => {
                const gesture =
                    modifierGesture(event) ?? (selecting ? 'toggle' : null);

                if (gesture !== null) {
                    event.preventDefault();
                    onSelect(gesture);
                }
            }}
            onKeyDown={(event) => {
                // Space checks a checkbox; on a link it scrolls the page.
                if (selecting && event.key === ' ') {
                    event.preventDefault();
                    onSelect(modifierGesture(event) ?? 'toggle');
                }
            }}
        />
    );
}
