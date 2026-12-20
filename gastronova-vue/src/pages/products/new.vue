<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import Message from 'primevue/message';
import { useProductStore } from '@/stores/products';
import { useCategoryStore } from '@/stores/categories';
import { apiErrorsByPath } from '@/services/api';
import ProductForm, { type ProductFormValue } from '@/components/products/ProductForm.vue';

const store = useProductStore();
const categoryStore = useCategoryStore();
const router = useRouter();
const submitting = ref(false);
const serverErrors = ref<Record<string, string>>({});

const form = ref<ProductFormValue>({
    title: '',
    handle: '',
    status: 'draft',
    category_ids: [],
    description: '',
    material: '',
    weight: null,
    length: null,
    width: null,
    height: null,
    specs: [{ key: '', value: '' }],
    images: [{ url: '', alt: '' }],
    variants: [{
        title: 'Standard',
        sku: '',
        prices: [
            { currency_code: 'eur', amount: null },
            { currency_code: 'mad', amount: null },
        ],
        initial_stock: 0,
    }],
});

const categoryOptions = computed(() => categoryStore.items.map((c) => ({ label: c.name, value: c.id })));

function buildBody(values: ProductFormValue) {
    return {
        title: values.title.trim(),
        handle: values.handle.trim(),
        status: values.status,
        category_ids: values.category_ids,
        description: values.description.trim() || undefined,
        material: values.material.trim() || undefined,
        weight: values.weight ?? undefined,
        length: values.length ?? undefined,
        width: values.width ?? undefined,
        height: values.height ?? undefined,
        specs: Object.fromEntries(
            values.specs
                .filter((spec) => spec.key.trim())
                .map((spec) => [spec.key.trim(), spec.value]),
        ),
        images: values.images
            .filter((image) => image.url.trim())
            .map((image) => ({ url: image.url.trim(), alt: image.alt.trim() || undefined })),
        variants: values.variants.map((variant) => ({
            title: variant.title.trim(),
            sku: variant.sku.trim(),
            prices: variant.prices.map((price) => ({
                currency_code: price.currency_code,
                amount: Number(price.amount ?? 0),
            })),
            initial_stock: Number(variant.initial_stock ?? 0),
        })),
    };
}

async function submit(values: ProductFormValue) {
    submitting.value = true;
    serverErrors.value = {};
    try {
        const created = await store.createProduct(buildBody(values));
        await router.push(`/products/${created.id}`);
    } catch (error) {
        serverErrors.value = apiErrorsByPath(error);
    } finally {
        submitting.value = false;
    }
}

onMounted(() => {
    void categoryStore.fetchCategories().catch(() => undefined);
});
</script>

<route lang="yaml">
meta:
  layout: default
  authorisations: ['admin', 'staff']
</route>

<template>
    <div class="flex flex-col gap-4 p-4">
        <header class="flex flex-col gap-1">
            <p class="m-0 text-sm font-medium text-primary">Catalogue</p>
            <h1 class="m-0 text-3xl font-semibold tracking-tight text-color">New product</h1>
            <p class="m-0 text-sm text-muted-color">Create a machine or mould with variants, prices, images and specifications.</p>
        </header>

        <Message v-if="store.error && !Object.keys(serverErrors).length" severity="error" :closable="false">
            {{ store.error }}
        </Message>

        <ProductForm
            v-model="form"
            mode="create"
            :categories="categoryOptions"
            :submitting="submitting"
            :server-errors="serverErrors"
            :global-error="Object.keys(serverErrors).length ? store.error : null"
            submit-label="Create product"
            @submit="submit"
            @cancel="router.back()"
        />
    </div>
</template>
