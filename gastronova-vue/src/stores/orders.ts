import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
    apiErrorMessage,
    del,
    getDetail,
    getList,
    patchJson,
    postJson,
} from '@/services/api';
import type { ApiListMeta } from '@/services/api';
import type {
    CreateOrderPayload,
    Order,
    OrderHistoryEvent,
    OrderListParams,
    PaymentStatus,
    TransitionOrderPayload,
    UpdateOrderPayload,
} from '@/types';

interface OrdersState {
    items: Order[];
    meta: ApiListMeta | null;
    loading: boolean;
    error: string | null;
}

function unwrap<T>(response: unknown): T {
    const envelope = response as { data?: T } | null;
    return envelope && envelope.data !== undefined ? envelope.data : (response as T);
}

export const useOrderStore = defineStore('order', () => {
    const state = ref<OrdersState>({
        items: [],
        meta: null,
        loading: false,
        error: null,
    });

    async function fetchOrders(params?: OrderListParams) {
        state.value.loading = true;
        state.value.error = null;
        try {
            const query: Record<string, unknown> | undefined = params
                ? {
                      ...params,
                      status: params.status?.length ? params.status.join(',') : undefined,
                  }
                : undefined;
            const res = await getList<Order>('/orders', query);
            state.value.items = Array.isArray(res.data) ? res.data : [];
            state.value.meta = res.meta ?? null;
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        } finally {
            state.value.loading = false;
        }
    }

    async function createOrder(body: CreateOrderPayload) {
        state.value.error = null;
        try {
            return unwrap<Order>(await postJson('/orders', body));
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function fetchOrder(orderId: string) {
        state.value.error = null;
        try {
            return await getDetail<Order>(`/orders/${orderId}`);
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function fetchOrderHistory(orderId: string) {
        state.value.error = null;
        try {
            const res = await getList<OrderHistoryEvent>(`/orders/${orderId}/history`);
            return Array.isArray(res.data) ? res.data : [];
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function transitionOrder(orderId: string, body: TransitionOrderPayload) {
        state.value.error = null;
        try {
            return unwrap<Order>(await patchJson(`/orders/${orderId}/status`, body));
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function updateOrder(orderId: string, body: UpdateOrderPayload) {
        state.value.error = null;
        try {
            return unwrap<Order>(await patchJson(`/orders/${orderId}`, body));
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function setPayment(orderId: string, paymentStatus: PaymentStatus) {
        state.value.error = null;
        try {
            return unwrap<Order>(await patchJson(`/orders/${orderId}/payment`, { payment_status: paymentStatus }));
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function deleteOrder(orderId: string) {
        state.value.error = null;
        try {
            await del(`/orders/${orderId}`);
            state.value.items = state.value.items.filter((order) => order.id !== orderId);
        } catch (error: unknown) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    return {
        items: computed(() => state.value.items),
        meta: computed(() => state.value.meta),
        loading: computed(() => state.value.loading),
        error: computed(() => state.value.error),
        fetchOrders,
        createOrder,
        fetchOrder,
        fetchOrderHistory,
        transitionOrder,
        updateOrder,
        setPayment,
        deleteOrder,
    };
});
