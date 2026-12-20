import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { AppNotification } from '@/types';

export const useNotificationStore = defineStore('notification', () => {
    const notifications = ref<AppNotification[]>([]);

    const unreadCount = computed(
        () => notifications.value.filter((item) => !item.read).length,
    );

    const hasUnread = computed(() => unreadCount.value > 0);

    function addNotification(item: AppNotification) {
        notifications.value.unshift(item);
    }

    function markAsRead(id: string) {
        const notification = notifications.value.find((item) => item.id === id);

        if (notification) {
            notification.read = true;
        }
    }

    function markAllAsRead() {
        notifications.value.forEach((notification) => {
            notification.read = true;
        });
    }

    return {
        notifications,
        unreadCount,
        hasUnread,
        addNotification,
        markAsRead,
        markAllAsRead,
    };
});
