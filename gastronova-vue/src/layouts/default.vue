<script setup lang="ts">
import Toast from 'primevue/toast';
import { useAppStore } from '@/stores/app';
import SidebarMain from 'primevue/sidebarmain';
import SidebarLayout from 'primevue/sidebarlayout';
import ConfirmDialog from 'primevue/confirmdialog';

const appStore = useAppStore();
</script>

<template>
    <SidebarLayout
        class="app-shell"
        :class="{
            'is-collapsed': appStore.sidebarCollapsed,
            'is-mobile': appStore.isMobile,
        }"
    >
        <AppSidebar />

        <SidebarMain ref="mainEl" class="app-main">
            <AppHeader />
            <main class="app-content">
                <!-- <RouterView /> -->
                <RouterView v-slot="{ Component, route }">
                    <Transition
                        mode="out-in"
                        enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
                        enter-from-class="opacity-0 translate-y-2"
                        enter-to-class="opacity-100 translate-y-0"
                        leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
                        leave-from-class="opacity-100 translate-y-0"
                        leave-to-class="opacity-0 -translate-y-1"
                    >
                        <component :is="Component" :key="route.path" />
                    </Transition>
                </RouterView>
            </main>
        </SidebarMain>

        <Toast position="top-right" />
        <ConfirmDialog />
    </SidebarLayout>
</template>
