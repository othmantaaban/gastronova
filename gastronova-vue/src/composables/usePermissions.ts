import { useAuthStore } from '@/stores/auth';
import { hasAuthorisations } from '@/utils/authorisation';

export function usePermissions() {
    const authStore = useAuthStore();

    return {
        hasAuthorisations: (required: string | string[] | null | undefined) =>
            hasAuthorisations(required, authStore.user),
        user: authStore.user,
        isAuthenticated: authStore.isAuthenticated,
    };
}
