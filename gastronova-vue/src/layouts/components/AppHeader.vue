<script setup lang="ts">
// import Button from 'primevue/button';
import SidebarTrigger from 'primevue/sidebartrigger';
// import SidebarIcon from '@primeicons/vue/sidebar';
// import AppBreadcrumb from '@/layouts/components/AppBreadcrumb.vue';
// import GlobalSearch from '@/layouts/components/GlobalSearch.vue';
// import NotificationsMenu from '@/layouts/components/NotificationsMenu.vue';
// import UserMenu from '@/layouts/components/UserMenu.vue';
import { useAppStore } from '@/stores/app';

const appStore = useAppStore();
</script>

<template>
    <header class="app-header">
        <div class="app-header__inner">
            <div class="app-header__lead">
                <SidebarTrigger
                    rounded
                    text
                >
                    <!-- <SidebarIcon /> -->
                    <i class="pi pi-bars"></i>
                </SidebarTrigger>
                <!-- <SidebarTrigger as-child target="app-sidebar">
                    <Button
                        icon="pi pi-bars"
                        text
                        rounded
                        class="app-header__menu"
                        :aria-label="
                            appStore.sidebarOpen
                                ? 'Close navigation'
                                : 'Open navigation'
                        "
                    />
                </SidebarTrigger> -->
            </div>

            <div class="app-header__actions">
                <GlobalSearch />

                <Button
                    :icon="appStore.themeIcon"
                    text
                    rounded
                    class="header-icon-button"
                    :aria-label="
                        appStore.isDark
                            ? 'Switch to light theme'
                            : 'Switch to dark theme'
                    "
                    v-tooltip.bottom="
                        appStore.isDark ? 'Light mode' : 'Dark mode'
                    "
                    @click="appStore.toggleTheme"
                />

                <NotificationsMenu />
                <UserMenu />
            </div>
        </div>
    </header>
</template>
