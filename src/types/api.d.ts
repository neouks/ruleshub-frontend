export interface BaseResponse<T = any> {
    code: number;
    msg: string;
    data: T;
}

export interface LoginRequest {
    username: string;
    password: string;
}

export interface LoginResponse {
    token: string;
}

export interface DashboardStats {
    poc_count: number;
    fingerprint_count: number;
    dictionary_count: number;
    poc_tag_stats?: PocTagStat[];
    poc_severity_stats?: PocSeverityStat[];
    new_pocs_last_7_days?: number;
    new_fingerprints_last_7_days?: number;
}

export interface PocTagStat {
    tag: string;
    count: number;
}

export interface PocSeverityStat {
    severity: string;
    count: number;
}

export interface TaskRequest {
    type: 'poc' | 'fingerprint';
    rule_id: string;
    target: string;
}

export interface TaskResponse {
    task_id: string;
    status: string;
}

export interface TaskDetail {
    id: string;
    type: string;
    target: string;
    rule_id: string;
    status: string;
    result: string;
    error: string;
    created_at: string;
    updated_at: string;
}

export interface POCInfo {
    name: string;
    author?: string;
    severity?: string;
    description?: string;
    tags?: string[];
    reference?: string[];
}

export interface POC {
    id: string;
    template_id: string;
    info: POCInfo;
    raw_content: string;
    created_at: string;
    updated_at: string;
}

export interface Fingerprint {
    id: string;
    name: string;
    tags?: string[];
    path?: string;
    dsl: string[];
    created_at: string;
    updated_at: string;
}

export interface Dictionary {
    id: string;
    name: string;
    category?: string;
    type?: string;
    description?: string;
    content?: string[];
    content_text?: string;
    count?: number;
    created_at?: string;
    updated_at: string;
}

export interface PageResult<T> {
    items: T[]; // Changed from data to items to match API
    page: number;
    page_size: number;
    total: number;
}
