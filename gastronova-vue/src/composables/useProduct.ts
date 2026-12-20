import { computed, ref, toValue } from 'vue';
import type { MaybeRefOrGetter } from 'vue';
import {
    apiErrorMessage,
    apiErrorsByPath,
    del,
    getDetail,
    getList,
    patchJson,
    postForm,
    postJson,
    putJson,
} from '@/services/api';
import type {
    ApiProduct,
    CategoryOption,
    ImageEditPayload,
    InventoryAdjustPayload,
    InventoryAdjustResult,
    InventoryRow,
    Product,
    ProductPatch,
    Variant,
    VariantWritePayload,
} from '@/types/products';
import {
    applyInventoryResult,
    buildProductPatch,
    emptyProduct,
    mapApiProductToForm,
    mapVariantToPayload,
} from '@/utils/productMapper';

function detailData<T>(response: unknown): T {
    if (response && typeof response === 'object' && 'data' in response) {
        return (response as { data: T }).data;
    }
    return response as T;
}

function listItems<T>(response: { data: T[] | T }): T[] {
    return Array.isArray(response.data) ? response.data : [response.data];
}

export function useProduct(id: MaybeRefOrGetter<string>) {
    const source = ref<Product>(emptyProduct());
    const categories = ref<CategoryOption[]>([]);
    const mouldOptions = ref<CategoryOption[]>([]);
    const isLoading = ref(false);
    const isSaving = ref(false);
    const error = ref<string | null>(null);
    const fieldErrors = ref<Record<string, string>>({});

    const categoryOptions = computed(() => categories.value.map((category) => category.name));

    function currentId(): string {
        return String(toValue(id) ?? '');
    }

    function captureError(caught: unknown): void {
        error.value = apiErrorMessage(caught);
        fieldErrors.value = apiErrorsByPath(caught);
    }

    async function ensureCategories(): Promise<void> {
        const response = await getList<CategoryOption>('/products/categories', { limit: 100 });
        categories.value = listItems(response);
    }

    async function refreshSource(): Promise<Product> {
        const productId = currentId();
        if (!productId) {
            source.value = emptyProduct();
            return source.value;
        }
        const [apiProduct, inventoryResponse] = await Promise.all([
            getDetail<ApiProduct>(`/products/${productId}`, { currency: 'mad' }),
            getList<InventoryRow>(`/products/${productId}/inventory`, { limit: 100 }),
        ]);
        source.value = mapApiProductToForm(apiProduct, categories.value, listItems(inventoryResponse));
        return source.value;
    }

    async function load(): Promise<Product> {
        isLoading.value = true;
        error.value = null;
        fieldErrors.value = {};
        try {
            await ensureCategories();
            return await refreshSource();
        } catch (caught) {
            captureError(caught);
            throw caught;
        } finally {
            isLoading.value = false;
        }
    }

    async function withWrite<T>(operation: () => Promise<T>): Promise<T> {
        isSaving.value = true;
        error.value = null;
        fieldErrors.value = {};
        try {
            return await operation();
        } catch (caught) {
            captureError(caught);
            throw caught;
        } finally {
            isSaving.value = false;
        }
    }

    async function save(form: Product): Promise<Product> {
        const patch: ProductPatch = buildProductPatch(form, source.value, categories.value);
        if (!Object.keys(patch).length) return source.value;
        return withWrite(async () => {
            await patchJson(`/products/${currentId()}`, patch);
            return refreshSource();
        });
    }

    async function remove(): Promise<void> {
        await withWrite(async () => {
            await del(`/products/${currentId()}`);
            source.value = emptyProduct();
        });
    }

    async function uploadImage(file: File, alt: string, makeThumbnail: boolean): Promise<Product> {
        const body = new FormData();
        body.append('file', file);
        body.append('alt', alt.trim());
        body.append('make_thumbnail', String(makeThumbnail));
        return withWrite(async () => {
            await postForm(`/products/${currentId()}/images/upload`, body);
            return refreshSource();
        });
    }

    async function updateImage(imageId: string, patch: ImageEditPayload): Promise<Product> {
        return withWrite(async () => {
            await patchJson(`/products/${currentId()}/images/${imageId}`, patch);
            return refreshSource();
        });
    }

    async function setPrimaryImage(imageId: string): Promise<Product> {
        const previous = source.value.images.map((image) => ({ ...image }));
        source.value.images = source.value.images.map((image) => ({
            ...image,
            primary: image.id === imageId,
            thumbnail: image.id === imageId,
        }));

        isSaving.value = true;
        error.value = null;
        fieldErrors.value = {};
        try {
            await patchJson(`/products/${currentId()}/images/${imageId}/primary`, {});
            return await refreshSource();
        } catch (caught) {
            source.value.images = previous;
            captureError(caught);
            throw caught;
        } finally {
            isSaving.value = false;
        }
    }

    async function removeImage(imageId: string): Promise<Product> {
        return withWrite(async () => {
            await del(`/products/${currentId()}/images/${imageId}`);
            return refreshSource();
        });
    }

    async function createVariant(variant: Variant): Promise<Product> {
        const payload = mapVariantToPayload(variant, true);
        return withWrite(async () => {
            await postJson(`/products/${currentId()}/variants`, payload);
            return refreshSource();
        });
    }

    async function updateVariant(variantId: string, variant: Variant): Promise<Product> {
        const payload: VariantWritePayload = mapVariantToPayload(variant, false);
        return withWrite(async () => {
            await patchJson(`/products/${currentId()}/variants/${variantId}`, payload);
            return refreshSource();
        });
    }

    async function removeVariant(variantId: string): Promise<Product> {
        return withWrite(async () => {
            await del(`/products/${currentId()}/variants/${variantId}`);
            return refreshSource();
        });
    }

    async function adjustInventory(body: InventoryAdjustPayload): Promise<InventoryAdjustResult> {
        return withWrite(async () => {
            const response = await postJson('/products/inventory/adjust', body);
            const result = detailData<InventoryAdjustResult>(response);
            source.value.variants = applyInventoryResult(source.value.variants, result);
            return result;
        });
    }

    async function loadCompatibilityOptions(): Promise<CategoryOption[]> {
        const response = await getList<ApiProduct>('/products', {
            kind: 'mould',
            limit: 100,
            currency: 'mad',
        });
        mouldOptions.value = listItems(response).map((product) => ({
            id: product.id,
            name: product.title,
            handle: product.handle,
        }));
        return mouldOptions.value;
    }

    async function setCompatibility(productIds: string[]): Promise<Product> {
        return withWrite(async () => {
            await putJson(`/products/${currentId()}/compatibility`, { product_ids: productIds });
            return refreshSource();
        });
    }

    return {
        source,
        categories,
        categoryOptions,
        mouldOptions,
        isLoading,
        isSaving,
        error,
        fieldErrors,
        load,
        save,
        remove,
        uploadImage,
        updateImage,
        setPrimaryImage,
        removeImage,
        createVariant,
        updateVariant,
        removeVariant,
        adjustInventory,
        loadCompatibilityOptions,
        setCompatibility,
    };
}
