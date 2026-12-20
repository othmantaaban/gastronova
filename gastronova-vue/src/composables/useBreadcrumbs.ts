import { computed } from 'vue';
import { useRoute } from 'vue-router';
import type { BreadcrumbEntry } from '@/types';

const LABELS: Record<string, string> = {
    '/': 'Home',
    '/dashboard': 'Dashboard',
    '/categories': 'Categories',
    '/clients': 'Clients',
    '/clients/new': 'New Client',
    '/products': 'Products',
    '/products/new': 'New Product',
    '/moulds': 'Moulds',
    '/moulds/new': 'New Mould',
    '/orders': 'Orders',
    '/orders/new': 'New Order',
    '/settings': 'Account settings',
    '/settings/staff': 'Staff accounts',
};

export function useBreadcrumbs() {
    const route = useRoute();

    const crumbs = computed<BreadcrumbEntry[]>(() => {
        const segments = route.path.split('/').filter(Boolean);
        const entries: BreadcrumbEntry[] = [];
        let path = '';
        for (const segment of segments) {
            path += `/${segment}`;
            const label = LABELS[path] ?? segment;
            entries.push({ label, href: path });
        }
        return entries;
    });

    return { crumbs };
}
