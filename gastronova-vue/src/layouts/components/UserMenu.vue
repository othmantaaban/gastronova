<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useConfirm } from 'primevue/useconfirm';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import type { MenuItem } from 'primevue/menuitem';

const appStore = useAppStore();
const authStore = useAuthStore();
const router = useRouter();
const confirm = useConfirm();
const menu = ref<any>(null);

const displayName = computed(() => {
    const u = authStore.user;
    if (!u) return 'Guest';
    const full = [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
    return full || u.email;
});

const initials = computed(() => {
    const parts = displayName.value.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return displayName.value.slice(0, 2).toUpperCase();
});

const roleLabel = computed(() => {
    const role = authStore.user?.role;
    return role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Account';
});

function toggle(event: Event) {
    menu.value?.toggle(event);
}

function confirmLogout() {
    confirm.require({
        message: 'Are you sure you want to sign out?',
        header: 'Confirm sign out',
        icon: 'pi pi-exclamation-triangle',
        rejectProps: {
            label: 'Cancel',
            severity: 'secondary',
            outlined: true,
        },
        acceptProps: {
            label: 'Sign out',
            severity: 'danger',
        },
        accept: async () => {
            await authStore.logout();
            await router.push('/auth/login');
        },
    });
}

const items = computed<MenuItem[]>(() => {
    const u = authStore.user;
    const headerItems: MenuItem[] = [];
    const staffItems: MenuItem[] =
        u?.role === 'admin'
            ? [
                  {
                      label: 'Staff accounts',
                      icon: 'pi pi-shield',
                      command: () => void router.push('/settings/staff'),
                  },
              ]
            : [];
    if (u?.email) {
        headerItems.push({ label: u.email, icon: 'pi pi-envelope', disabled: true });
    }
    if (u?.phone) {
        headerItems.push({ label: u.phone, icon: 'pi pi-phone', disabled: true });
    }
    if (headerItems.length) {
        headerItems.push({ separator: true });
    }

    return [
        ...headerItems,
        ...staffItems,
        {
            label: 'Profile',
            icon: 'pi pi-user',
            command: () => void router.push('/settings?tab=profile'),
        },
        {
            label: 'Security settings',
            icon: 'pi pi-sliders-h',
            command: () => void router.push('/settings?tab=security'),
        },
        {
            label: appStore.isDark ? 'Light mode' : 'Dark mode',
            icon: appStore.themeIcon,
            command: () => appStore.toggleTheme(),
        },
        {
            separator: true,
        },
        {
            label: 'Sign out',
            icon: 'pi pi-sign-out',
            class: 'user-menu-item--danger',
            command: () => confirmLogout(),
        },
    ];
});
</script>

<template>
    <div class="user-menu">
        <button
            type="button"
            class="user-trigger"
            aria-label="Open account menu"
            @click="toggle"
        >
            <Avatar
                :label="initials"
                shape="circle"
                class="user-trigger__avatar"
            />
            <span class="user-trigger__copy">
                <span class="user-trigger__name">{{ displayName }}</span>
                <span class="user-trigger__role">
                    {{ roleLabel }}
                </span>
            </span>
            <i class="pi pi-angle-down user-trigger__chevron" aria-hidden="true" />
        </button>

        <Menu
            ref="menu"
            :model="items"
            popup
            :pt="{ root: { class: 'app-menu user-menu-popup' } }"
        />
    </div>
</template>
