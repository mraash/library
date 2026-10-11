import type { FilterCondition } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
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
    type CatalogField,
    type CatalogSort,
    type CatalogView,
    type DraftCondition,
    toDraftConditions,
    toFilterConditions,
    viewOptions,
} from '../catalog';
import styles from './CatalogToolbar.module.css';
import { FilterConditions } from './FilterConditions';
import { SortOptions } from './SortOptions';

const POPOVER_OFFSET = 6;

interface CatalogToolbarProps {
    readonly fields: readonly CatalogField[];
    readonly search: string;
    readonly onSearchChange: (search: string) => void;
    readonly view: CatalogView;
    readonly onViewChange: (view: CatalogView) => void;
    readonly selecting: boolean;
    readonly onSelectingChange: (selecting: boolean) => void;
    readonly sort: CatalogSort;
    readonly onSortChange: (sort: CatalogSort) => void;
    readonly conditions: readonly FilterCondition[];
    readonly onConditionsChange: (conditions: FilterCondition[]) => void;
    readonly onAdd: () => void;
}

/** The controls on the right of the desktop catalog header. */
export function CatalogToolbar({
    fields,
    search,
    onSearchChange,
    view,
    onViewChange,
    selecting,
    onSelectingChange,
    sort,
    onSortChange,
    conditions,
    onConditionsChange,
    onAdd,
}: CatalogToolbarProps): ReactElement {
    const { t } = useLingui();

    return (
        <>
            <SearchField value={search} onChange={onSearchChange} />
            <Segmented
                label={t({ id: 'catalog.viewLabel', message: 'View' })}
                options={viewOptions()}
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
                <Trans id="catalog.select">Select</Trans>
            </Button>
            <SortMenu fields={fields} value={sort} onChange={onSortChange} />
            <FilterMenu
                fields={fields}
                value={conditions}
                onApply={onConditionsChange}
            />
            <Button leadingIcon="add" onClick={onAdd}>
                <Trans id="common.add">Add</Trans>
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
    const { t } = useLingui();

    return (
        <label className={styles.search}>
            <Icon name="search" />
            <input
                type="search"
                aria-label={t({
                    id: 'catalog.searchByTitle',
                    message: 'Search by title',
                })}
                placeholder={t({
                    id: 'catalog.searchByTitle',
                    message: 'Search by title',
                })}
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
    readonly fields: readonly CatalogField[];
    readonly value: CatalogSort;
    readonly onChange: (sort: CatalogSort) => void;
}

/** Applies a choice as soon as it is made. */
function SortMenu({ fields, value, onChange }: SortMenuProps): ReactElement {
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
                <ButtonContent trailingIcon="expand_more">
                    <Trans id="sort.title">Sort</Trans>
                </ButtonContent>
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
                    <div className={overlayStyles.sectionLabel}>
                        <Trans id="sort.by">Sort by</Trans>
                    </div>
                    <SortOptions
                        fields={fields}
                        value={value}
                        onChange={onChange}
                    />
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}

interface FilterMenuProps {
    readonly fields: readonly CatalogField[];
    readonly value: readonly FilterCondition[];
    readonly onApply: (conditions: FilterCondition[]) => void;
}

/** Edits a draft of the conditions; nothing changes until Apply. */
function FilterMenu({ fields, value, onApply }: FilterMenuProps): ReactElement {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<DraftCondition[]>([]);
    const count = value.length;

    return (
        <Popover.Root
            open={open}
            onOpenChange={(next) => {
                if (next) {
                    setDraft(toDraftConditions(value));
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
                    <Trans id="filter.title">Filter</Trans>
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
                        <span className={styles.filterTitle}>
                            <Trans id="filter.title">Filter</Trans>
                        </span>
                        <FilterConditions
                            fields={fields}
                            value={draft}
                            onChange={setDraft}
                        />
                        <div className={styles.filterRule} />
                        <div className={styles.filterFooter}>
                            <button
                                type="button"
                                className={linkStyles.link}
                                onClick={() => {
                                    setDraft([]);
                                }}
                            >
                                <Trans id="filter.clearAll">Clear all</Trans>
                            </button>
                            <span className={styles.filterFooterSpacer} />
                            <Popover.Close
                                className={buttonClassName({
                                    variant: 'secondary',
                                })}
                            >
                                <Trans id="common.cancel">Cancel</Trans>
                            </Popover.Close>
                            <Button
                                onClick={() => {
                                    onApply(toFilterConditions(draft, fields));
                                    setOpen(false);
                                }}
                            >
                                <Trans id="common.apply">Apply</Trans>
                            </Button>
                        </div>
                    </div>
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}
