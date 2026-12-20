import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
    getList,
    getDetail,
    postJson,
    putJson,
    del,
    apiErrorMessage,
} from '@/services/api';
import type { Mould } from '@/types';

interface MouldsState {
    items: Mould[];
    meta: any;
    loading: boolean;
    error: string | null;
}

export const useMouldStore = defineStore('mould', () => {
    const state = ref<MouldsState>({
        items: [],
        meta: null,
        loading: false,
        error: null,
    });

    async function fetchMoulds(params?: Record<string, unknown>) {
        state.value.loading = true;
        state.value.error = null;
        try {
            const res = await getList<Mould>('/moulds', params);
            state.value.items = Array.isArray(res.data) ? res.data : [];
            state.value.meta = res.meta ?? null;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        } finally {
            state.value.loading = false;
        }
    }

    async function fetchMould(productId: string) {
        state.value.error = null;
        try {
            return await getDetail<Mould>(`/moulds/${productId}`);
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function createMould(body: Record<string, unknown>) {
        state.value.error = null;
        try {
            const res = await postJson('/moulds', body);
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function setCompatibility(productId: string, machineIds: string[]) {
        state.value.error = null;
        try {
            const res = await putJson(`/moulds/${productId}/compatibility`, {
                machine_ids: machineIds,
            });
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function deleteMould(productId: string) {
        state.value.error = null;
        try {
            await del(`/moulds/${productId}`);
            state.value.items = state.value.items.filter((m) => m.id !== productId);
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
        fetchMoulds,
        fetchMould,
        createMould,
        setCompatibility,
        deleteMould,
    };
});
