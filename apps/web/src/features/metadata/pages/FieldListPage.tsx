import type { OrganizationFieldKey } from '@coorpus/rest-contract';
import { Trans, useLingui } from '@lingui/react/macro';
import { type ReactElement, useState } from 'react';

import {
    HeaderIconButton,
    PageHeader,
    PageHeaderSpacer,
    PageTitle,
} from '../../../layout/PageHeader';
import { useSelectMode } from '../../../lib/use-select-mode';
import { Button } from '../../../ui/Button';
import responsiveStyles from '../../../ui/Responsive.module.css';
import {
    useCategories,
    useStatuses,
} from '../../organization/organization.queries';
import { CreateFieldDialog } from '../components/CreateFieldDialog';
import { FieldTable } from '../components/FieldTable';
import { SelectButton } from '../components/SelectButton';
import { organizationFieldName } from '../field-names';
import type { ListedOrganizationField } from '../listed-field';
import { useMetadataFields } from '../metadata.queries';
import styles from './FieldPages.module.css';

/** A category or a status, as far as counting its e-books goes. */
interface CountedValue {
    readonly ebookCount: number;
}

/** An e-book has at most one category and one status, so the counts add up. */
function organizationField(
    key: OrganizationFieldKey,
    values: readonly CountedValue[],
): ListedOrganizationField {
    return {
        key,
        name: organizationFieldName(key),
        type: 'select',
        ebookCount: values.reduce(
            (total, value) => total + value.ebookCount,
            0,
        ),
        isCustom: false,
    };
}

/**
 * Every field, default and custom, with the category and status after the
 * default ones. Each opens its own page, where it is managed.
 */
export function FieldListPage(): ReactElement {
    const { t } = useLingui();
    const metadataFields = useMetadataFields();
    const categories = useCategories();
    const statuses = useStatuses();
    const [creating, setCreating] = useState(false);
    const selectMode = useSelectMode();

    const error = metadataFields.error ?? categories.error ?? statuses.error;
    const isPending =
        metadataFields.isPending || categories.isPending || statuses.isPending;
    const isLoaded =
        metadataFields.data !== undefined &&
        categories.data !== undefined &&
        statuses.data !== undefined;

    const fields = metadataFields.data ?? [];
    const activeFields = fields.filter((field) => field.state === 'active');
    const globalFields = activeFields.filter((field) => field.isGlobal);

    return (
        <>
            <PageHeader withMenu>
                <PageTitle>
                    <Trans id="nav.fields">Fields</Trans>
                </PageTitle>
                <PageHeaderSpacer />
                <SelectButton selectMode={selectMode} />
                <span className={responsiveStyles.desktopOnly}>
                    <Button
                        leadingIcon="add"
                        onClick={() => {
                            setCreating(true);
                        }}
                    >
                        <Trans id="fields.add">Add field</Trans>
                    </Button>
                </span>
                <span className={responsiveStyles.mobileOnly}>
                    <HeaderIconButton
                        icon="add"
                        label={t({ id: 'fields.add', message: 'Add field' })}
                        variant="primary"
                        onClick={() => {
                            setCreating(true);
                        }}
                    />
                </span>
            </PageHeader>
            <main className={styles.content}>
                {isPending ? (
                    <p className={styles.notice}>
                        <Trans id="common.loading">Loading…</Trans>
                    </p>
                ) : null}
                {error === null ? null : (
                    <p role="alert" className={styles.error}>
                        {error.message}
                    </p>
                )}
                {!isLoaded ? null : (
                    <FieldTable
                        globalFields={[
                            ...globalFields.filter((field) => !field.isCustom),
                            organizationField('category', categories.data),
                            organizationField('status', statuses.data.items),
                            ...globalFields.filter((field) => field.isCustom),
                        ]}
                        localFields={activeFields.filter(
                            (field) => !field.isGlobal,
                        )}
                        disabledFields={fields.filter(
                            (field) => field.state === 'disabled',
                        )}
                        blockedFields={fields.filter(
                            (field) => field.state === 'blocked',
                        )}
                        selectMode={selectMode}
                    />
                )}
            </main>
            <CreateFieldDialog open={creating} onOpenChange={setCreating} />
        </>
    );
}
