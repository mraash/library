import {
    type StorageUsageResponse,
    storageUsageResponseSchema,
} from '@coorpus/rest-contract';

import { apiRequest } from '../../lib/api';

export function fetchStorageUsage(
    accessToken: string,
): Promise<StorageUsageResponse> {
    return apiRequest({
        path: '/storage-usage',
        schema: storageUsageResponseSchema,
        accessToken,
    });
}
