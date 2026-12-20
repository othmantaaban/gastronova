import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { apiErrorMessage, getDetail, patchJson, putJson } from '@/services/api';
import { useAuthStore } from '@/stores/auth';
import type {
    AccountProfile,
    ChangePasswordPayload,
    UpdateAccountPayload,
} from '@/types';

interface AccountState {
    profile: AccountProfile | null;
    loading: boolean;
    saving: boolean;
    error: string | null;
}

function unwrap<T>(response: unknown): T {
    const envelope = response as { data?: T } | null;
    return envelope && envelope.data !== undefined ? envelope.data : (response as T);
}

export const useAccountStore = defineStore('account', () => {
    const authStore = useAuthStore();
    const state = ref<AccountState>({
        profile: null,
        loading: false,
        saving: false,
        error: null,
    });

    async function fetchProfile() {
        state.value.loading = true;
        state.value.error = null;
        try {
            state.value.profile = await getDetail<AccountProfile>('/account/me');
            return state.value.profile;
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        } finally {
            state.value.loading = false;
        }
    }

    async function updateProfile(payload: UpdateAccountPayload) {
        state.value.saving = true;
        state.value.error = null;
        try {
            state.value.profile = unwrap<AccountProfile>(await patchJson('/account/me', payload));
            await authStore.fetchMe();
            return state.value.profile;
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        } finally {
            state.value.saving = false;
        }
    }

    async function changePassword(payload: ChangePasswordPayload) {
        state.value.saving = true;
        state.value.error = null;
        try {
            const response = unwrap<{ message: string }>(await putJson('/account/password', payload));
            return response.message;
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        } finally {
            state.value.saving = false;
        }
    }

    return {
        profile: computed(() => state.value.profile),
        loading: computed(() => state.value.loading),
        saving: computed(() => state.value.saving),
        error: computed(() => state.value.error),
        fetchProfile,
        updateProfile,
        changePassword,
    };
});
