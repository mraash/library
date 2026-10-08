import * as Popover from '@radix-ui/react-popover';
import { type ReactElement, useState } from 'react';

import { classNames } from '../../../lib/class-names';
import { Button, ButtonContent } from '../../../ui/Button';
import { buttonClassName } from '../../../ui/button-look';
import { Icon } from '../../../ui/Icon';
import overlayStyles from '../../../ui/Overlay.module.css';
import { Segmented } from '../../../ui/Segmented';
import linkStyles from '../../../ui/TextLink.module.css';
import {
    type CatalogSort,
    type CatalogView,
    type FormatCondition,
    VIEW_OPTIONS,
} from '../catalog';
import styles from './CatalogToolbar.module.css';
import { FilterConditions } from './FilterConditions';
import { SortOptions } from './SortOptions';

const POPOVER_OFFSET = 6;

interface CatalogToolbarProps {
    readonly search: string;
    readonly onSearchChange: (search: string) => void;
    readonly view: CatalogView;
    readonly onViewChange: (view: CatalogView) => void;
    readonly selecting: boolean;
    readonly onSelectingChange: (selecting: boolean) => void;
    readonly sort: CatalogSort;
    readonly onSortChange: (sort: CatalogSort) => void;
    readonly condition: FormatCondition | null;
    readonly onConditionChange: (condition: FormatCondition | null) => void;
    readonly onAdd: () => void;
}

/** The controls on the right of the desktop catalog header. */
export function CatalogToolbar({
    search,
    onSearchChange,
    view,
    onViewChange,
    selecting,
    onSelectingChange,
    sort,
    onSortChange,
    condition,
    onConditionChange,
    onAdd,
}: CatalogToolbarProps): ReactElement {
    return (
        <>
            <SearchField value={search} onChange={onSearchChange} />
            <Segmented
                label="View"
                options={VIEW_OPTIONS}
                value={view}
                onChange={onViewChange}
            />
            <Button
                variant="secondary"
                leadingIcon="checklist"
                active={selecting}
                aria-pressed={selecting}
                onClick={() => {
                    onSelectingChange(!selecting);
                }}
            >
                Select
            </Button>
            <SortMenu value={sort} onChange={onSortChange} />
            <FilterMenu value={condition} onApply={onConditionChange} />
            <Button leadingIcon="add" onClick={onAdd}>
                Add
            </Button>
        </>
    );
}

interface SearchFieldProps {
    readonly value: string;
    readonly onChange: (value: string) => void;
}

export function SearchField({
    value,
    onChange,
}: SearchFieldProps): ReactElement {
    return (
        <label className={styles.search}>
            <Icon name="search" />
            <input
                type="search"
                aria-label="Search by title"
                placeholder="Search by title"
                className={styles.searchInput}
                value={value}
                onChange={(event) => {
                    onChange(event.target.value);
                }}
            />
        </label>
    );
}

interface SortMenuProps {
    readonly value: CatalogSort;
    readonly onChange: (sort: CatalogSort) => void;
}

/** Applies a choice as soon as it is made. */
function SortMenu({ value, onChange }: SortMenuProps): ReactElement {
    const [open, setOpen] = useState(false);

    return (
        <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger
                className={buttonClassName({
                    variant: 'secondary',
                    trailingIcon: 'expand_more',
                    active: open,
                })}
            >
                <ButtonContent trailingIcon="expand_more">Sort</ButtonContent>
            </Popover.Trigger>
            <Popover.Portal>
                <Popover.Content
                    align="end"
                    sideOffset={POPOVER_OFFSET}
                    className={classNames(
                        overlayStyles.panel,
                        styles.sortPanel,
                    )}
                >
                    <div className={overlayStyles.sectionLabel}>Sort by</div>
                    <SortOptions value={value} onChange={onChange} />
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}

interface FilterMenuProps {
    readonly value: FormatCondition | null;
    readonly onApply: (condition: FormatCondition | null) => void;
}

/** Edits a draft of the conditions; nothing changes until Apply. */
function FilterMenu({ value, onApply }: FilterMenuProps): ReactElement {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<FormatCondition | null>(value);
    const count = value === null ? 0 : 1;

    return (
        <Popover.Root
            open={open}
            onOpenChange={(next) => {
                if (next) {
                    setDraft(value);
                }

                setOpen(next);
            }}
        >
            <Popover.Trigger
                className={classNames(
                    buttonClassName({
                        variant: 'secondary',
                        leadingIcon: 'filter_list',
                        active: open || count > 0,
                    }),
                    count > 0 && styles.filterWithCount,
                )}
            >
                <ButtonContent leadingIcon="filter_list">
                    Filter
                    {count > 0 ? (
                        <span className={styles.count}>{count}</span>
                    ) : null}
                </ButtonContent>
            </Popover.Trigger>
            <Popover.Portal>
                <Popover.Content
                    align="end"
                    sideOffset={POPOVER_OFFSET}
                    className={classNames(
                        overlayStyles.panel,
                        styles.filterPanel,
                    )}
                >
                    <div className={styles.filterBody}>
                        <span className={styles.filterTitle}>Filter</span>
                        <FilterConditions value={draft} onChange={setDraft} />
                        <div className={styles.filterRule} />
                        <div className={styles.filterFooter}>
                            <button
                                type="button"
                                className={linkStyles.link}
                                onClick={() => {
                                    setDraft(null);
                                }}
                            >
                                Clear all
                            </button>
                            <span className={styles.filterFooterSpacer} />
                            <Popover.Close
                                className={buttonClassName({
                                    variant: 'secondary',
                                })}
                            >
                                Cancel
                            </Popover.Close>
                            <Button
                                onClick={() => {
                                    onApply(draft);
                                    setOpen(false);
                                }}
                            >
                                Apply
                            </Button>
                        </div>
                    </div>
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}
