import {
    type Category,
    type CategoryListResponse,
    categoryListResponseSchema,
    categorySchema,
    type CreateCategoryRequest,
    type CreateStatusRequest,
    type SetDefaultStatusRequest,
    type Status,
    type StatusListResponse,
    statusListResponseSchema,
    statusSchema,
    type UpdateCategoryRequest,
    type UpdateStatusRequest,
} from '@coorpus/rest-contract';
import { z } from 'zod';

import { apiRequest } from '../../lib/api';

export function listCategories(
    accessToken: string,
): Promise<CategoryListResponse> {
    return apiRequest({
        path: '/categories',
        schema: categoryListResponseSchema,
        accessToken,
    });
}

export function createCategory(
    request: CreateCategoryRequest,
    accessToken: string,
): Promise<Category> {
    return apiRequest({
        path: '/categories',
        method: 'POST',
        body: request,
        schema: categorySchema,
        accessToken,
    });
}

export function updateCategory(
    id: string,
    request: UpdateCategoryRequest,
    accessToken: string,
): Promise<Category> {
    return apiRequest({
        path: `/categories/${id}`,
        method: 'PATCH',
        body: request,
        schema: categorySchema,
        accessToken,
    });
}

export function deleteCategory(id: string, accessToken: string): Promise<void> {
    return apiRequest({
        path: `/categories/${id}`,
        method: 'DELETE',
        schema: z.void(),
        accessToken,
    });
}

export function listStatuses(accessToken: string): Promise<StatusListResponse> {
    return apiRequest({
        path: '/statuses',
        schema: statusListResponseSchema,
        accessToken,
    });
}

export function createStatus(
    request: CreateStatusRequest,
    accessToken: string,
): Promise<Status> {
    return apiRequest({
        path: '/statuses',
        method: 'POST',
        body: request,
        schema: statusSchema,
        accessToken,
    });
}

export function updateStatus(
    id: string,
    request: UpdateStatusRequest,
    accessToken: string,
): Promise<Status> {
    return apiRequest({
        path: `/statuses/${id}`,
        method: 'PATCH',
        body: request,
        schema: statusSchema,
        accessToken,
    });
}

export function deleteStatus(id: string, accessToken: string): Promise<void> {
    return apiRequest({
        path: `/statuses/${id}`,
        method: 'DELETE',
        schema: z.void(),
        accessToken,
    });
}

export function setDefaultStatus(
    request: SetDefaultStatusRequest,
    accessToken: string,
): Promise<StatusListResponse> {
    return apiRequest({
        path: '/statuses/default',
        method: 'PUT',
        body: request,
        schema: statusListResponseSchema,
        accessToken,
    });
}
