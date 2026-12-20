import type { OrderStatus, StatusSeverity } from '@/types';

const severities: Record<string, StatusSeverity> = {
    operational: 'success',
    active: 'success',
    completed: 'success',
    success: 'success',
    scheduled: 'info',
    in_progress: 'info',
    info: 'info',
    medium: 'info',
    pending: 'warn',
    warning: 'warn',
    high: 'warn',
    maintenance: 'warn',
    critical: 'danger',
    overdue: 'danger',
    stopped: 'danger',
    error: 'danger',
    idle: 'secondary',
    low: 'secondary',
    inactive: 'secondary',
    // Product lifecycle statuses
    published: 'success',
    draft: 'secondary',
    proposed: 'warn',
    rejected: 'danger',
    // Order lifecycle statuses
    confirmed: 'info',
    processing: 'info',
    shipped: 'info',
    delivered: 'success',
    cancelled: 'danger',
    refunded: 'danger',
};

export function severityFor(value: string): StatusSeverity {
    return severities[value] ?? 'secondary';
}

export const maintenanceStatusLabels: Record<string, string> = {
    scheduled: 'Scheduled',
    in_progress: 'In progress',
    overdue: 'Overdue',
    completed: 'Completed',
};

export const priorityLabels: Record<string, string> = {
    critical: 'Critical',
    high: 'High',
    medium: 'Medium',
    low: 'Low',
};

export const orderStatusLabels: Record<OrderStatus, string> = {
    pending: 'Pending',
    confirmed: 'Confirmed',
    processing: 'Processing',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    refunded: 'Refunded',
};

/** Keep in sync with the backend order-status state machine. */
export const orderTransitions: Record<OrderStatus, OrderStatus[]> = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['processing', 'cancelled', 'refunded'],
    processing: ['shipped', 'cancelled', 'refunded'],
    shipped: ['delivered', 'refunded'],
    delivered: ['refunded'],
    cancelled: [],
    refunded: [],
};
