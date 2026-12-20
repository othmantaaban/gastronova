import axios from 'axios';
import router from '@/router';
import { useAuthStore } from '@/stores/auth';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:9000/api';
const AUTH_ENDPOINTS = ['/auth/login', '/auth/refresh', '/auth/logout'];

axios.defaults.baseURL = API_BASE;
axios.defaults.headers.common['Content-Type'] = 'application/json';

axios.interceptors.request.use((config) => {
    const store = useAuthStore();
    if (store.accessToken) {
        config.headers.Authorization = `Bearer ${store.accessToken}`;
    }
    return config;
});

axios.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config as any & {
            _retry?: boolean;
        };
        if (!originalRequest) {
            return Promise.reject(error);
        }
        const url = originalRequest.url || '';
        if (AUTH_ENDPOINTS.some((path) => url.includes(path))) {
            return Promise.reject(error);
        }
        if (error.response?.status === 401 && !originalRequest._retry) {
            const store = useAuthStore();
            originalRequest._retry = true;
            try {
                await store.refresh();
                return axios(originalRequest);
            } catch (refreshError) {
                if (router.currentRoute.value.path !== '/auth/login') {
                    void router.push('/auth/login');
                }
                return Promise.reject(refreshError);
            }
        }
        return Promise.reject(error);
    },
);
