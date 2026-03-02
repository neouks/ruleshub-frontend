import request from './request';
import type { POC, PageResult } from '@/types/api';

export const listPocs = (params: any) => {
    return request.get<any, PageResult<POC>>('/pocs', { params });
};

export const listPocCategories = (keyword?: string) => {
    return request.get('/pocs/categories', {
        params: {
            keyword: keyword?.trim() || undefined,
        },
    });
};

export const createPocCategory = (path: string) => {
    return request.post('/pocs/categories', {
        path: path.trim(),
    });
};

export const updatePocCategory = (oldPath: string, newPath: string) => {
    return request.put('/pocs/categories', {
        old_path: oldPath.trim(),
        new_path: newPath.trim(),
    });
};

export const deletePocCategory = (path: string) => {
    return request.delete('/pocs/categories', {
        params: {
            path: path.trim(),
        },
    });
};

export const getPocDetail = (id: string) => {
    return request.get<any, POC>(`/pocs/${id}`);
};

export const createPoc = (content: string, category?: string) => {
    return request.post<any, POC>('/pocs', {
        content,
        category: category?.trim() || undefined,
    });
};

export const updatePoc = (id: string, content: string) => {
    return request.put<any, POC>(`/pocs/${id}`, { content });
};

export const deletePoc = (id: string) => {
    return request.delete(`/pocs/${id}`);
};

export const testPoc = (poc_id: string, target: string) => {
    // Swagger return example has { result: string }
    return request.post<any, { result: string }>('/pocs/test', { poc_id, target });
};
