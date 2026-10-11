import type { Ebook } from '@coorpus/rest-contract';
import { useLingui } from '@lingui/react/macro';
import { Link } from '@tanstack/react-router';
import { type CSSProperties, type ReactElement, useState } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button } from '../../../ui/Button';
import choiceStyles from '../../../ui/Choice.module.css';
import { Icon } from '../../../ui/Icon';
import { useCategories } from '../../organization/organization.queries';
import { useOrganizationLabels } from '../../organization/organization-fields';
import { buildEbookTree, type EbookTreeGroup, groupKeys } from '../ebook-tree';
import { EbookCover } from './EbookCover';
import styles from './EbookTree.module.css';

const CHEVRON_SIZE = 18;

interface EbookTreeProps {
    /** Every e-book the search and filters match, in the catalog's order. */
    readonly ebooks: readonly Ebook[];
    /** In select mode an e-book toggles its selection instead of opening. */
    readonly selecting: boolean;
    readonly selected: ReadonlySet<string>;
    readonly onToggleSelected: (id: string) => void;
}

/**
 * The tree view: the category tree, each category followed by the e-books
 * in it, then the e-books in no category. Every group starts open.
 */
export function EbookTree({
    ebooks,
    selecting,
    selected,
    onToggleSelected,
}: EbookTreeProps): ReactElement {
    const { t } = useLingui();
    const categories = useCategories().data ?? [];
    const statusNames = useOrganizationLabels().status;
    const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
    const groups = buildEbookTree(categories, ebooks);
    const keys = groupKeys(groups);
    const anyOpen = keys.some((key) => !collapsed.has(key));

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

    const rows: RowsProps = {
        collapsed,
        statusNames,
        selecting,
        selected,
        onToggleGroup: toggle,
        onToggleSelected,
    };

    return (
        <div className={styles.tree}>
            <div className={styles.summary}>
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
            <GroupList groups={groups} {...rows} />
        </div>
    );
}

interface RowsProps {
    readonly collapsed: ReadonlySet<string>;
    readonly statusNames: ReadonlyMap<string, string>;
    readonly selecting: boolean;
    readonly selected: ReadonlySet<string>;
    readonly onToggleGroup: (key: string) => void;
    readonly onToggleSelected: (id: string) => void;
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
    const { t } = useLingui();
    const open = !rows.collapsed.has(group.key);
    const depthStyle = { '--depth': group.depth } as CSSProperties;

    return (
        <li>
            <button
                type="button"
                aria-expanded={open}
                className={styles.group}
                style={depthStyle}
                onClick={() => {
                    rows.onToggleGroup(group.key);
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
                        group.category === null && styles.uncategorized,
                    )}
                >
                    {group.category?.name ??
                        t({
                            id: 'catalog.tree.uncategorized',
                            message: 'Uncategorized',
                        })}
                </span>
            </button>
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

function EbookRow({
    ebook,
    depthStyle,
    statusNames,
    selecting,
    selected,
    onToggleSelected,
}: RowsProps & {
    readonly ebook: Ebook;
    readonly depthStyle: CSSProperties;
}): ReactElement {
    const { t } = useLingui();
    const title = ebook.title;
    const status =
        ebook.statusId === null ? undefined : statusNames.get(ebook.statusId);
    const cells = (
        <>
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
        </>
    );

    if (selecting) {
        const isSelected = selected.has(ebook.id);

        return (
            <label
                className={classNames(
                    styles.ebook,
                    isSelected && styles.selected,
                )}
                style={depthStyle}
            >
                <input
                    type="checkbox"
                    aria-label={t({
                        id: 'selection.selectEbook',
                        message: `Select ${title}`,
                    })}
                    className={choiceStyles.checkbox}
                    checked={isSelected}
                    onChange={() => {
                        onToggleSelected(ebook.id);
                    }}
                />
                {cells}
            </label>
        );
    }

    return (
        <Link
            to="/ebooks/$ebookId"
            params={{ ebookId: ebook.id }}
            className={styles.ebook}
            style={depthStyle}
        >
            {cells}
        </Link>
    );
}
