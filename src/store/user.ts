import { defineStore } from 'pinia';

export const useUserStore = defineStore('user', {
    state: () => ({
        token: localStorage.getItem('token') || '',
        userInfo: null,
    }),
    actions: {
        setToken(token: string) {
            this.token = token;
            localStorage.setItem('token', token);
        },
        clearToken() {
            this.token = '';
            localStorage.removeItem('token');
        },
        setUserInfo(info: any) {
            this.userInfo = info;
        },
        async login(loginForm: any) {
            try {
                // Dynamic import to avoid circular dependency if any, though regular import is fine here
                const { login } = await import('@/api/auth');
                const res = await login(loginForm);
                // @ts-ignore - response interceptor returns data directly
                const token = res.token;
                this.setToken(token);
                return res;
            } catch (error) {
                return Promise.reject(error);
            }
        },
    },
});
