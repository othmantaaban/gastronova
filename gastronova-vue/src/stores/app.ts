import { computed, ref, watch } from 'vue';
import { defineStore } from 'pinia';
import { useMediaQuery, useStorage } from '@vueuse/core';
import { appConfig } from '@/config/app';

export const useAppStore = defineStore('app', () => {
    const isDark = useStorage<boolean>(appConfig.storageKeys.theme, false);
    const desktopSidebarOpen = useStorage<boolean>(
        appConfig.storageKeys.sidebar,
        true,
    );
    const mobileSidebarOpen = ref(false);
    const isMobile = useMediaQuery('(max-width: 900px)');

    const sidebarOpen = computed({
        get: () =>
            isMobile.value ? mobileSidebarOpen.value : desktopSidebarOpen.value,
        set: (value: boolean) => {
            if (isMobile.value) {
                mobileSidebarOpen.value = value;
            } else {
                desktopSidebarOpen.value = value;
            }
        },
    });

    const sidebarCollapsed = computed({
        get: () => !desktopSidebarOpen.value,
        set: (value: boolean) => {
            desktopSidebarOpen.value = !value;
        },
    });

    const themeIcon = computed(() =>
        isDark.value ? 'pi pi-sun' : 'pi pi-moon',
    );

    function applyTheme() {
        document.documentElement.classList.toggle('app-dark', isDark.value);
    }

    function init() {
        applyTheme();
    }

    function toggleTheme() {
        isDark.value = !isDark.value;
    }

    function toggleSidebar() {
        desktopSidebarOpen.value = !desktopSidebarOpen.value;
    }

    function openMobileSidebar() {
        mobileSidebarOpen.value = true;
    }

    function closeMobileSidebar() {
        mobileSidebarOpen.value = false;
    }

    watch(isDark, applyTheme);
    watch(isMobile, (mobile) => {
        if (!mobile) {
            mobileSidebarOpen.value = false;
        }
    });

    return {
        isDark,
        isMobile,
        sidebarOpen,
        desktopSidebarOpen,
        sidebarCollapsed,
        mobileSidebarOpen,
        themeIcon,
        init,
        toggleTheme,
        toggleSidebar,
        openMobileSidebar,
        closeMobileSidebar,
    };
});
