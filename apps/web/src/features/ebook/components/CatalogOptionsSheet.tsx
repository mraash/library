import type { FilterCondition } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import * as Dialog from '@radix-ui/react-dialog';
import { type ReactElement, useState } from 'react';

import { HeaderIconButton } from '../../../layout/PageHeader';
import { Button } from '../../../ui/Button';
import overlayStyles from '../../../ui/Overlay.module.css';
import { Segmented } from '../../../ui/Segmented';
import {
    type CatalogField,
    type CatalogSort,
    type CatalogView,
    type DraftCondition,
    toDraftConditions,
    toFilterConditions,
    viewOptions,
} from '../catalog';
import styles from './CatalogOptionsSheet.module.css';
import { FilterConditions } from './FilterConditions';
import { SortOptions } from './SortOptions';

export interface CatalogOptions {
    readonly view: CatalogView;
    readonly sort: CatalogSort;
    readonly conditions: readonly FilterCondition[];
}

/** The options as the sheet edits them, conditions included. */
interface DraftOptions {
    readonly view: CatalogView;
    readonly sort: CatalogSort;
    readonly conditions: readonly DraftCondition[];
}

interface CatalogOptionsSheetProps {
    readonly fields: readonly CatalogField[];
    readonly value: CatalogOptions;
    readonly onApply: (options: CatalogOptions) => void;
}

/**
 * The phone layout's view, sort and filter controls, on one full-screen
 * sheet. It edits a draft; nothing changes until Apply.
 */
export function CatalogOptionsSheet({
    fields,
    value,
    onApply,
}: CatalogOptionsSheetProps): ReactElement {
    const { t } = useLingui();
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<DraftOptions>(toDraft(value));

    return (
        <Dialog.Root
            open={open}
            onOpenChange={(next) => {
                if (next) {
                    setDraft(toDraft(value));
                }

                setOpen(next);
            }}
        >
            <Dialog.Trigger asChild>
                <HeaderIconButton
                    icon="tune"
                    label={t({
                        id: 'catalog.sortAndFilter',
                        message: 'Sort and filter',
                    })}
                />
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className={overlayStyles.scrim} />
                <Dialog.Content
                    className={styles.sheet}
                    aria-describedby={undefined}
                >
                    <div className={styles.header}>
                        <Dialog.Close asChild>
                            <HeaderIconButton
                                icon="close"
                                label={t({
                                    id: 'common.close',
                                    message: 'Close',
                                })}
                            />
                        </Dialog.Close>
                        <Dialog.Title className={styles.title}>
                            <Trans id="catalog.sortAndFilter">
                                Sort and filter
                            </Trans>
                        </Dialog.Title>
                        <Button
                            size="small"
                            className={styles.apply}
                            onClick={() => {
                                onApply({
                                    ...draft,
                                    conditions: toFilterConditions(
                                        draft.conditions,
                                        fields,
                                    ),
                                });
                                setOpen(false);
                            }}
                        >
                            <Trans id="common.apply">Apply</Trans>
                        </Button>
                    </div>
                    <div className={styles.body}>
                        <section className={styles.section}>
                            <h2 className={styles.sectionTitle}>
                                <Trans id="catalog.viewLabel">View</Trans>
                            </h2>
                            <Segmented
                                label={t({
                                    id: 'catalog.viewLabel',
                                    message: 'View',
                                })}
                                options={viewOptions().map((option) => ({
                                    value: option.value,
                                    label: option.label,
                                    unavailable: option.unavailable ?? false,
                                }))}
                                value={draft.view}
                                fullWidth
                                onChange={(view) => {
                                    setDraft({ ...draft, view });
                                }}
                            />
                        </section>
                        <section className={styles.section}>
                            <h2 className={styles.sectionTitle}>
                                <Trans id="sort.by">Sort by</Trans>
                            </h2>
                            <SortOptions
                                fields={fields}
                                value={draft.sort}
                                onChange={(sort) => {
                                    setDraft({ ...draft, sort });
                                }}
                            />
                        </section>
                        <section className={styles.section}>
                            <h2 className={styles.sectionTitle}>
                                <Trans id="filter.title">Filter</Trans>
                            </h2>
                            <FilterConditions
                                fields={fields}
                                value={draft.conditions}
                                onChange={(conditions) => {
                                    setDraft({ ...draft, conditions });
                                }}
                            />
                        </section>
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function toDraft(options: CatalogOptions): DraftOptions {
    return { ...options, conditions: toDraftConditions(options.conditions) };
}
