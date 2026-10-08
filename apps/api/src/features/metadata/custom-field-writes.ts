import type {
    MetadataField as StoredMetadataField,
    Prisma,
} from '@coorpus/prisma-client';
import type { CustomFieldValueChange } from '@coorpus/rest-contract';
import { BadRequestException } from '@nestjs/common';

import {
    type CustomValue,
    isEmptyValue,
    parseCustomValue,
    toValueColumns,
    toWireFieldType,
} from './custom-field-values';
import type { CustomFieldMap } from './field-ref';

/** A checked write of one custom field: a value, or null to clear it. */
export interface CustomFieldWrite {
    readonly field: StoredMetadataField;
    readonly value: CustomValue | null;
}

/** Checks a requested change against the user's fields. */
export function resolveCustomFieldChange(
    change: CustomFieldValueChange,
    customFields: CustomFieldMap,
): CustomFieldWrite {
    const field = customFields.get(change.fieldId);

    if (field === undefined) {
        throw new BadRequestException(
            `Unknown metadata field: ${change.fieldId}`,
        );
    }

    if (toWireFieldType(field.type) !== change.type) {
        throw new BadRequestException(
            `The field "${field.name}" is not of type ${change.type}`,
        );
    }

    return checkedWrite(field, change.value);
}

/** A write of a value already known to be meant for this field. */
export function checkedWrite(
    field: StoredMetadataField,
    value: unknown,
): CustomFieldWrite {
    if (value === null) {
        return { field, value: null };
    }

    const parsed = parseCustomValue(field, value);

    return { field, value: isEmptyValue(parsed) ? null : parsed };
}

/** Stores or clears one custom field on one e-book. */
export async function writeCustomField(
    tx: Prisma.TransactionClient,
    ebookId: string,
    write: CustomFieldWrite,
): Promise<void> {
    const where = { ebookId, fieldId: write.field.id };

    if (write.value === null) {
        await tx.ebookFieldValue.deleteMany({ where });

        return;
    }

    const columns = toValueColumns(write.field.type, write.value);

    await tx.ebookFieldValue.upsert({
        where: { ebookId_fieldId: where },
        create: { ...where, ...columns },
        update: columns,
    });
}
