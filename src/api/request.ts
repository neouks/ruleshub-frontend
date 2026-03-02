import axios, { type InternalAxiosRequestConfig, type AxiosResponse } from 'axios';
import { message } from 'ant-design-vue';
import { useUserStore } from '@/store/user';

const service = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8081/api/v1',
    timeout: 10000,
});

// Request Interceptor
service.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response Interceptor
service.interceptors.response.use(
    (response: AxiosResponse) => {
        const responseType = response.config.responseType;
        if (responseType === 'blob' || responseType === 'arraybuffer') {
            return response;
        }
        const res = response.data;
        if (res.code !== 200 && res.code !== 201) {
            message.error(res.msg || 'Error occurred');
            // This 401 handling is for custom API codes, not HTTP status codes
            if (res.code === 401) {
                localStorage.removeItem('token');
                window.location.href = '/login';
            }
            return Promise.reject(new Error(res.msg || 'Error'));
        }
        return res;
    },
    (error) => {
        const { response } = error;
        if (response) {
            // const { status, data } = response; // data and status are now accessed within the switch
            switch (response.status) {
                case 401:
                    // Unauthorized - redirect to login if not already there or not a login request
                    if (!window.location.hash.includes('/login') && !error.config.url?.endsWith('/login')) {
                        const userStore = useUserStore();
                        userStore.clearToken();
                        message.error('会话已过期，请重新登录');
                        window.location.href = '#/login';
                    } else if (error.config.url?.endsWith('/login')) {
                        // If it's a login request and it fails with 401, show the specific error message
                        message.error(response.data?.msg || 'Login failed. Please check your credentials.');
                    }
                    break;
                case 403:
                    message.error('Access denied');
                    break;
                case 404:
                    message.error('Requested resource not found');
                    break;
                case 500:
                    message.error('Internal server error');
                    break;
                default:
                    message.error(response.data?.msg || `An error occurred with status ${response.status}`);
            }
        } else {
            message.error('Network Error or Timeout');
        }
        return Promise.reject(error);
    }
);

export default service;
