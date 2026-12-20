import type { NavGroup, NavItem } from '@/types';

export const navigation: NavGroup[] = [
    {
        label: 'Overview',
        items: [
            {
                label: 'Dashboard',
                href: '/dashboard',
                icon: 'pi pi-home',
                permission: ['admin', 'staff'],
                description: 'Revenue, orders and stock overview',
            },
        ],
    },
    {
        label: 'Catalog',
        items: [
            {
                label: 'Products',
                href: '/products',
                icon: 'pi pi-box',
                permission: ['admin', 'staff'],
                description: 'Machines: create, edit, variants, images, inventory',
            },
            {
                label: 'Moulds',
                href: '/moulds',
                icon: 'pi pi-th-large',
                permission: ['admin', 'staff'],
                description: 'Mould plates and machine compatibility',
            },
            {
                label: 'Categories',
                href: '/categories',
                icon: 'pi pi-tag',
                permission: ['admin', 'staff'],
                description: 'Product categories tree',
            },
        ],
    },
    {
        label: 'Sales',
        items: [
            {
                label: 'Orders',
                href: '/orders',
                icon: 'pi pi-shopping-cart',
                permission: ['admin', 'staff'],
                description: 'All orders and fulfilment status',
            },
            {
                label: 'Clients',
                href: '/clients',
                icon: 'pi pi-users',
                permission: ['admin', 'staff'],
                description: 'Client directory, spend and history',
            },
        ],
    },
    {
        label: 'System',
        items: [
            {
                label: 'Staff accounts',
                href: '/settings/staff',
                icon: 'pi pi-shield',
                permission: ['admin'],
                description: 'Create staff/admin accounts (admin only)',
            },
            {
                label: 'Account settings',
                href: '/settings?tab=security',
                icon: 'pi pi-lock',
                permission: ['admin', 'staff', 'client'],
                description: 'Profile and password',
            },
        ],
    },
];

export const flatNavigation: NavItem[] = navigation.flatMap(
    (group) => group.items,
);
