import type { DirectiveBinding } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { hasAuthorisations } from '@/utils/authorisation';

type AutorisationValue = string | string[];

export const autorisation = {
    mounted(el: HTMLElement, binding: DirectiveBinding<AutorisationValue>) {
        const authStore = useAuthStore();
        const authorised = hasAuthorisations(
            binding.value,
            authStore.user,
        );

        if (!authorised && el.parentNode) {
            el.parentNode.removeChild(el);
        }
    },
};
