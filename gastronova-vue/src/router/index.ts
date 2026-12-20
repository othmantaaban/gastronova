import { createRouter, createWebHistory } from 'vue-router';
import { routes } from 'vue-router/auto-routes';
import { setupLayouts } from 'virtual:generated-layouts';
import { useAuthStore } from '@/stores/auth';
import { hasAuthorisations } from '@/utils/authorisation';

const routesWithLayouts = setupLayouts([...routes]);

const router = createRouter({
    history: createWebHistory(),
    routes: routesWithLayouts,
});

router.beforeEach(async (to, _from, next) => {
    const authStore = useAuthStore();
    const isAuthenticated = await authStore.isUserAuthenticated();
    const isAuthPage = to.path.startsWith('/auth');

    if (to.meta.requireGuest === true && isAuthenticated) {
        return next('/dashboard');
    }

    if (to.meta.requireAuth === true && !isAuthenticated) {
        return next('/auth/login');
    }

    if (to.meta.authorisations !== null && to.meta.authorisations !== undefined) {
        if (!isAuthenticated) {
            return next('/auth/login');
        }
        if (!hasAuthorisations(to.meta.authorisations, authStore.user)) {
            return next('/dashboard');
        }
    }

    if (isAuthPage && isAuthenticated) {
        return next('/dashboard');
    }
    if (!isAuthPage && !isAuthenticated) {
        return next('/auth/login');
    }
    return next();
});

export default router;