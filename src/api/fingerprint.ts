import request from './request';
import type { Fingerprint, PageResult } from '@/types/api';

export interface FingerprintCreateRequest {
    name: string;
    tags?: string[];
    path?: string[];
    dsl: string[];
}

export const listFingerprints = (params: any) => {
    return request.get<any, PageResult<Fingerprint>>('/fingerprints', { params });
};

export const getFingerprintDetail = (id: string) => {
    return request.get<any, Fingerprint>(`/fingerprints/${id}`);
};

export const createFingerprint = (data: FingerprintCreateRequest) => {
    return request.post<any, Fingerprint>('/fingerprints', data);
};

export const updateFingerprint = (id: string, data: Partial<Fingerprint>) => {
    return request.put<any, Fingerprint>(`/fingerprints/${id}`, data);
};

export const deleteFingerprint = (id: string) => {
    return request.delete(`/fingerprints/${id}`);
};

// Removed testFingerprint as it is not in swagger
