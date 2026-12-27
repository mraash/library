import type { Ebook } from '@coorpus/rest-contract';
import {
    DndContext,
    type DragEndEvent,
    type DragOverEvent,
    DragOverlay,
    type DragStartEvent,
    MeasuringStrategy,
    MouseSensor,
    pointerWithin,
    TouchSensor,
    useDraggable,
    useDroppable,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import { Plural, useLingui } from '@lingui/react/macro';
import {
    type CSSProperties,
    type DragEvent,
    type ReactElement,
    type ReactNode,
    useRef,
    useState,
} from 'react';

import { classNames } from '../../../lib/class-names';
import type { SelectGesture, SelectItem } from '../../../lib/selection';
import { Button } from '../../../ui/Button';
import { Icon, type IconName } from '../../../ui/Icon';
import selectionBarStyles from '../../../ui/SelectionBar.module.css';
import { useCategories } from '../../organization/organization.queries';
import { useOrganizationLabels } from '../../organization/organization-fields';
import {
    buildEbookTree,
    type EbookTreeGroup,
    groupKeys,
    shownEbookIds,
} from '../ebook-tree';
import {
    canDrop,
    categoryDragId,
    dragItemOf,
    dropTargetId,
    dropTargetOf,
    ebookDragId,
    type TreeDragItem,
    type TreeDropTarget,
} from '../ebook-tree-drop';
import { useTreeMoves } from '../use-tree-moves';
import { EbookCover } from './EbookCover';
import styles from './EbookTree.module.css';
import { SelectableEbookLink } from './SelectableEbookLink';

const CHEVRON_SIZE = 18;

/** A mouse drag starts this far from the press, so a click still opens. */
const DRAG_DISTANCE_PX = 6;

/** A touch drag starts after a press this long, so a swipe still scrolls. */
const LONG_PRESS_MS = 300;
const LONG_PRESS_TOLERANCE_PX = 8;

/** A collapsed category held over this long opens to show what is in it. */
const AUTO_EXPAND_MS = 500;

/** The groups may move as others open: their places are measured anew. */
const MEASURING = {
    droppable: { strategy: MeasuringStrategy.Always },
};

const TOP_LEVEL: TreeDropTarget = { kind: 'topLevel' };
const UNCATEGORIZED: TreeDropTarget = { kind: 'uncategorized' };

interface EbookTreeProps {
    /** Every e-book the search and filters match, in the catalog's order. */
    readonly ebooks: readonly Ebook[];
    /** In select mode an e-book toggles its selection instead of opening. */
    readonly selecting: boolean;
    readonly selected: ReadonlySet<string>;
    /** Also called outside select mode, for a click with Ctrl or Shift. */
    readonly onSelect: SelectItem;
    /** Called once the selected e-books are in another category. */
    readonly onSelectionMoved: () => void;
    /** Shown in the row of actions above the tree; null for none. */
    readonly selectionBar: ReactNode;
}

/**
 * The tree view: the category tree, each category followed by the e-books
 * in it, then the e-books in no category. Every group starts open.
 *
 * An e-book can be dragged onto a category or onto the e-books in no
 * category; in select mode a selected one takes the rest of the selection
 * with it. Outside select mode a category can be dragged onto another
 * category or onto the top level. Targets a drop would not change, or that
 * the API would refuse, fade and ignore a drop. They stay registered as
 * targets, so a target is in place the moment a drag starts.
 */
export function EbookTree({
    ebooks,
    selecting,
    selected,
    onSelect,
    onSelectionMoved,
    selectionBar,
}: EbookTreeProps): ReactElement {
    const { t } = useLingui();
    const categories = useCategories().data ?? [];
    const statusNames = useOrganizationLabels().status;
    const moves = useTreeMoves((moved) => {
        // An e-book that is not selected moves alone: the selection stays.
        if (moved.some((ebook) => selected.has(ebook.id))) {
            onSelectionMoved();
        }
    });
    const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
    const [dragged, setDragged] = useState<TreeDragItem | null>(null);
    const expandTimer = useRef<number | null>(null);
    const sensors = useSensors(
        useSensor(MouseSensor, {
            activationConstraint: { distance: DRAG_DISTANCE_PX },
        }),
        useSensor(TouchSensor, {
            activationConstraint: {
                delay: LONG_PRESS_MS,
                tolerance: LONG_PRESS_TOLERANCE_PX,
            },
        }),
    );
    const groups = buildEbookTree(categories, ebooks);
    const keys = groupKeys(groups);
    const anyOpen = keys.some((key) => !collapsed.has(key));
    const hasUncategorized = groups.some((group) => group.category === null);
    const draggedEbookIds = new Set(
        dragged?.kind === 'ebooks'
            ? dragged.ebooks.map((ebook) => ebook.id)
            : [],
    );

    const toggle = (key: string): void => {
        setCollapsed((current) => {
            const next = new Set(current);

            if (next.has(key)) {
                next.delete(key);
            } else {
                next.add(key);
            }

            return next;
        });
    };

    const expand = (key: string): void => {
        setCollapsed((current) => {
            const next = new Set(current);

            next.delete(key);

            return next;
        });
    };

    const acceptsDrop = (target: TreeDropTarget): boolean =>
        dragged !== null && canDrop(dragged, target, categories);

    const stopAutoExpand = (): void => {
        if (expandTimer.current !== null) {
            window.clearTimeout(expandTimer.current);
            expandTimer.current = null;
        }
    };

    const startDrag = ({ active }: DragStartEvent): void => {
        setDragged(dragItemOf(String(active.id), ebooks, selected, categories));
        // A long press would otherwise open the context menu mid-drag.
        window.addEventListener('contextmenu', preventDefault);
        window.addEventListener('keydown', claimEscape, { capture: true });
    };

    const dragOver = ({ over }: DragOverEvent): void => {
        stopAutoExpand();

        const target = over === null ? null : dropTargetOf(String(over.id));

        if (target?.kind === 'category' && collapsed.has(target.categoryId)) {
            const key = target.categoryId;

            expandTimer.current = window.setTimeout(() => {
                expand(key);
            }, AUTO_EXPAND_MS);
        }
    };

    const finishDrag = (): void => {
        stopAutoExpand();
        setDragged(null);
        window.removeEventListener('contextmenu', preventDefault);
        window.removeEventListener('keydown', claimEscape, { capture: true });
        suppressClickAfterDrag();
    };

    const endDrag = ({ over }: DragEndEvent): void => {
        const item = dragged;
        const target = over === null ? null : dropTargetOf(String(over.id));

        finishDrag();

        if (
            item !== null &&
            target !== null &&
            canDrop(item, target, categories)
        ) {
            void moves.move(item, target);
        }
    };

    const rows: RowsProps = {
        collapsed,
        statusNames,
        selecting,
        selected,
        dragging: dragged !== null,
        draggedEbookIds,
        acceptsDrop,
        onToggleGroup: toggle,
        onSelect: (id, gesture) => {
            onSelect(id, gesture, shownEbookIds(groups, collapsed));
        },
    };

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={pointerWithin}
            measuring={MEASURING}
            onDragStart={startDrag}
            onDragOver={dragOver}
            onDragEnd={endDrag}
            onDragCancel={finishDrag}
        >
            <div className={styles.tree}>
                <div
                    className={classNames(
                        styles.summary,
                        selectionBarStyles.pinnedRow,
                    )}
                >
                    {selectionBar}
                    {dragged?.kind === 'category' ? (
                        <DropZone
                            target={TOP_LEVEL}
                            icon="arrow_upward"
                            label={t({
                                id: 'catalog.tree.moveToTopLevel',
                                message: 'Move to top level',
                            })}
                            accepts={acceptsDrop(TOP_LEVEL)}
                        />
                    ) : null}
                    <Button
                        variant="ghost"
                        size="small"
                        leadingIcon={anyOpen ? 'unfold_less' : 'unfold_more'}
                        onClick={() => {
                            setCollapsed(anyOpen ? new Set(keys) : new Set());
                        }}
                    >
                        {anyOpen
                            ? t({
                                  id: 'catalog.tree.collapseAll',
                                  message: 'Collapse all',
                              })
                            : t({
                                  id: 'catalog.tree.expandAll',
                                  message: 'Expand all',
                              })}
                    </Button>
                </div>
                {moves.error === null ? null : (
                    <p role="alert" className={styles.error}>
                        {moves.error}
                    </p>
                )}
                <GroupList groups={groups} {...rows} />
                {dragged?.kind === 'ebooks' && !hasUncategorized ? (
                    <DropZone
                        target={UNCATEGORIZED}
                        icon="folder"
                        label={t({
                            id: 'catalog.tree.uncategorized',
                            message: 'Uncategorized',
                        })}
                        accepts={acceptsDrop(UNCATEGORIZED)}
                    />
                ) : null}
            </div>
            <DragOverlay dropAnimation={null}>
                {dragged === null ? null : <DragPreview item={dragged} />}
            </DragOverlay>
        </DndContext>
    );
}

interface RowsProps {
    readonly collapsed: ReadonlySet<string>;
    readonly statusNames: ReadonlyMap<string, string>;
    readonly selecting: boolean;
    readonly selected: ReadonlySet<string>;
    /** Whether something is being dragged. */
    readonly dragging: boolean;
    /** The e-books being dragged; empty while a category is. */
    readonly draggedEbookIds: ReadonlySet<string>;
    /** Whether the target takes what is being dragged. */
    readonly acceptsDrop: (target: TreeDropTarget) => boolean;
    readonly onToggleGroup: (key: string) => void;
    readonly onSelect: (id: string, gesture: SelectGesture) => void;
}

function GroupList({
    groups,
    ...rows
}: RowsProps & {
    readonly groups: readonly EbookTreeGroup[];
}): ReactElement {
    return (
        <ul className={styles.list}>
            {groups.map((group) => (
                <Group key={group.key} group={group} {...rows} />
            ))}
        </ul>
    );
}

function Group({
    group,
    ...rows
}: RowsProps & { readonly group: EbookTreeGroup }): ReactElement {
    const open = !rows.collapsed.has(group.key);
    const depthStyle = { '--depth': group.depth } as CSSProperties;

    return (
        <li>
            <GroupHeader
                group={group}
                open={open}
                depthStyle={depthStyle}
                {...rows}
            />
            {open ? (
                <>
                    {group.children.length === 0 ? null : (
                        <GroupList groups={group.children} {...rows} />
                    )}
                    {group.ebooks.length === 0 ? null : (
                        <ul className={styles.list}>
                            {group.ebooks.map((ebook) => (
                                <li key={ebook.id}>
                                    <EbookRow
                                        ebook={ebook}
                                        depthStyle={depthStyle}
                                        {...rows}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            ) : null}
        </li>
    );
}

/** Toggles the group; a category's header is also dragged and dropped on. */
function GroupHeader({
    group,
    open,
    depthStyle,
    selecting,
    dragging,
    acceptsDrop,
    onToggleGroup,
}: RowsProps & {
    readonly group: EbookTreeGroup;
    readonly open: boolean;
    readonly depthStyle: CSSProperties;
}): ReactElement {
    const { t } = useLingui();
    const { category } = group;
    const target: TreeDropTarget =
        category === null
            ? UNCATEGORIZED
            : { kind: 'category', categoryId: category.id };
    const accepts = acceptsDrop(target);
    const { setNodeRef: setDropRef, isOver } = useDroppable({
        id: dropTargetId(target),
    });
    // The uncategorized group is never dragged; its id only fills the slot.
    const {
        setNodeRef: setDragRef,
        isDragging,
        listeners,
    } = useDraggable({
        id:
            category === null
                ? dropTargetId(target)
                : categoryDragId(category.id),
        disabled: selecting || category === null,
    });

    return (
        <button
            ref={(node) => {
                setDropRef(node);
                setDragRef(node);
            }}
            type="button"
            aria-expanded={open}
            className={classNames(
                styles.group,
                isDragging && styles.dragged,
                isOver && accepts && styles.dropOver,
                dragging && !accepts && !isDragging && styles.noDrop,
            )}
            style={depthStyle}
            {...listeners}
            onClick={() => {
                onToggleGroup(group.key);
            }}
        >
            <Icon
                name={open ? 'expand_more' : 'chevron_right'}
                size={CHEVRON_SIZE}
                className={styles.chevron}
            />
            <span
                className={classNames(
                    styles.groupName,
                    category === null && styles.uncategorized,
                )}
            >
                {category?.name ??
                    t({
                        id: 'catalog.tree.uncategorized',
                        message: 'Uncategorized',
                    })}
            </span>
        </button>
    );
}

function EbookRow({
    ebook,
    depthStyle,
    statusNames,
    selecting,
    selected,
    draggedEbookIds,
    onSelect,
}: RowsProps & {
    readonly ebook: Ebook;
    readonly depthStyle: CSSProperties;
}): ReactElement {
    const { setNodeRef, listeners } = useDraggable({
        id: ebookDragId(ebook.id),
    });
    const isDragged = draggedEbookIds.has(ebook.id);
    const isSelected = selected.has(ebook.id);
    const status =
        ebook.statusId === null ? undefined : statusNames.get(ebook.statusId);

    return (
        <SelectableEbookLink
            ref={setNodeRef}
            ebook={ebook}
            selecting={selecting}
            selected={isSelected}
            onSelect={(gesture) => {
                onSelect(ebook.id, gesture);
            }}
            className={classNames(
                styles.ebook,
                isSelected && styles.selected,
                isDragged && styles.dragged,
            )}
            style={depthStyle}
            draggable={false}
            // The browser's own drag of a link or its cover would take over.
            onDragStart={preventNativeDrag}
            {...listeners}
        >
            <EbookCover ebook={ebook} size="mini" />
            <span className={styles.title}>{ebook.title}</span>
            <span className={styles.authors}>
                {ebook.authors.length === 0
                    ? null
                    : `· ${ebook.authors.join(', ')}`}
            </span>
            {status === undefined ? null : (
                <span className={styles.status}>{status}</span>
            )}
        </SelectableEbookLink>
    );
}

interface DropZoneProps {
    readonly target: TreeDropTarget;
    readonly icon: IconName;
    readonly label: string;
    readonly accepts: boolean;
}

/** A target shown only while dragging, for a place the tree has no row for. */
function DropZone({
    target,
    icon,
    label,
    accepts,
}: DropZoneProps): ReactElement {
    const { setNodeRef, isOver } = useDroppable({
        id: dropTargetId(target),
    });

    return (
        <div
            ref={setNodeRef}
            className={classNames(
                styles.dropZone,
                isOver && accepts && styles.dropOver,
                !accepts && styles.noDrop,
            )}
        >
            <Icon name={icon} size={CHEVRON_SIZE} />
            {label}
        </div>
    );
}

/** What follows the pointer while dragging. */
function DragPreview({ item }: { readonly item: TreeDragItem }): ReactElement {
    return (
        <div className={styles.dragPreview}>
            <Icon
                name={item.kind === 'ebooks' ? 'auto_stories' : 'folder'}
                size={CHEVRON_SIZE}
            />
            <span className={styles.dragPreviewName}>
                {item.kind === 'ebooks' ? (
                    <DraggedEbooksName ebooks={item.ebooks} />
                ) : (
                    item.category.name
                )}
            </span>
        </div>
    );
}

/** The title of a single e-book, or how many there are. */
function DraggedEbooksName({
    ebooks,
}: {
    readonly ebooks: readonly Ebook[];
}): ReactNode {
    const [first] = ebooks;

    return ebooks.length === 1 && first !== undefined ? (
        first.title
    ) : (
        <Plural
            id="catalog.tree.draggedBooks"
            value={ebooks.length}
            one="# book"
            other="# books"
        />
    );
}

function preventDefault(event: Event): void {
    event.preventDefault();
}

/** Escape cancels the drag and nothing else, such as the selection. */
function claimEscape(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
        event.preventDefault();
    }
}

function preventNativeDrag(event: DragEvent<HTMLElement>): void {
    event.preventDefault();
}

/**
 * A mouse released over the row it was pressed on clicks it, which would
 * open the e-book or toggle the group the drag started from. That click
 * comes right after the release, before the next task runs.
 */
function suppressClickAfterDrag(): void {
    const swallow = (event: MouseEvent): void => {
        event.preventDefault();
        event.stopPropagation();
    };

    window.addEventListener('click', swallow, { capture: true, once: true });
    window.setTimeout(() => {
        window.removeEventListener('click', swallow, { capture: true });
    }, 0);
}
