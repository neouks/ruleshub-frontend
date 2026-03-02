import request from './request';
import type { AxiosResponse } from 'axios';

export const importPocs = (formData: FormData) => {
    return request.post('/pocs/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    });
};

export const exportPocs = (ids: string[]) => {
    return request.post<any, AxiosResponse<Blob>>('/pocs/export', {
        ids,
    }, {
        responseType: 'blob',
    });
};

export const importFingerprints = (formData: FormData) => {
    return request.post('/fingerprints/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    });
};

export const exportFingerprints = (keyword?: string) => {
    return request.get<any, AxiosResponse<Blob>>('/fingerprints/export', {
        params: { keyword: keyword?.trim() || undefined },
        responseType: 'blob',
    });
};

export const exportDictionaries = (keyword?: string, category?: string) => {
    return request.get<any, AxiosResponse<Blob>>('/dictionaries/export', {
        params: {
            keyword: keyword?.trim() || undefined,
            category: category?.trim() || undefined,
        },
        responseType: 'blob'
    });
};
