<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useConfirm } from 'primevue/useconfirm';
import Card from 'primevue/card';
import Button from 'primevue/button';
import Tag from 'primevue/tag';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Select from 'primevue/select';
import InputNumber from 'primevue/inputnumber';
import Checkbox from 'primevue/checkbox';
import Message from 'primevue/message';
import Skeleton from 'primevue/skeleton';
import ProductForm, { type ProductFormValue, type PriceRow } from '@/components/products/ProductForm.vue';
import { useProductStore } from '@/stores/products';
import { useCategoryStore } from '@/stores/categories';
import { apiErrorsByPath, getDetail } from '@/services/api';
import { formatCurrency } from '@/utils/formatters';
import { severityFor } from '@/constants/statuses';
import type { Product, ProductVariant } from '@/types';

type CurrencyCode = 'eur' | 'usd' | 'mad';

interface InventoryLevel {
    location_id: string;
    stocked_quantity: number;
    reserved_quantity: number;
    available_quantity: number;
}

interface InventoryRow {
    variant_id: string;
    sku: string;
    title: string;
    manage_inventory: boolean;
    inventory_item_id: string;
    levels: InventoryLevel[];
}

const route = useRoute();
const router = useRouter();
const store = useProductStore();
const categoryStore = useCategoryStore();
const confirm = useConfirm();

const CURRENCIES: CurrencyCode[] = ['eur', 'usd', 'mad'];
const CORE_SPEC_KEYS = new Set(['material', 'weight_g', 'length_mm', 'width_mm', 'height_mm']);

const productId = computed(() => String(route.params.product_id));
const product = ref<Product | null>(null);
const inventory = ref<InventoryRow[]>([]);
const loading = ref(false);

const generalErrors = ref<Record<string, string>>({});
const savingGeneral = ref(false);

const imageForm = ref({ url: '', alt: '', make_thumbnail: false });
const imageErrors = ref<Record<string, string>>({});
const savingImage = ref(false);

const showVariant = ref(false);
const editingVariantId = ref<string | null>(null);
const savingVariant = ref(false);
const variantErrors = ref<Record<string, string>>({});
const variantForm = ref({
    title: '',
    sku: '',
    prices: [
        { currency_code: 'eur' as CurrencyCode, amount: null as number | null },
        { currency_code: 'mad' as CurrencyCode, amount: null as number | null },
    ] as PriceRow[],
    initial_stock: 0 as number | null,
});

const adjustForm = ref({
    variant_id: '',
    mode: 'adjustment' as 'adjustment' | 'set_to',
    value: 0 as number | null,
    reason: '',
});
const adjustErrors = ref<Record<string, string>>({});
const savingAdjust = ref(false);

const form = ref<ProductFormValue>(emptyForm());

const categoryOptions = computed(() => categoryStore.items.map((c) => ({ label: c.name, value: c.id })));
const variantOptions = computed(() =>
    (product.value?.variants ?? []).map((variant) => ({
        label: `${variant.title}${variant.sku ? ` (${variant.sku})` : ''}`,
        value: variant.id,
    })),
);

const currencyOptions: { label: string; value: CurrencyCode }[] = [
    { label: 'EUR', value: 'eur' },
    { label: 'MAD', value: 'mad' },
    { label: 'USD', value: 'usd' },
];

function emptyForm(): ProductFormValue {
    return {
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
        images: [],
        variants: [],
    };
}

function specRows(item: Product | null): { key: string; value: string }[] {
    const rows = Object.entries(item?.specs ?? {})
        .filter(([key]) => !CORE_SPEC_KEYS.has(key))
        .map(([key, value]) => ({ key, value: String(value ?? '') }));
    return rows.length ? rows : [{ key: '', value: '' }];
}

function numberSpec(item: Product | null, keys: string[]): number | null {
    for (const key of keys) {
        const value = item?.specs?.[key];
        if (typeof value === 'number' && Number.isFinite(value)) return value;
        if (typeof value === 'string' && value !== '' && !Number.isNaN(Number(value))) return Number(value);
    }
    return null;
}

function stringSpec(item: Product | null, key: string): string {
    const value = item?.specs?.[key];
    return typeof value === 'string' ? value : '';
}

function mapProductToForm(item: Product): ProductFormValue {
    return {
        title: item.title ?? '',
        handle: item.handle ?? '',
        status: item.status === 'published' ? 'published' : 'draft',
        category_ids: (item.categories ?? []).map((category) => category.id),
        description: item.description ?? '',
        material: stringSpec(item, 'material'),
        weight: numberSpec(item, ['weight_g', 'weight']),
        length: numberSpec(item, ['length_mm', 'length']),
        width: numberSpec(item, ['width_mm', 'width']),
        height: numberSpec(item, ['height_mm', 'height']),
        specs: specRows(item),
        images: [],
        variants: [],
    };
}

async function load() {
    loading.value = true;
    try {
        const [detail, inventoryRows] = await Promise.all([
            store.fetchProduct(productId.value, { currency: 'eur' }),
            store.fetchInventory(productId.value),
        ]);
        product.value = detail;
        inventory.value = inventoryRows as InventoryRow[];
        form.value = mapProductToForm(detail);
    } catch {
        // store.error already set
    } finally {
        loading.value = false;
    }
}

function buildGeneralBody(values: ProductFormValue) {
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
    };
}

async function saveGeneral(values: ProductFormValue) {
    savingGeneral.value = true;
    generalErrors.value = {};
    try {
        await store.updateProduct(productId.value, buildGeneralBody(values));
        await load();
    } catch (error) {
        generalErrors.value = apiErrorsByPath(error);
    } finally {
        savingGeneral.value = false;
    }
}

async function addImage() {
    imageErrors.value = {};
    const url = imageForm.value.url.trim();
    if (!url) imageErrors.value.url = 'Image URL is required';

    if (Object.keys(imageErrors.value).length) return;

    savingImage.value = true;
    try {
        await store.addImage(productId.value, {
            url,
            alt: imageForm.value.alt.trim() || undefined,
            make_thumbnail: imageForm.value.make_thumbnail,
        });
        imageForm.value = { url: '', alt: '', make_thumbnail: false };
        await load();
    } catch (error) {
        imageErrors.value = apiErrorsByPath(error);
    } finally {
        savingImage.value = false;
    }
}

function removeImage(imageId: string) {
    confirm.require({
        message: 'Remove this image? This cannot be undone.',
        header: 'Remove image',
        icon: 'pi pi-exclamation-triangle',
        rejectProps: { label: 'Cancel', severity: 'secondary', outlined: true },
        acceptProps: { label: 'Remove', severity: 'danger' },
        accept: async () => {
            try {
                await store.deleteImage(productId.value, imageId);
                await load();
            } catch {
                // store.error already set
            }
        },
    });
}

async function openVariant(variant?: ProductVariant) {
    variantErrors.value = {};
    editingVariantId.value = variant?.id ?? null;

    if (!variant) {
        variantForm.value = {
            title: '',
            sku: '',
            prices: [
                { currency_code: 'eur', amount: null },
                { currency_code: 'mad', amount: null },
            ],
            initial_stock: 0,
        };
        showVariant.value = true;
        return;
    }

    // Load EUR/MAD prices for this variant (no USD shown by default).
    const [eurRes, madRes] = await Promise.allSettled([
        getDetail<Product>(`/products/${productId.value}`, { currency: 'eur' }),
        getDetail<Product>(`/products/${productId.value}`, { currency: 'mad' }),
    ]);

    const prices: PriceRow[] = [];
    const pick = (result: PromiseSettledResult<Product>, currency: CurrencyCode) => {
        if (result.status !== 'fulfilled') return;
        const found = (result.value.variants ?? []).find((item) => item.id === variant.id);
        if (found?.price && !prices.some((price) => price.currency_code === currency)) {
            prices.push({ currency_code: currency, amount: Number(found.price.amount) });
        }
    };
    pick(eurRes, 'eur');
    pick(madRes, 'mad');

    if (!prices.length && variant.price) {
        const code = (variant.price.currency_code || 'eur').toLowerCase() as CurrencyCode;
        if (code === 'eur' || code === 'mad' || code === 'usd') {
            prices.push({ currency_code: code, amount: Number(variant.price.amount) });
        }
    }

    variantForm.value = {
        title: variant.title ?? '',
        sku: variant.sku ?? '',
        prices: prices.length ? prices : [{ currency_code: 'mad', amount: null }],
        initial_stock: variant.inventory?.available_quantity ?? 0,
    };
    showVariant.value = true;
}

function addVariantPrice() {
    const used = new Set(variantForm.value.prices.map((price) => price.currency_code));
    const next = currencyOptions.find((option) => !used.has(option.value));
    if (next) variantForm.value.prices.push({ currency_code: next.value, amount: null });
}

function removeVariantPrice(index: number) {
    variantForm.value.prices.splice(index, 1);
}

async function saveVariant() {
    variantErrors.value = {};
    if (!variantForm.value.title.trim()) variantErrors.value.title = 'Title is required';
    if (!variantForm.value.sku.trim()) variantErrors.value.sku = 'SKU is required';
    if (!variantForm.value.prices.length) variantErrors.value.prices = 'At least one price is required';
    variantForm.value.prices.forEach((price, index) => {
        if (price.amount === null || price.amount === undefined || Number.isNaN(Number(price.amount))) {
            variantErrors.value[`prices.${index}.amount`] = 'Amount is required';
        }
    });
    if (!editingVariantId.value && (variantForm.value.initial_stock === null || variantForm.value.initial_stock === undefined)) {
        variantErrors.value.initial_stock = 'Initial stock is required';
    }
    if (Object.keys(variantErrors.value).length) return;

    savingVariant.value = true;
    try {
        const body: Record<string, unknown> = {
            title: variantForm.value.title.trim(),
            sku: variantForm.value.sku.trim(),
            prices: variantForm.value.prices.map((price) => ({
                currency_code: price.currency_code,
                amount: Number(price.amount ?? 0),
            })),
        };
        if (!editingVariantId.value) {
            body.initial_stock = Number(variantForm.value.initial_stock ?? 0);
        }

        if (editingVariantId.value) {
            await store.updateVariant(productId.value, editingVariantId.value, body);
        } else {
            await store.addVariant(productId.value, body);
        }

        showVariant.value = false;
        await load();
    } catch (error) {
        variantErrors.value = apiErrorsByPath(error);
    } finally {
        savingVariant.value = false;
    }
}

function removeVariant(variant: ProductVariant) {
    confirm.require({
        message: `Delete variant ${variant.title}? This cannot be undone.`,
        header: 'Delete variant',
        icon: 'pi pi-exclamation-triangle',
        rejectProps: { label: 'Cancel', severity: 'secondary', outlined: true },
        acceptProps: { label: 'Delete', severity: 'danger' },
        accept: async () => {
            try {
                await store.deleteVariant(productId.value, variant.id);
                await load();
            } catch {
                // store.error already set
            }
        },
    });
}

async function adjustInventory() {
    adjustErrors.value = {};
    if (!adjustForm.value.variant_id) adjustErrors.value.variant_id = 'Select a variant';
    if (adjustForm.value.value === null || adjustForm.value.value === undefined || Number.isNaN(Number(adjustForm.value.value))) {
        adjustErrors.value.value = 'Value is required';
    }
    if (!adjustForm.value.reason.trim()) adjustErrors.value.reason = 'Reason is required';
    if (Object.keys(adjustErrors.value).length) return;

    savingAdjust.value = true;
    try {
        await store.adjustInventory(adjustForm.value.variant_id, {
            [adjustForm.value.mode]: Number(adjustForm.value.value),
            reason: adjustForm.value.reason.trim(),
        });
        adjustForm.value = { variant_id: '', mode: 'adjustment', value: 0, reason: '' };
        await load();
    } catch (error) {
        adjustErrors.value = apiErrorsByPath(error);
    } finally {
        savingAdjust.value = false;
    }
}

function removeProduct() {
    confirm.require({
        message: `Delete product ${product.value?.title ?? ''}? This cannot be undone.`,
        header: 'Delete product',
        icon: 'pi pi-exclamation-triangle',
        rejectProps: { label: 'Cancel', severity: 'secondary', outlined: true },
        acceptProps: { label: 'Delete', severity: 'danger' },
        accept: async () => {
            try {
                await store.deleteProduct(productId.value);
                await router.push('/products');
            } catch {
                // store.error already set
            }
        },
    });
}

onMounted(() => {
    void categoryStore.fetchCategories().catch(() => undefined);
    void load();
});
</script>

<route lang="yaml">
meta:
  layout: default
  authorisations: ['admin', 'staff']
</route>

<template>
    <div class="flex flex-col gap-4 p-4">
        <header class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="flex flex-col gap-2">
                <Button
                    type="button"
                    icon="pi pi-arrow-left"
                    label="Back to products"
                    text
                    severity="secondary"
                    class="self-start"
                    @click="router.back()"
                />
                <div class="flex flex-wrap items-center gap-2">
                    <h1 class="m-0 text-3xl font-semibold tracking-tight text-color">
                        {{ product?.title || 'Product' }}
                    </h1>
                    <Tag v-if="product" :value="product.kind === 'mould' ? 'Mould' : 'Machine'" :severity="product.kind === 'mould' ? 'info' : 'primary'" />
                    <Tag v-if="product" :value="product.status" :severity="severityFor(product.status)" />
                    <Tag v-if="product" :value="product.in_stock ? 'In stock' : 'Out of stock'" :severity="product.in_stock ? 'success' : 'danger'" />
                </div>
                <p class="m-0 text-sm text-muted-color">{{ product?.subtitle || product?.handle || 'Product details and management' }}</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
                <Button
                    v-if="product"
                    label="Delete product"
                    icon="pi pi-trash"
                    severity="danger"
                    outlined
                    v-autorisation="'admin'"
                    @click="removeProduct"
                />
            </div>
        </header>

        <Message v-if="store.error && !Object.keys(generalErrors).length" severity="error" :closable="false">
            {{ store.error }}
        </Message>

        <div v-if="loading && !product" class="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Skeleton v-for="index of 3" :key="index" height="12rem" />
        </div>

        <template v-if="product">
            <Card>
                <template #title><span class="text-lg font-semibold">Overview</span></template>
                <template #content>
                    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <div>
                            <p class="m-0 text-xs text-muted-color">Handle</p>
                            <p class="m-0 font-mono text-sm text-color">{{ product.handle }}</p>
                        </div>
                        <div>
                            <p class="m-0 text-xs text-muted-color">Created</p>
                            <p class="m-0 text-sm text-color">{{ new Date(product.created_at).toLocaleDateString('en-GB') }}</p>
                        </div>
                        <div>
                            <p class="m-0 text-xs text-muted-color">Last updated</p>
                            <p class="m-0 text-sm text-color">{{ new Date(product.updated_at).toLocaleDateString('en-GB') }}</p>
                        </div>
                        <div>
                            <p class="m-0 text-xs text-muted-color">Categories</p>
                            <div class="mt-1 flex flex-wrap gap-1">
                                <Tag v-for="category of product.categories" :key="category.handle" :value="category.name" size="small" severity="secondary" />
                                <span v-if="!product.categories.length" class="text-sm text-muted-color">â€”</span>
                            </div>
                        </div>
                    </div>
                </template>
            </Card>

            <section class="flex flex-col gap-3" aria-label="Edit product">
                <div class="flex flex-col gap-1">
                    <h2 class="m-0 text-xl font-semibold text-color">Edit product</h2>
                    <p class="m-0 text-sm text-muted-color">Same form as product creation. Save to update the main product information.</p>
                </div>

                <ProductForm
                    v-model="form"
                    mode="edit"
                    :categories="categoryOptions"
                    :submitting="savingGeneral"
                    :server-errors="generalErrors"
                    :global-error="Object.keys(generalErrors).length ? store.error : null"
                    submit-label="Save changes"
                    @submit="saveGeneral"
                    @cancel="load()"
                />
            </section>

            <Card>
                <template #title>
                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <span class="text-lg font-semibold">Images</span>
                            <p class="m-0 mt-1 text-sm font-normal text-muted-color">Add or remove product images.</p>
                        </div>
                    </div>
                </template>
                <template #content>
                    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        <div v-for="image of product.images" :key="image.id" class="product-image relative flex flex-col gap-1">
                            <img :src="image.url" :alt="image.alt || product.title" class="aspect-square w-full rounded-lg border border-surface-200 object-cover" />
                            <p class="m-0 truncate text-xs text-muted-color">{{ image.alt || 'No alt text' }}</p>
                            <Button
                                type="button"
                                icon="pi pi-trash"
                                size="small"
                                severity="danger"
                                text
                                class="absolute right-1 top-1"
                                aria-label="Remove image"
                                @click="removeImage(image.id)"
                            />
                        </div>
                        <p v-if="!product.images.length" class="col-span-full m-0 text-sm text-muted-color">No images yet.</p>
                    </div>

                    <div class="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-surface-200 p-4 md:grid-cols-[2fr_1fr_auto] md:items-start">
                        <div class="flex flex-col gap-1">
                            <label for="image-url" class="text-sm font-medium">Image URL <span class="text-red-500">*</span></label>
                            <InputText id="image-url" v-model="imageForm.url" placeholder="https://..." fluid :invalid="!!imageErrors.url" />
                            <small v-if="imageErrors.url" class="text-red-500">{{ imageErrors.url }}</small>
                        </div>
                        <div class="flex flex-col gap-1">
                            <label for="image-alt" class="text-sm font-medium">Alt text</label>
                            <InputText id="image-alt" v-model="imageForm.alt" placeholder="Product photo" fluid :invalid="!!imageErrors.alt" />
                            <small v-if="imageErrors.alt" class="text-red-500">{{ imageErrors.alt }}</small>
                        </div>
                        <div class="flex flex-col gap-2 md:pt-6">
                            <div class="flex items-center gap-2">
                                <Checkbox inputId="image-thumbnail" v-model="imageForm.make_thumbnail" :binary="true" />
                                <label for="image-thumbnail" class="text-sm">Make thumbnail</label>
                            </div>
                            <Button label="Add image" icon="pi pi-plus" @click="addImage" :loading="savingImage" />
                        </div>
                    </div>
                </template>
            </Card>

            <Card>
                <template #title>
                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <span class="text-lg font-semibold">Variants</span>
                            <p class="m-0 mt-1 text-sm font-normal text-muted-color">Manage SKUs and prices (EUR/MAD).</p>
                        </div>
                        <Button type="button" label="Add variant" icon="pi pi-plus" size="small" @click="openVariant()" />
                    </div>
                </template>
                <template #content>
                    <DataTable :value="product.variants" dataKey="id" size="small" scrollable>
                        <template #empty>
                            <div class="py-6 text-center text-sm text-muted-color">No variants.</div>
                        </template>
                        <Column field="title" header="Title" style="min-width: 10rem" />
                        <Column field="sku" header="SKU" style="min-width: 9rem">
                            <template #body="{ data }">
                                <span class="font-mono text-xs">{{ data.sku || 'â€”' }}</span>
                            </template>
                        </Column>
                        <Column header="Price (EUR)" style="min-width: 9rem">
                            <template #body="{ data }">
                                <span class="font-medium tabular-nums">{{ formatCurrency(data.price?.amount, 'EUR') }}</span>
                            </template>
                        </Column>
                        <Column header="Available" style="min-width: 7rem">
                            <template #body="{ data }">
                                <Tag :value="String(data.inventory?.available_quantity ?? 0)" :severity="data.inventory?.in_stock ? 'success' : 'danger'" />
                            </template>
                        </Column>
                        <Column header="Backorder" style="min-width: 8rem">
                            <template #body="{ data }">
                                <Tag :value="data.inventory?.allow_backorder ? 'Allowed' : 'No'" :severity="data.inventory?.allow_backorder ? 'info' : 'secondary'" />
                            </template>
                        </Column>
                        <Column header="Actions" style="min-width: 7rem">
                            <template #body="{ data }">
                                <div class="flex gap-1">
                                    <Button type="button" icon="pi pi-pencil" text rounded aria-label="Edit variant" @click="openVariant(data)" />
                                    <Button type="button" icon="pi pi-trash" text rounded severity="danger" aria-label="Delete variant" v-autorisation="'admin'" @click="removeVariant(data)" />
                                </div>
                            </template>
                        </Column>
                    </DataTable>
                </template>
            </Card>

            <Card>
                <template #title>
                    <div>
                        <span class="text-lg font-semibold">Inventory</span>
                        <p class="m-0 mt-1 text-sm font-normal text-muted-color">Adjust stock by delta or set an absolute quantity.</p>
                    </div>
                </template>
                <template #content>
                    <DataTable :value="inventory" dataKey="inventory_item_id" size="small" scrollable>
                        <template #empty>
                            <div class="py-6 text-center text-sm text-muted-color">No inventory levels.</div>
                        </template>
                        <Column field="sku" header="SKU" />
                        <Column field="title" header="Variant" />
                        <Column header="Stocked">
                            <template #body="{ data }"><span class="tabular-nums">{{ data.levels?.[0]?.stocked_quantity ?? 0 }}</span></template>
                        </Column>
                        <Column header="Reserved">
                            <template #body="{ data }"><span class="tabular-nums">{{ data.levels?.[0]?.reserved_quantity ?? 0 }}</span></template>
                        </Column>
                        <Column header="Available">
                            <template #body="{ data }"><span class="font-semibold tabular-nums">{{ data.levels?.[0]?.available_quantity ?? 0 }}</span></template>
                        </Column>
                    </DataTable>

                    <div class="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-surface-200 p-4 md:grid-cols-[1fr_10rem_8rem_1fr_auto] md:items-start">
                        <div class="flex flex-col gap-1">
                            <label for="adjust-variant" class="text-sm font-medium">Variant <span class="text-red-500">*</span></label>
                            <Select id="adjust-variant" v-model="adjustForm.variant_id" :options="variantOptions" optionLabel="label" optionValue="value" placeholder="Select variant" fluid :invalid="!!adjustErrors.variant_id" />
                            <small v-if="adjustErrors.variant_id" class="text-red-500">{{ adjustErrors.variant_id }}</small>
                        </div>
                        <div class="flex flex-col gap-1">
                            <label for="adjust-mode" class="text-sm font-medium">Mode</label>
                            <Select id="adjust-mode" v-model="adjustForm.mode" :options="[{ label: 'Delta', value: 'adjustment' }, { label: 'Set to', value: 'set_to' }]" optionLabel="label" optionValue="value" fluid />
                        </div>
                        <div class="flex flex-col gap-1">
                            <label for="adjust-value" class="text-sm font-medium">Value <span class="text-red-500">*</span></label>
                            <InputNumber id="adjust-value" v-model="adjustForm.value" fluid :invalid="!!adjustErrors.value || !!adjustErrors.adjustment || !!adjustErrors.set_to" />
                            <small v-if="adjustErrors.value || adjustErrors.adjustment || adjustErrors.set_to" class="text-red-500">{{ adjustErrors.value || adjustErrors.adjustment || adjustErrors.set_to }}</small>
                        </div>
                        <div class="flex flex-col gap-1">
                            <label for="adjust-reason" class="text-sm font-medium">Reason <span class="text-red-500">*</span></label>
                            <InputText id="adjust-reason" v-model="adjustForm.reason" placeholder="Stock count / delivery..." fluid :invalid="!!adjustErrors.reason" />
                            <small v-if="adjustErrors.reason" class="text-red-500">{{ adjustErrors.reason }}</small>
                        </div>
                        <div class="md:pt-6">
                            <Button label="Apply" icon="pi pi-check" @click="adjustInventory" :loading="savingAdjust" />
                        </div>
                    </div>
                </template>
            </Card>

            <Card>
                <template #title><span class="text-lg font-semibold">Compatibility</span></template>
                <template #content>
                    <p class="m-0 mb-2 text-sm text-muted-color">Compatible moulds</p>
                    <div class="flex flex-wrap gap-2">
                        <Button v-for="mould of product.compatible_moulds || []" :key="mould.id" :label="mould.title" size="small" severity="secondary" text @click="router.push(`/moulds/${mould.id}`)" />
                        <span v-if="!(product.compatible_moulds || []).length" class="text-sm text-muted-color">None</span>
                    </div>
                    <p class="m-0 mb-2 mt-4 text-sm text-muted-color">Compatible machines</p>
                    <div class="flex flex-wrap gap-2">
                        <Button v-for="machine of product.compatible_machines || []" :key="machine.id" :label="machine.title" size="small" severity="secondary" text @click="router.push(`/products/${machine.id}`)" />
                        <span v-if="!(product.compatible_machines || []).length" class="text-sm text-muted-color">None</span>
                    </div>
                </template>
            </Card>
        </template>

        <Dialog
            :visible="showVariant"
            :header="editingVariantId ? 'Edit variant' : 'Add variant'"
            :style="{ width: 'min(640px, 94vw)' }"
            modal
            @update:visible="(value) => (showVariant = value)"
        >
            <div class="flex flex-col gap-4 pt-2">
                <Message v-if="variantErrors.prices" severity="error" :closable="false">{{ variantErrors.prices }}</Message>

                <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div class="flex flex-col gap-1">
                        <label for="variant-title" class="text-sm font-medium">Title <span class="text-red-500">*</span></label>
                        <InputText id="variant-title" v-model="variantForm.title" fluid :invalid="!!variantErrors.title" />
                        <small v-if="variantErrors.title" class="text-red-500">{{ variantErrors.title }}</small>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label for="variant-sku" class="text-sm font-medium">SKU <span class="text-red-500">*</span></label>
                        <InputText id="variant-sku" v-model="variantForm.sku" fluid :invalid="!!variantErrors.sku" />
                        <small v-if="variantErrors.sku" class="text-red-500">{{ variantErrors.sku }}</small>
                    </div>
                </div>

                <div v-if="!editingVariantId" class="flex flex-col gap-1">
                    <label for="variant-stock" class="text-sm font-medium">Initial stock <span class="text-red-500">*</span></label>
                    <InputNumber id="variant-stock" v-model="variantForm.initial_stock" :min="0" fluid :invalid="!!variantErrors.initial_stock" />
                    <small v-if="variantErrors.initial_stock" class="text-red-500">{{ variantErrors.initial_stock }}</small>
                </div>

                <div>
                    <div class="mb-2 flex items-center justify-between gap-3">
                        <h3 class="m-0 text-sm font-semibold">Prices</h3>
                        <Button type="button" label="Add price" icon="pi pi-plus" size="small" text @click="addVariantPrice" :disabled="variantForm.prices.length >= 3" />
                    </div>
                    <div class="flex flex-col gap-2">
                        <div v-for="(price, index) of variantForm.prices" :key="`${price.currency_code}-${index}`" class="grid grid-cols-[9rem_1fr_auto] gap-2 items-start">
                            <div class="flex flex-col gap-1">
                                <Select v-model="price.currency_code" :options="currencyOptions" optionLabel="label" optionValue="value" fluid :invalid="!!variantErrors[`prices.${index}.currency_code`]" />
                                <small v-if="variantErrors[`prices.${index}.currency_code`]" class="text-red-500">{{ variantErrors[`prices.${index}.currency_code`] }}</small>
                            </div>
                            <div class="flex flex-col gap-1">
                                <InputNumber v-model="price.amount" :min="0" :maxFractionDigits="2" fluid :invalid="!!variantErrors[`prices.${index}.amount`]" />
                                <small v-if="variantErrors[`prices.${index}.amount`]" class="text-red-500">{{ variantErrors[`prices.${index}.amount`] }}</small>
                            </div>
                            <Button type="button" icon="pi pi-trash" severity="danger" text aria-label="Remove price" :disabled="variantForm.prices.length === 1" @click="removeVariantPrice(index)" />
                        </div>
                    </div>
                    <p class="m-0 mt-2 text-xs text-muted-color">EUR and MAD are shown by default; USD is optional.</p>
                </div>

                <div class="flex justify-end gap-2">
                    <Button type="button" label="Cancel" severity="secondary" text @click="showVariant = false" />
                    <Button type="button" :label="editingVariantId ? 'Save variant' : 'Add variant'" :loading="savingVariant" @click="saveVariant" />
                </div>
            </div>
        </Dialog>
    </div>
</template>

<style scoped lang="scss">
.product-image {
    :deep(.p-button) {
        background: color-mix(in srgb, var(--p-surface-0) 85%, transparent);
    }
}
</style>





