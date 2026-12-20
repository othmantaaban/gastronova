import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { getList, apiErrorMessage } from '@/services/api';
import type {
    DashboardOverview,
    DashboardSalesSeries,
    DashboardOrderStatus,
    DashboardTopProduct,
    DashboardLowStockItem,
    DashboardRecentOrder,
} from '@/types';

export interface DashboardFilters {
    currency?: string;
    date_from?: string;
    date_to?: string;
    interval?: 'day' | 'week' | 'month';
}

interface DashboardState {
    loading: boolean;
    error: string | null;
    overview: DashboardOverview | null;
    sales: DashboardSalesSeries[];
    orderStatus: DashboardOrderStatus[];
    topProducts: DashboardTopProduct[];
    recentOrders: DashboardRecentOrder[];
    lowStock: DashboardLowStockItem[];
}

function asArray<T>(value: unknown): T[] {
    return Array.isArray(value) ? (value as T[]) : [];
}

function pickArray<T>(data: unknown, key: string): T[] {
    if (Array.isArray(data)) return data as T[];
    if (data && typeof data === 'object' && key in (data as Record<string, unknown>)) {
        return asArray<T>((data as Record<string, unknown>)[key]);
    }
    return [];
}

export const useDashboardStore = defineStore('dashboard', () => {
    const state = ref<DashboardState>({
        loading: false,
        error: null,
        overview: null,
        sales: [],
        orderStatus: [],
        topProducts: [],
        recentOrders: [],
        lowStock: [],
    });

    function withMad(params?: DashboardFilters): Record<string, unknown> {
        return { currency: 'mad', ...(params ?? {}) };
    }

    async function fetchOverview(params?: DashboardFilters) {
        state.value.error = null;
        try {
            const res = await getList<DashboardOverview>('/dashboard/overview', withMad(params));
            state.value.overview = (res.data ?? null) as DashboardOverview | null;
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function fetchSales(params?: DashboardFilters) {
        state.value.error = null;
        try {
            const res = await getList<unknown>('/dashboard/sales', withMad({ interval: 'week', ...params }));
            state.value.sales = pickArray<DashboardSalesSeries>(res.data ?? res, 'series');
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function fetchOrderStatus(params?: DashboardFilters) {
        state.value.error = null;
        try {
            const res = await getList<unknown>('/dashboard/order-status', withMad(params));
            state.value.orderStatus = pickArray<DashboardOrderStatus>(res.data ?? res, 'breakdown');
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function fetchTopProducts(params?: DashboardFilters & { limit?: number; kind?: string }) {
        state.value.error = null;
        try {
            const res = await getList<unknown>('/dashboard/top-products', withMad({ limit: 5, ...params }));
            state.value.topProducts = pickArray<DashboardTopProduct>(res.data ?? res, 'items');
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function fetchRecentOrders(params?: { limit?: number }) {
        state.value.error = null;
        try {
            const res = await getList<DashboardRecentOrder>('/dashboard/recent-orders', { limit: 5, ...(params ?? {}) });
            state.value.recentOrders = asArray<DashboardRecentOrder>(res.data);
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function fetchLowStock() {
        state.value.error = null;
        try {
            const res = await getList<unknown>('/dashboard/low-stock');
            state.value.lowStock = pickArray<DashboardLowStockItem>(res.data ?? res, 'items');
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function refresh(params?: DashboardFilters) {
        state.value.loading = true;
        state.value.error = null;
        const results = await Promise.allSettled([
            fetchOverview(params),
            fetchSales(params),
            fetchOrderStatus(params),
            fetchTopProducts({ ...params, limit: 5 }),
            fetchRecentOrders({ limit: 5 }),
            fetchLowStock(),
        ]);
        const firstError = results.find(
            (r): r is PromiseRejectedResult => r.status === 'rejected',
        );
        if (firstError) {
            state.value.error = apiErrorMessage(firstError.reason);
        }
        state.value.loading = false;
    }

    return {
        loading: computed(() => state.value.loading),
        error: computed(() => state.value.error),
        overview: computed(() => state.value.overview),
        sales: computed(() => state.value.sales),
        orderStatus: computed(() => state.value.orderStatus),
        topProducts: computed(() => state.value.topProducts),
        recentOrders: computed(() => state.value.recentOrders),
        lowStock: computed(() => state.value.lowStock),
        fetchOverview,
        fetchSales,
        fetchOrderStatus,
        fetchTopProducts,
        fetchRecentOrders,
        fetchLowStock,
        refresh,
    };
});
