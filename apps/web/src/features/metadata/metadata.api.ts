import {
    type CreateMetadataFieldRequest,
    type DeleteFieldValuesRequest,
    type MergeFieldValuesRequest,
    type MetadataField,
    type MetadataFieldKey,
    type MetadataFieldListResponse,
    metadataFieldListResponseSchema,
    metadataFieldSchema,
    type MetadataFieldValueListResponse,
    metadataFieldValueListResponseSchema,
    type PinnedFields,
    pinnedFieldsSchema,
    type ReplaceFieldValueRequest,
    type UpdateMetadataFieldRequest,
} from '@coorpus/rest-contract';
import { z } from 'zod';

import { apiRequest } from '../../lib/api';

export function listMetadataFields(
    accessToken: string,
): Promise<MetadataFieldListResponse> {
    return apiRequest({
        path: '/metadata-fields',
        schema: metadataFieldListResponseSchema,
        accessToken,
    });
}

export function createMetadataField(
    request: CreateMetadataFieldRequest,
    accessToken: string,
): Promise<MetadataField> {
    return apiRequest({
        path: '/metadata-fields',
        method: 'POST',
        body: request,
        schema: metadataFieldSchema,
        accessToken,
    });
}

export function updateMetadataField(
    key: MetadataFieldKey,
    request: UpdateMetadataFieldRequest,
    accessToken: string,
): Promise<MetadataField> {
    return apiRequest({
        path: `/metadata-fields/${encodeURIComponent(key)}`,
        method: 'PATCH',
        body: request,
        schema: metadataFieldSchema,
        accessToken,
    });
}

export function deleteMetadataField(
    key: MetadataFieldKey,
    accessToken: string,
): Promise<void> {
    return apiRequest({
        path: `/metadata-fields/${encodeURIComponent(key)}`,
        method: 'DELETE',
        schema: z.void(),
        accessToken,
    });
}

export function listMetadataFieldValues(
    key: MetadataFieldKey,
    accessToken: string,
): Promise<MetadataFieldValueListResponse> {
    return apiRequest({
        path: `/metadata-fields/${encodeURIComponent(key)}/values`,
        schema: metadataFieldValueListResponseSchema,
        accessToken,
    });
}

/** Replaces one value, on every e-book too, and its aliases. */
export function replaceFieldValue(
    key: MetadataFieldKey,
    request: ReplaceFieldValueRequest,
    accessToken: string,
): Promise<void> {
    return apiRequest({
        path: `/metadata-fields/${encodeURIComponent(key)}/values`,
        method: 'PUT',
        body: request,
        schema: z.void(),
        accessToken,
    });
}

/** Makes values one with another of the field's, on every e-book too. */
export function mergeFieldValues(
    key: MetadataFieldKey,
    request: MergeFieldValuesRequest,
    accessToken: string,
): Promise<void> {
    return apiRequest({
        path: `/metadata-fields/${encodeURIComponent(key)}/values/merge`,
        method: 'POST',
        body: request,
        schema: z.void(),
        accessToken,
    });
}

/** Deletes values from every e-book, and their aliases. */
export function deleteFieldValues(
    key: MetadataFieldKey,
    request: DeleteFieldValuesRequest,
    accessToken: string,
): Promise<void> {
    return apiRequest({
        path: `/metadata-fields/${encodeURIComponent(key)}/values/delete`,
        method: 'POST',
        body: request,
        schema: z.void(),
        accessToken,
    });
}

export function fetchPinnedFields(accessToken: string): Promise<PinnedFields> {
    return apiRequest({
        path: '/pinned-fields',
        schema: pinnedFieldsSchema,
        accessToken,
    });
}

/** Replaces the pinned fields by the given ones. */
export function savePinnedFields(
    request: PinnedFields,
    accessToken: string,
): Promise<PinnedFields> {
    return apiRequest({
        path: '/pinned-fields',
        method: 'PUT',
        body: request,
        schema: pinnedFieldsSchema,
        accessToken,
    });
}
