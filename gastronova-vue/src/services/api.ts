import axios from 'axios';

export interface ApiListMeta {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
    [key: string]: unknown;
}

export interface ApiListResponse<T> {
    data: T[] | T;
    meta: ApiListMeta;
}

export interface ApiDetailResponse<T> {
    data: T;
}

export function apiErrorMessage(error: unknown): string {
    if (!error || typeof error !== 'object') {
        return 'An unexpected error occurred';
    }
    const err = error as Record<string, unknown>;
    const response = err.response;
    if (response && typeof response === 'object') {
        const data = (response as Record<string, unknown>).data;
        if (data && typeof data === 'object') {
            const apiError = (data as Record<string, unknown>).error;
            if (apiError && typeof apiError === 'object') {
                const message = (apiError as Record<string, unknown>).message;
                if (typeof message === 'string') {
                    return message;
                }
            }
        }
    }
    const message = err.message;
    return typeof message === 'string' ? message : 'An unexpected error occurred';
}

export function isNotAllowed(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
        return false;
    }
    const err = error as Record<string, unknown>;
    const response = err.response;
    if (response && typeof response === 'object') {
        const data = (response as Record<string, unknown>).data;
        if (data && typeof data === 'object') {
            const apiError = (data as Record<string, unknown>).error;
            if (apiError && typeof apiError === 'object') {
                const code = (apiError as Record<string, unknown>).code;
                return code === 'NOT_ALLOWED';
            }
        }
    }
    return false;
}

export function isConflict(error: unknown): boolean {
    return apiErrorCode(error) === 'CONFLICT';
}

export function isNotFound(error: unknown): boolean {
    return apiErrorCode(error) === 'NOT_FOUND'
        || apiErrorCode(error) === 'ROUTE_NOT_FOUND'
        || apiErrorStatus(error) === 404;
}

function apiErrorCode(error: unknown): string | undefined {
    if (!error || typeof error !== 'object') return undefined;
    const response = (error as Record<string, unknown>).response;
    if (!response || typeof response !== 'object') return undefined;
    const data = (response as Record<string, unknown>).data;
    if (!data || typeof data !== 'object') return undefined;
    const apiError = (data as Record<string, unknown>).error;
    if (!apiError || typeof apiError !== 'object') return undefined;
    const code = (apiError as Record<string, unknown>).code;
    return typeof code === 'string' ? code : undefined;
}

function apiErrorStatus(error: unknown): number | undefined {
    if (!error || typeof error !== 'object') return undefined;
    const response = (error as Record<string, unknown>).response;
    if (!response || typeof response !== 'object') return undefined;
    const status = (response as Record<string, unknown>).status;
    return typeof status === 'number' ? status : undefined;
}

export interface ApiFieldDetail {
    path: string;
    message: string;
}

export function apiErrorDetails(error: unknown): ApiFieldDetail[] {
    if (!error || typeof error !== 'object') return [];
    const response = (error as Record<string, unknown>).response;
    if (!response || typeof response !== 'object') return [];
    const data = (response as Record<string, unknown>).data;
    if (!data || typeof data !== 'object') return [];
    const apiError = (data as Record<string, unknown>).error;
    if (!apiError || typeof apiError !== 'object') return [];
    const details = (apiError as Record<string, unknown>).details;
    if (!Array.isArray(details)) return [];
    return details
        .filter((d): d is Record<string, unknown> => !!d && typeof d === 'object')
        .map((d) => ({
            path: String(d.path ?? ''),
            message: String(d.message ?? 'Invalid value'),
        }))
        .filter((d) => d.path.length > 0);
}

export function apiErrorsByPath(error: unknown): Record<string, string> {
    const result: Record<string, string> = {};
    for (const detail of apiErrorDetails(error)) {
        result[detail.path] = result[detail.path]
            ? `${result[detail.path]} ${detail.message}`
            : detail.message;
    }
    return result;
}

export async function getList<T>(url: string, params?: Record<string, unknown>) {
    const { data } = await axios.get<ApiListResponse<T>>(url, { params });
    return data;
}

export async function getDetail<T>(url: string, params?: Record<string, unknown>) {
    const { data } = await axios.get<ApiDetailResponse<T>>(url, { params });
    return data.data;
}

export async function postJson(url: string, body: unknown) {
    const { data } = await axios.post(url, body);
    return data;
}

export async function postForm(url: string, body: FormData) {
    const { data } = await axios.post(url, body, {
        headers: { 'Content-Type': undefined },
    });
    return data;
}

export async function patchJson(url: string, body: unknown) {
    const { data } = await axios.patch(url, body);
    return data;
}

export async function putJson(url: string, body: unknown) {
    const { data } = await axios.put(url, body);
    return data;
}

export async function del(url: string) {
    const { data } = await axios.delete(url);
    return data;
}
