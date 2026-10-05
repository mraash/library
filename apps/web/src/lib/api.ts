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

export interface ApiRequest<T> {
    readonly path: string;
    readonly method?: 'GET' | 'POST';
    readonly body?: unknown;
    readonly schema: ZodType<T>;
    readonly accessToken?: string | undefined;
}

export async function apiRequest<T>(request: ApiRequest<T>): Promise<T> {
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

    const payload: unknown =
        response.status === NO_CONTENT ? undefined : await response.json();

    return request.schema.parse(payload);
}

async function readErrorMessage(response: Response): Promise<string> {
    const fallback = `Request failed with status ${String(response.status)}`;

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
