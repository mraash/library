import type { ZodType } from 'zod';

import { config } from './config';

export async function apiRequest<T>(
    path: string,
    schema: ZodType<T>,
): Promise<T> {
    const response = await fetch(`${config.apiUrl}${path}`);

    if (!response.ok) {
        throw new Error(
            `Request to ${path} failed with status ${String(response.status)}`,
        );
    }

    return schema.parse(await response.json());
}
