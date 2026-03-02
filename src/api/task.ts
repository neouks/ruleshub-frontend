import request from './request';
import type { TaskRequest, TaskResponse, TaskDetail } from '@/types/api';

// No list endpoint in swagger.yaml
// export const listTasks = (params: any) => {
//     return request.get('/tasks', { params });
// };

export const getTaskDetail = (id: string) => {
    return request.get<any, TaskDetail>(`/scans/${id}`);
};

export const createTask = (data: TaskRequest) => {
    return request.post<any, TaskResponse>('/scans', data);
};

