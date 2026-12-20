import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
    getList,
    getDetail,
    postJson,
    patchJson,
    apiErrorMessage,
} from '@/services/api';
import type { Client, ClientDetail, ClientOrder } from '@/types';

interface ClientsState {
    items: Client[];
    meta: any;
    loading: boolean;
    error: string | null;
}

export const useClientStore = defineStore('client', () => {
    const state = ref<ClientsState>({
        items: [],
        meta: null,
        loading: false,
        error: null,
    });

    async function fetchClients(params?: Record<string, unknown>) {
        state.value.loading = true;
        state.value.error = null;
        try {
            const res = await getList<Client>('/clients', params);
            state.value.items = Array.isArray(res.data) ? res.data : [];
            state.value.meta = res.meta ?? null;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        } finally {
            state.value.loading = false;
        }
    }

    async function createClient(body: Record<string, unknown>) {
        state.value.error = null;
        try {
            const res = await postJson('/clients', body);
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function fetchClient(clientId: string) {
        state.value.error = null;
        try {
            return await getDetail<ClientDetail>(`/clients/${clientId}`);
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function updateClient(clientId: string, body: Record<string, unknown>) {
        state.value.error = null;
        try {
            const res = await patchJson(`/clients/${clientId}`, body);
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function fetchClientOrders(clientId: string) {
        state.value.error = null;
        try {
            const res = await getList<ClientOrder>(`/clients/${clientId}/orders`);
            return Array.isArray(res.data) ? res.data : [];
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function setClientStatus(clientId: string, action: 'deactivate' | 'reactivate') {
        state.value.error = null;
        try {
            await postJson(`/clients/${clientId}/${action}`, {});
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    return {
        items: computed(() => state.value.items),
        meta: computed(() => state.value.meta),
        loading: computed(() => state.value.loading),
        error: computed(() => state.value.error),
        fetchClients,
        createClient,
        fetchClient,
        updateClient,
        fetchClientOrders,
        setClientStatus,
    };
});
