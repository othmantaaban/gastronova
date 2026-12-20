import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { useStorage } from '@vueuse/core';
import axios from 'axios';
import { appConfig } from '@/config/app';
import type { AuthToken, AuthUser, LoginCredentials } from '@/types';

const REFRESH_LEAD_TIME_MS = 60_000;

export const useAuthStore = defineStore('auth', () => {
    const accessToken = useStorage<string | null>(
        appConfig.storageKeys.authAccessToken,
        null,
    );
    const refreshToken = useStorage<string | null>(
        appConfig.storageKeys.authRefreshToken,
        null,
    );
    const user = useStorage<AuthUser | null>(
        appConfig.storageKeys.authUser,
        null,
    );
    const expiresAt = useStorage<number | null>(
        appConfig.storageKeys.authExpiresAt,
        null,
    );
    const isSessionVerified = ref(false);
    const refreshTimer = ref<ReturnType<typeof setTimeout> | null>(null);
    let refreshPromise: Promise<void> | null = null;

    const isAuthenticated = computed(
        () =>
            !!accessToken.value &&
            !!expiresAt.value &&
            Date.now() < expiresAt.value,
    );

    async function isUserAuthenticated(): Promise<boolean> {
        if (isAuthenticated.value && isSessionVerified.value) {
            return true;
        }

        if (!accessToken.value) {
            isSessionVerified.value = false;
            return false;
        }

        try {
            await fetchMe();
            isSessionVerified.value = true;
            return true;
        } catch {
            clearSession();
            return false;
        }
    }

    function clearTimer() {
        if (refreshTimer.value !== null) {
            clearTimeout(refreshTimer.value);
            refreshTimer.value = null;
        }
    }

    function startTimer() {
        clearTimer();
        if (!expiresAt.value) {
            return;
        }
        const delay = expiresAt.value - Date.now() - REFRESH_LEAD_TIME_MS;
        if (delay > 0) {
            refreshTimer.value = setTimeout(() => {
                void refresh();
            }, delay);
        } else {
            void refresh();
        }
    }

    function setSession(tokens: AuthToken, authUser: AuthUser) {
        accessToken.value = tokens.access_token;
        refreshToken.value = tokens.refresh_token;
        user.value = authUser;
        expiresAt.value = Date.now() + tokens.expires_in * 1000;
        startTimer();
    }

    function clearSession() {
        clearTimer();
        accessToken.value = null;
        refreshToken.value = null;
        user.value = null;
        expiresAt.value = null;
        refreshPromise = null;
    }

    async function login(credentials: LoginCredentials) {
        const { data } = await axios.post<
            { data: { user: AuthUser; tokens: AuthToken } }
        >('/auth/login', credentials);
        const apiData = data.data;
        setSession(apiData.tokens, apiData.user);
        return apiData.user;
    }

    async function refresh() {
        if (!refreshToken.value) {
            clearSession();
            throw new Error('No refresh token available');
        }
        if (refreshPromise !== null) {
            return refreshPromise;
        }
        refreshPromise = (async () => {
            try {
                const { data } = await axios.post<{ data: AuthToken }>(
                    '/auth/refresh',
                    { refresh_token: refreshToken.value },
                );
                setSession(data.data, user.value!);
            } catch (error) {
                clearSession();
                throw error;
            } finally {
                refreshPromise = null;
            }
        })();
        return refreshPromise;
    }

    async function fetchMe() {
        const { data } = await axios.get<{ data: AuthUser }>('/auth/me');
        user.value = data.data;
        return data.data;
    }

    async function logout() {
        const token = refreshToken.value;
        try {
            if (token) {
                await axios.post('/auth/logout', { refresh_token: token });
            }
        } finally {
            clearSession();
        }
    }

    if (accessToken.value && refreshToken.value && expiresAt.value) {
        startTimer();
    }

    return {
        accessToken,
        refreshToken,
        user,
        expiresAt,
        isAuthenticated,
        login,
        refresh,
        fetchMe,
        logout,
        isUserAuthenticated
    };
});
