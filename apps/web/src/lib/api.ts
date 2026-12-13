import { t } from '@lingui/core/macro';
import { z, type ZodType } from 'zod';

import { config } from './config';

const NO_CONTENT = 204;

const errorBodySchema = z.object({
    message: z.union([z.string(), z.array(z.string())]),
});

export class ApiError extends Error {
    public readonly status: number;

    public constructor(status: number, message: string) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
    }
}

type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiRequest<T> {
    readonly path: string;
    readonly method?: ApiMethod;
    readonly body?: unknown;
    readonly schema: ZodType<T>;
    readonly accessToken?: string | undefined;
}

export async function apiRequest<T>(request: ApiRequest<T>): Promise<T> {
    const response = await jsonFetch(request);

    const payload: unknown =
        response.status === NO_CONTENT ? undefined : await response.json();

    return request.schema.parse(payload);
}

export interface ApiUpload<T> {
    readonly path: string;
    /** POST unless given. */
    readonly method?: 'POST' | 'PUT';
    readonly formData: FormData;
    readonly schema: ZodType<T>;
    readonly accessToken?: string | undefined;
}

/** Like apiRequest, but for a multipart body; the browser sets the boundary. */
export async function apiUpload<T>(request: ApiUpload<T>): Promise<T> {
    const response = await fetch(`${config.apiUrl}${request.path}`, {
        method: request.method ?? 'POST',
        headers: {
            ...(request.accessToken === undefined
                ? {}
                : { authorization: `Bearer ${request.accessToken}` }),
        },
        body: request.formData,
    });

    if (!response.ok) {
        throw new ApiError(response.status, await readErrorMessage(response));
    }

    return request.schema.parse(await response.json());
}

export interface ApiDownload {
    readonly path: string;
    readonly method?: ApiMethod;
    readonly body?: unknown;
    readonly accessToken?: string | undefined;
}

export interface Downloaded {
    readonly blob: Blob;
    readonly filename: string;
}

const DEFAULT_DOWNLOAD_FILENAME = 'download';
const FILENAME_PATTERN = /filename="([^"]+)"/;
const UTF8_FILENAME_PATTERN = /filename\*=UTF-8''([^;]+)/i;

/** Like apiRequest, but for a binary response the browser should save. */
export async function apiDownload(request: ApiDownload): Promise<Downloaded> {
    const response = await jsonFetch(request);

    return {
        blob: await response.blob(),
        filename: filenameFrom(response),
    };
}

async function jsonFetch(
    request: Pick<
        ApiRequest<unknown>,
        'accessToken' | 'body' | 'method' | 'path'
    >,
): Promise<Response> {
    const response = await fetch(`${config.apiUrl}${request.path}`, {
        method: request.method ?? 'GET',
        headers: {
            ...(request.body === undefined
                ? {}
                : { 'content-type': 'application/json' }),
            ...(request.accessToken === undefined
                ? {}
                : { authorization: `Bearer ${request.accessToken}` }),
        },
        ...(request.body === undefined
            ? {}
            : { body: JSON.stringify(request.body) }),
    });

    if (!response.ok) {
        throw new ApiError(response.status, await readErrorMessage(response));
    }

    return response;
}

/** Prefers the exact UTF-8 name (RFC 6266) over the ASCII fallback. */
function filenameFrom(response: Response): string {
    const disposition = response.headers.get('content-disposition') ?? '';
    const encoded = UTF8_FILENAME_PATTERN.exec(disposition)?.[1];

    if (encoded !== undefined) {
        return decodeURIComponent(encoded);
    }

    return FILENAME_PATTERN.exec(disposition)?.[1] ?? DEFAULT_DOWNLOAD_FILENAME;
}

async function readErrorMessage(response: Response): Promise<string> {
    const status = String(response.status);
    const fallback = t({
        id: 'api.requestFailed',
        message: `Request failed with status ${status}`,
    });

    let body: unknown;

    try {
        body = await response.json();
    } catch {
        return fallback;
    }

    const parsed = errorBodySchema.safeParse(body);

    if (!parsed.success) {
        return fallback;
    }

    return Array.isArray(parsed.data.message)
        ? parsed.data.message.join('. ')
        : parsed.data.message;
}
