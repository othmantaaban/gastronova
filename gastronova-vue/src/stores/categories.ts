import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { getList, postJson, patchJson, del, apiErrorMessage, isConflict } from '@/services/api';
import type { Category } from '@/types';

interface CategoryState {
    items: Category[];
    meta: any;
    loading: boolean;
    error: string | null;
}

export const useCategoryStore = defineStore('category', () => {
    const state = ref<CategoryState>({
        items: [],
        meta: null,
        loading: false,
        error: null,
    });

    async function fetchCategories(params?: Record<string, unknown>) {
        state.value.loading = true;
        state.value.error = null;
        try {
            const res = await getList<Category>('/products/categories', params);
            state.value.items = Array.isArray(res.data) ? res.data : [];
            state.value.meta = res.meta ?? null;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        } finally {
            state.value.loading = false;
        }
    }

    async function createCategory(body: Record<string, unknown>) {
        state.value.error = null;
        try {
            const res = await postJson('/products/categories', body);
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function updateCategory(categoryId: string, body: Record<string, unknown>) {
        state.value.error = null;
        try {
            const res = await patchJson(`/products/categories/${categoryId}`, body);
            return res.data ?? res;
        } catch (error: any) {
            state.value.error = apiErrorMessage(error);
            throw error;
        }
    }

    async function deleteCategory(categoryId: string) {
        state.value.error = null;
        try {
            await del(`/products/categories/${categoryId}`);
            state.value.items = state.value.items.filter((c) => c.id !== categoryId);
        } catch (error: any) {
            if (isConflict(error)) {
                state.value.error = 'This category cannot be deleted while it still contains products.';
            } else {
                state.value.error = apiErrorMessage(error);
            }
            throw error;
        }
    }

    return {
        items: computed(() => state.value.items),
        meta: computed(() => state.value.meta),
        loading: computed(() => state.value.loading),
        error: computed(() => state.value.error),
        fetchCategories,
        createCategory,
        updateCategory,
        deleteCategory,
    };
});
