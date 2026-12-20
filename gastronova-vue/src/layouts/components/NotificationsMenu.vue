<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { severityFor } from '@/constants/statuses';
// import { formatRelativeTime } from '@/utils/formatters';
import type { AppNotification } from '@/types';
import { useNotifications } from '@/composables/useNotifications';
import Popover from 'primevue/popover';

const {
    notifications,
    unreadCount,
    hasUnread,
    markAsRead,
    markAllAsRead,
} = useNotifications();

const router = useRouter();
const popover = ref<InstanceType<typeof Popover> | null>(null);

function toggle(event: Event) {
    popover.value?.toggle(event);
}

function handleNotification(notification: AppNotification) {
    markAsRead(notification.id);
    popover.value?.hide();

    if (notification.href) {
        void router.push(notification.href);
    }
}

function iconFor(severity: AppNotification['severity']): string {
    const icons: Record<AppNotification['severity'], string> = {
        info: 'pi pi-info-circle',
        success: 'pi pi-check-circle',
        warning: 'pi pi-exclamation-triangle',
        critical: 'pi pi-exclamation-circle',
    };

    return icons[severity];
}
</script>

<template>
    <div class="notifications-menu">
        <span class="header-action">
            <Button
                icon="pi pi-bell"
                text
                rounded
                class="header-icon-button"
                aria-label="Notifications"
                v-tooltip.bottom="'Notifications'"
                @click="toggle"
            />
            <Badge
                v-if="unreadCount > 0"
                :value="unreadCount > 9 ? '9+' : unreadCount"
                severity="danger"
                class="header-action__badge"
            />
        </span>

        <Popover
            ref="popover"
            :pt="{ root: { class: 'notifications-popover' } }"
        >
            <div class="notifications-panel">
                <div class="notifications-panel__header">
                    <div>
                        <p class="notifications-panel__eyebrow">Activity</p>
                        <h2 class="notifications-panel__title">Notifications</h2>
                    </div>
                    <Button
                        label="Mark all read"
                        text
                        size="small"
                        :disabled="!hasUnread"
                        @click="markAllAsRead"
                    />
                </div>

                <div class="notifications-list">
                    <button
                        v-for="notification in notifications"
                        :key="notification.id"
                        type="button"
                        class="notification-item"
                        :class="{ 'is-unread': !notification.read }"
                        @click="handleNotification(notification)"
                    >
                        <span
                            class="notification-item__icon"
                            :class="`is-${severityFor(notification.severity)}`"
                        >
                            <i :class="iconFor(notification.severity)" aria-hidden="true" />
                        </span>
                        <span class="notification-item__copy">
                            <span class="notification-item__title">
                                {{ notification.title }}
                            </span>
                            <span class="notification-item__description">
                                {{ notification.description }}
                            </span>
                            <span class="notification-item__time">
                                {{ notification.minutesAgo }}
                            </span>
                        </span>
                        <span
                            v-if="!notification.read"
                            class="notification-item__unread"
                            aria-label="Unread"
                        />
                    </button>
                </div>

                <div class="notifications-panel__footer">
                    <span>{{ unreadCount }} unread</span>
                    <span>Synced just now</span>
                </div>
            </div>
        </Popover>
    </div>
</template>
