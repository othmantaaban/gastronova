<script setup lang="ts">
import { APP_NAME, appConfig } from '@/config/app';
import { useAppStore } from '@/stores/app';
import { RouterLink } from 'vue-router';
import SidebarBackdrop from 'primevue/sidebarbackdrop';
import Sidebar from 'primevue/sidebar';
import SidebarSpacer from 'primevue/sidebarspacer';
import SidebarAside from 'primevue/sidebaraside';
import SidebarPanel from 'primevue/sidebarpanel';
import SidebarHeader from 'primevue/sidebarheader';
import SidebarMenu from 'primevue/sidebarmenu';
import SidebarMenuItem from 'primevue/sidebarmenuitem';
import { navigation } from '@/config/navigation';
import { hasAuthorisations } from '@/utils/authorisation';
import { useAuthStore } from '@/stores/auth';
import SidebarContent from 'primevue/sidebarcontent';
import SidebarGroup from 'primevue/sidebargroup';
import SidebarGroupLabel from 'primevue/sidebargrouplabel';
import SidebarGroupContent from 'primevue/sidebargroupcontent';
import SidebarMenuButton from 'primevue/sidebarmenubutton';
import SidebarMenuBadge from 'primevue/sidebarmenubadge';
import SidebarMenuSub from 'primevue/sidebarmenusub';
import SidebarMenuSubItem from 'primevue/sidebarmenusubitem';
import SidebarRail from 'primevue/sidebarrail';

const appStore = useAppStore();
const authStore = useAuthStore();

const groups = computed(() =>
    navigation
        .map((group) => ({
            ...group,
            items: group.items.filter(
                (item) => !item.permission || hasAuthorisations(item.permission, authStore.user),
            ),
        }))
        .filter((group) => group.items.length > 0),
);

const route = useRoute()

const isActive = (item: any) => {
    const hrefPath = (href: string) => href.split('?')[0];
    return hrefPath(item.href) === route.path || !!item.subItems?.some((sub: any) => hrefPath(sub.href) === route.path)
}


</script>

<template>
    <SidebarBackdrop v-if="appStore.isMobile && appStore.sidebarOpen" class="absolute!" />
    <Sidebar
        id="app-sidebar"
        :variant="appStore.isMobile ? 'sidebar' : 'inset'"
        :collapsible="appStore.isMobile ? 'offcanvas' : 'icon'"
        side="left"
        :overlay="appStore.isMobile"
        v-model:open="appStore.sidebarOpen"
        width="var(--app-sidebar-width)"
        icon-width="var(--app-sidebar-collapsed)"
    >
        <SidebarSpacer />
        <SidebarAside>
            <SidebarPanel>
                <SidebarHeader>
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <!-- <FactorySwitcher /> -->
                             <!-- Gastronova equipements -->
                            <img class="sidebar-app-logo" :src="appStore.isDark && appConfig?.logoDark ? appConfig.logoDark : appConfig.logo" />
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarHeader>
                <SidebarContent>
                    <SidebarGroup v-for="group in groups" :key="group.label">
                        <SidebarGroupLabel>{{ group.label }}</SidebarGroupLabel>
                        <SidebarGroupContent>
                            <SidebarMenu>
                                <SidebarMenuItem 
                                    v-for="item in group.items" 
                                    :key="item.label" 
                                    :collapsible="!!item.subItems" 
                                    :defaultOpen="item.subItems ? item.subItems.some((s) => isActive(s)) : undefined"
                                >
                                    <SidebarMenuButton
                                        :as="!!item.subItems ? 'button' : RouterLink" 
                                        :to="item.href"
                                        :is-active="isActive(item)"
                                    >
                                        <i :class="item.icon" aria-hidden="true" />
                                        <span>{{ item.label }}</span>
                                        <i
                                            v-if="item.subItems"
                                            class="pi pi-chevron-down ml-auto transition-transform duration-200"
                                            aria-hidden="true"
                                        />
                                    </SidebarMenuButton>
                                    <SidebarMenuBadge v-if="item.badge">{{ item.badge }}</SidebarMenuBadge>
                                    <SidebarMenuSub v-if="item.subItems">
                                        <SidebarMenuSubItem 
                                            v-for="sub in item.subItems" 
                                            :key="sub.label"
                                            :as="RouterLink" 
                                            :to="sub.href"
                                            :is-active="isActive(sub)"
                                        >
                                            <i :class="sub.icon" aria-hidden="true" />
                                            <span>{{ sub.label }}</span>
                                            <!-- <SidebarMenuSubButton
                                            >
                                            </SidebarMenuSubButton> -->
                                        </SidebarMenuSubItem>
                                    </SidebarMenuSub>
                                </SidebarMenuItem>
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>
                </SidebarContent>
                <SidebarRail />
            </SidebarPanel>
        </SidebarAside>
    </Sidebar>
</template>
