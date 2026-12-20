import { storeToRefs } from 'pinia';
import { useNotificationStore } from '@/stores/notification';

export function useNotifications() {
    const store = useNotificationStore();
    const { notifications, unreadCount, hasUnread } = storeToRefs(store);

    return {
        notifications,
        unreadCount,
        hasUnread,
        markAsRead: store.markAsRead,
        markAllAsRead: store.markAllAsRead,
    };
}
