import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
    apiErrorMessage,
    getDetail,
    getList,
    patchJson,
    postJson,
} from '@/services/api';
import type { ApiListMeta } from '@/services/api';
import type {
    CreateStaffPayload,
    StaffListParams,
    StaffUser,
    UpdateStaffPayload,
} from '@/types';

interface StaffState {
    items: StaffUser[];
    meta: ApiListMeta | null;
    loading: boolean;
    error: string | null;
}

function unwrap<T>(response: unknown): T {
    const envelope = response as { data?: T } | null;
    return envelope && envelope.data !== undefined ? envelope.data : (response as T);
}

export const useStaffStore = defineStore('staff', () => {
    const state = ref<StaffState>({
        items: [],
        meta: null,
        loading: false,
        error: null,
    });

    async function fetchStaff(params?: StaffListParams) {
        state.value.loading = true;
        state.value.error = null;
        try {
            const res = await getList<StaffUser>('/staff', params as Record<string, unknown> | undefined);
            state.value.items = Array.isArray(res.data) ? res.data : [];
            state.value.meta = res.meta ?? null;
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        } finally {
            state.value.loading = false;
        }
    }

    async function fetchStaffMember(staffId: string) {
        state.value.error = null;
        try {
            return await getDetail<StaffUser>(`/staff/${staffId}`);
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function createStaff(payload: CreateStaffPayload) {
        state.value.error = null;
        try {
            return unwrap<StaffUser>(await postJson('/staff', payload));
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function updateStaff(staffId: string, payload: UpdateStaffPayload) {
        state.value.error = null;
        try {
            return unwrap<StaffUser>(await patchJson(`/staff/${staffId}`, payload));
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function setStatus(staffId: string, action: 'deactivate' | 'reactivate') {
        state.value.error = null;
        try {
            return unwrap<StaffUser>(await postJson(`/staff/${staffId}/${action}`, {}));
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    return {
        items: computed(() => state.value.items),
        meta: computed(() => state.value.meta),
        loading: computed(() => state.value.loading),
        error: computed(() => state.value.error),
        fetchStaff,
        fetchStaffMember,
        createStaff,
        updateStaff,
        setStatus,
    };
});
