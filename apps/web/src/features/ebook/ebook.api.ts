import {
    type AttachFileChoices,
    type BulkEditRequest,
    type BulkEditResponse,
    bulkEditResponseSchema,
    type CoverPlacement,
    type CreateEmptyEbookRequest,
    type DeleteManyRequest,
    type DownloadManyRequest,
    type Ebook,
    EBOOK_LIST_MAX_PAGE_SIZE,
    ebookFormatSchema,
    type EbookListResponse,
    ebookListResponseSchema,
    ebookSchema,
    type EbookSortField,
    encodeFilters,
    type FileMetadataPreview,
    fileMetadataPreviewSchema,
    type FilterCondition,
    type SortDirection,
    type UpdateEbookRequest,
} from '@coorpus/rest-contract';
import { z } from 'zod';

import {
    apiDownload,
    apiRequest,
    apiUpload,
    type Downloaded,
} from '../../lib/api';

export type EbookFormat = z.infer<typeof ebookFormatSchema>;

/** Which e-books a list holds, and in what order. */
export interface EbookMatchParams {
    readonly search?: string | undefined;
    readonly filters: readonly FilterCondition[];
    readonly sortBy: EbookSortField;
    readonly sortDir: SortDirection;
}

export interface EbookListParams extends EbookMatchParams {
    readonly page: number;
    readonly pageSize: number;
}

export function listEbooks(
    params: EbookListParams,
    accessToken: string,
): Promise<EbookListResponse> {
    return apiRequest({
        path: `/ebooks?${queryString(params)}`,
        schema: ebookListResponseSchema,
        accessToken,
    });
}

/** Every e-book the search and filters match, read page by page. */
export async function listAllEbooks(
    params: EbookMatchParams,
    accessToken: string,
): Promise<readonly Ebook[]> {
    const items: Ebook[] = [];
    let page = 1;
    let total = Number.POSITIVE_INFINITY;

    while (items.length < total) {
        const response = await listEbooks(
            { ...params, page, pageSize: EBOOK_LIST_MAX_PAGE_SIZE },
            accessToken,
        );

        items.push(...response.items);
        total = response.total;
        page += 1;

        // The catalog shrank while it was being read.
        if (response.items.length === 0) {
            break;
        }
    }

    return items;
}

export function getEbookBySlug(
    slug: string,
    accessToken: string,
): Promise<Ebook> {
    return apiRequest({
        path: `/ebooks/by-slug/${encodeURIComponent(slug)}`,
        schema: ebookSchema,
        accessToken,
    });
}

export function createEbook(
    file: File,
    title: string | undefined,
    accessToken: string,
): Promise<Ebook> {
    const formData = new FormData();

    formData.set('file', file);

    if (title !== undefined && title !== '') {
        formData.set('title', title);
    }

    return apiUpload({
        path: '/ebooks',
        formData,
        schema: ebookSchema,
        accessToken,
    });
}

/** An e-book with no file attached, as the form describes it. */
export function createEmptyEbook(
    request: CreateEmptyEbookRequest,
    accessToken: string,
): Promise<Ebook> {
    return apiRequest({
        path: '/ebooks/empty',
        method: 'POST',
        body: request,
        schema: ebookSchema,
        accessToken,
    });
}

/** What the file holds, read for an empty e-book; nothing is stored. */
export function previewEbookFile(
    id: string,
    file: File,
    accessToken: string,
): Promise<FileMetadataPreview> {
    const formData = new FormData();

    formData.set('file', file);

    return apiUpload({
        path: `/ebooks/${id}/file/preview`,
        formData,
        schema: fileMetadataPreviewSchema,
        accessToken,
    });
}

/** Attaches the file to an empty e-book, keeping what the user chose. */
export function attachEbookFile(
    id: string,
    file: File,
    choices: AttachFileChoices,
    accessToken: string,
): Promise<Ebook> {
    const formData = new FormData();

    formData.set('choices', JSON.stringify(choices));
    formData.set('file', file);

    return apiUpload({
        path: `/ebooks/${id}/file`,
        method: 'PUT',
        formData,
        schema: ebookSchema,
        accessToken,
    });
}

/**
 * Gives the e-book the image as its cover: written into its file, or kept
 * as it is by an empty e-book.
 */
export function changeEbookCover(
    id: string,
    image: File,
    placement: CoverPlacement,
    accessToken: string,
): Promise<Ebook> {
    const formData = new FormData();

    formData.set('placement', placement);
    formData.set('image', image);

    return apiUpload({
        path: `/ebooks/${id}/cover`,
        method: 'PUT',
        formData,
        schema: ebookSchema,
        accessToken,
    });
}

export function updateEbook(
    id: string,
    request: UpdateEbookRequest,
    accessToken: string,
): Promise<Ebook> {
    return apiRequest({
        path: `/ebooks/${id}`,
        method: 'PATCH',
        body: request,
        schema: ebookSchema,
        accessToken,
    });
}

/** Applies the same changes to several e-books at once. */
export function bulkEditEbooks(
    request: BulkEditRequest,
    accessToken: string,
): Promise<BulkEditResponse> {
    return apiRequest({
        path: '/ebooks',
        method: 'PATCH',
        body: request,
        schema: bulkEditResponseSchema,
        accessToken,
    });
}

export function deleteEbook(id: string, accessToken: string): Promise<void> {
    return apiRequest({
        path: `/ebooks/${id}`,
        method: 'DELETE',
        schema: z.void(),
        accessToken,
    });
}

export function deleteEbooks(
    request: DeleteManyRequest,
    accessToken: string,
): Promise<void> {
    return apiRequest({
        path: '/ebooks/delete',
        method: 'POST',
        body: request,
        schema: z.void(),
        accessToken,
    });
}

export function downloadEbook(
    id: string,
    accessToken: string,
): Promise<Downloaded> {
    return apiDownload({
        path: `/ebooks/${id}/download`,
        accessToken,
    });
}

/** The cover image read from the e-book's file; only when it has one. */
export async function getEbookCover(
    id: string,
    accessToken: string,
): Promise<Blob> {
    const downloaded = await apiDownload({
        path: `/ebooks/${id}/cover`,
        accessToken,
    });

    return downloaded.blob;
}

export function downloadEbooks(
    request: DownloadManyRequest,
    accessToken: string,
): Promise<Downloaded> {
    return apiDownload({
        path: '/ebooks/download',
        method: 'POST',
        body: request,
        accessToken,
    });
}

/** Hands a downloaded file to the browser's own save flow. */
export function triggerDownload(downloaded: Downloaded): void {
    const url = URL.createObjectURL(downloaded.blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = downloaded.filename;
    link.click();
    URL.revokeObjectURL(url);
}

function queryString(params: EbookListParams): string {
    const search = new URLSearchParams({
        page: String(params.page),
        pageSize: String(params.pageSize),
        sortBy: params.sortBy,
        sortDir: params.sortDir,
    });

    if (params.search !== undefined && params.search !== '') {
        search.set('search', params.search);
    }

    if (params.filters.length > 0) {
        search.set('filters', encodeFilters(params.filters));
    }

    return search.toString();
}
