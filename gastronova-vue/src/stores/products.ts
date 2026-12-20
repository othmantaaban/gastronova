import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import {
    getList,
    getDetail,
    postJson,
    patchJson,
    del,
    apiErrorMessage,
} from '@/services/api';
import type { Product } from '@/types';

export interface ProductListItem extends Product {
    price_from_eur: number | null;
    price_from_mad: number | null;
}

interface ProductsState {
    items: ProductListItem[];
    meta: any;
    loading: boolean;
    error: string | null;
}

export const useProductStore = defineStore('product', () => {
    const state = ref<ProductsState>({
        items: [],
        meta: null,
        loading: false,
        error: null,
    });

    async function fetchProducts(params?: Record<string, unknown>) {
        state.value.loading = true;
        state.value.error = null;
        try {
            const baseParams = { ...(params ?? {}) };
            delete baseParams.currency;

            const [eurRes, madRes] = await Promise.all([
                getList<Product>('/products', { ...baseParams, currency: 'eur' }),
                getList<Product>('/products', { ...baseParams, currency: 'mad' }),
            ]);

            const eurItems = Array.isArray(eurRes.data) ? eurRes.data : [];
            const madItems = Array.isArray(madRes.data) ? madRes.data : [];
            const madById = new Map(madItems.map((item) => [item.id, item]));

            const merged = eurItems.map((item) => {
                const mad = madById.get(item.id);
                return {
                    ...item,
                    price_from_eur: item.price_from ?? null,
                    price_from_mad: mad?.price_from ?? null,
                };
            });

            // If EUR result is missing items for any reason, append MAD-only ones.
            for (const mad of madItems) {
                if (merged.some((item) => item.id === mad.id)) continue;
                merged.push({
                    ...mad,
                    price_from_eur: null,
                    price_from_mad: mad.price_from ?? null,
                });
            }

            state.value.items = merged;
            state.value.meta = eurRes.meta ?? madRes.meta ?? null;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        } finally {
            state.value.loading = false;
        }
    }

    async function fetchProduct(productId: string, params?: Record<string, unknown>) {
        state.value.error = null;
        try {
            return await getDetail<Product>(`/products/${productId}`, params);
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function createProduct(body: Record<string, unknown>) {
        state.value.error = null;
        try {
            const res = await postJson('/products', body);
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function updateProduct(productId: string, body: Record<string, unknown>) {
        state.value.error = null;
        try {
            const res = await patchJson(`/products/${productId}`, body);
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function deleteProduct(productId: string) {
        state.value.error = null;
        try {
            await del(`/products/${productId}`);
            state.value.items = state.value.items.filter((p) => p.id !== productId);
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function addVariant(productId: string, body: Record<string, unknown>) {
        state.value.error = null;
        try {
            const res = await postJson(`/products/${productId}/variants`, body);
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function updateVariant(productId: string, variantId: string, body: Record<string, unknown>) {
        state.value.error = null;
        try {
            const res = await patchJson(`/products/${productId}/variants/${variantId}`, body);
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function deleteVariant(productId: string, variantId: string) {
        state.value.error = null;
        try {
            await del(`/products/${productId}/variants/${variantId}`);
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function addImage(productId: string, body: Record<string, unknown>) {
        state.value.error = null;
        try {
            const res = await postJson(`/products/${productId}/images`, body);
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function deleteImage(productId: string, imageId: string) {
        state.value.error = null;
        try {
            await del(`/products/${productId}/images/${imageId}`);
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function fetchInventory(productId: string) {
        state.value.error = null;
        try {
            const res = await getList<any>(`/products/${productId}/inventory`);
            return Array.isArray(res.data) ? res.data : [];
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function adjustInventory(variantId: string, body: Record<string, unknown>) {
        state.value.error = null;
        try {
            const res = await postJson(`/products/variants/${variantId}/inventory-adjustments`, body);
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    return {
        items: computed(() => state.value.items),
        meta: computed(() => state.value.meta),
        loading: computed(() => state.value.loading),
        error: computed(() => state.value.error),
        fetchProducts,
        fetchProduct,
        createProduct,
        updateProduct,
        deleteProduct,
        addVariant,
        updateVariant,
        deleteVariant,
        addImage,
        deleteImage,
        fetchInventory,
        adjustInventory,
    };
});
