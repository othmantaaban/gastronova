<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useConfirm } from 'primevue/useconfirm';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Tag from 'primevue/tag';
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Select from 'primevue/select';
import Message from 'primevue/message';
import Card from 'primevue/card';
import { useProductStore } from '@/stores/products';
import { useCategoryStore } from '@/stores/categories';
import { formatCurrency } from '@/utils/formatters';
import { severityFor } from '@/constants/statuses';
import type { Product } from '@/types';

const store = useProductStore();
const categoryStore = useCategoryStore();
const router = useRouter();
const confirm = useConfirm();

const q = ref('');
const category = ref<string | null>(null);
const kind = ref<string | null>(null);
const status = ref<string | null>(null);
const stock = ref<string | null>(null);
const sortField = ref('title');
const sortOrder = ref(1);
const page = ref(1);
const limit = ref(20);

const categoryOptions = computed(() => [
    { label: 'All categories', value: null },
    ...categoryStore.items.map((c) => ({ label: c.name, value: c.id })),
]);
const kindOptions = [
    { label: 'All kinds', value: null },
    { label: 'Machine', value: 'machine' },
    { label: 'Mould', value: 'mould' },
];
const statusOptions = [
    { label: 'All statuses', value: null },
    { label: 'Published', value: 'published' },
    { label: 'Draft', value: 'draft' },
    { label: 'Proposed', value: 'proposed' },
    { label: 'Rejected', value: 'rejected' },
];
const stockOptions = [
    { label: 'All stock', value: null },
    { label: 'In stock', value: 'true' },
    { label: 'Out of stock', value: 'false' },
];

const activeFilterCount = computed(() => {
    let count = 0;
    if (q.value.trim()) count += 1;
    if (category.value) count += 1;
    if (kind.value) count += 1;
    if (status.value) count += 1;
    if (stock.value) count += 1;
    return count;
});

const params = computed(() => ({
    q: q.value.trim() || undefined,
    category: category.value || undefined,
    kind: kind.value || undefined,
    status: status.value || undefined,
    in_stock: stock.value || undefined,
    sort: sortField.value,
    order: sortOrder.value === 1 ? 'asc' : 'desc',
    page: page.value,
    limit: limit.value,
}));

async function load() {
    await store.fetchProducts(params.value);
}

function applyFilters() {
    page.value = 1;
    void load();
}

function onPage(event: { page: number; rows: number }) {
    page.value = event.page + 1;
    limit.value = event.rows;
    void load();
}

function onSort(event: { sortField: string; sortOrder: number }) {
    sortField.value = event.sortField || 'title';
    sortOrder.value = event.sortOrder || 1;
    page.value = 1;
    void load();
}

function resetFilters() {
    q.value = '';
    category.value = null;
    kind.value = null;
    status.value = null;
    stock.value = null;
    page.value = 1;
    void load();
}

function goDetail(product: Product) {
    void router.push(`/products/${product.id}`);
}

function statusLabel(value: string): string {
    const labels: Record<string, string> = {
        published: 'Published',
        draft: 'Draft',
        proposed: 'Proposed',
        rejected: 'Rejected',
    };
    return labels[value] ?? value;
}

function formatDate(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-GB');
}

function remove(product: Product) {
    confirm.require({
        message: `Delete product "${product.title}"? This cannot be undone.`,
        header: 'Delete product',
        icon: 'pi pi-exclamation-triangle',
        rejectProps: {
            label: 'Cancel',
            severity: 'secondary',
            outlined: true,
        },
        acceptProps: {
            label: 'Delete',
            severity: 'danger',
        },
        accept: async () => {
            try {
                await store.deleteProduct(product.id);
                await load();
            } catch {
                // store error already set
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
        <header class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div class="flex flex-col gap-1">
                <p class="m-0 text-sm font-medium text-primary">Catalogue</p>
                <div class="flex flex-wrap items-center gap-2">
                    <h1 class="m-0 text-3xl font-semibold tracking-tight text-color">Products</h1>
                    <Tag v-if="store.meta?.total != null" :value="`${store.meta.total} total`" severity="secondary" />
                </div>
                <p class="m-0 text-sm text-muted-color">Manage machines and moulds, prices, variants and inventory.</p>
            </div>
            <div class="flex items-center gap-2">
                <Button label="New product" icon="pi pi-plus" @click="router.push('/products/new')" />
            </div>
        </header>

        <Message v-if="store.error" severity="error" :closable="false">{{ store.error }}</Message>

        <Card>
            <template #content>
                <div class="flex flex-col gap-4">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex items-center gap-2">
                            <span class="text-sm font-semibold text-color">Filters</span>
                            <Tag v-if="activeFilterCount" :value="`${activeFilterCount} active`" severity="info" />
                        </div>
                        <p class="m-0 text-xs text-muted-color">Prices shown in EUR and MAD.</p>
                    </div>

                    <div class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
                        <div class="flex flex-col gap-1 xl:col-span-1">
                            <label for="product-q" class="text-sm font-medium">Search</label>
                            <InputText id="product-q" v-model="q" placeholder="Title or handle" fluid @keyup.enter="applyFilters" />
                        </div>
                        <div class="flex flex-col gap-1">
                            <label for="product-category" class="text-sm font-medium">Category</label>
                            <Select id="product-category" v-model="category" :options="categoryOptions" optionLabel="label" optionValue="value" placeholder="All categories" showClear fluid size="large" />
                        </div>
                        <div class="flex flex-col gap-1">
                            <label for="product-kind" class="text-sm font-medium">Kind</label>
                            <Select id="product-kind" v-model="kind" :options="kindOptions" optionLabel="label" optionValue="value" placeholder="All kinds" showClear fluid size="large" />
                        </div>
                        <div class="flex flex-col gap-1">
                            <label for="product-status" class="text-sm font-medium">Status</label>
                            <Select id="product-status" v-model="status" :options="statusOptions" optionLabel="label" optionValue="value" placeholder="All statuses" showClear fluid size="large" />
                        </div>
                        <div class="flex flex-col gap-1">
                            <label for="product-stock" class="text-sm font-medium">Stock</label>
                            <Select id="product-stock" v-model="stock" :options="stockOptions" optionLabel="label" optionValue="value" placeholder="All stock" showClear fluid size="large" />
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-2">
                        <Button label="Apply filters" icon="pi pi-filter" @click="applyFilters" :loading="store.loading" />
                        <Button label="Reset" icon="pi pi-times" severity="secondary" text @click="resetFilters" :disabled="store.loading && !activeFilterCount" />
                    </div>
                </div>
            </template>
        </Card>

        <Card>
            <template #content>
                <DataTable
                    :value="store.items"
                    dataKey="id"
                    :loading="store.loading"
                    lazy
                    :sortField="sortField"
                    :sortOrder="sortOrder"
                    @page="onPage"
                    @sort="onSort"
                    paginator
                    :rows="limit"
                    :totalRecords="store.meta?.total ?? 0"
                    :rowsPerPageOptions="[10, 20, 50]"
                    paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown"
                    currentPageReportTemplate="Showing {first} to {last} of {totalRecords} products"
                    scrollable
                    scrollHeight="flex"
                    sortMode="single"
                    removableSort
                    class="products-table"
                >
                    <template #empty>
                        <div class="flex flex-col items-center gap-2 py-10 text-center">
                            <i class="pi pi-box text-2xl text-muted-color" aria-hidden="true"></i>
                            <p class="m-0 text-sm font-medium text-color">No products found</p>
                            <p class="m-0 text-sm text-muted-color">Try different filters or create a new product.</p>
                        </div>
                    </template>

                    <Column field="title" header="Product" :sortable="true" style="min-width: 18rem">
                        <template #body="{ data }">
                            <div class="flex items-center gap-3">
                                <img
                                    v-if="data.thumbnail"
                                    :src="data.thumbnail"
                                    :alt="data.title"
                                    class="h-12 w-12 rounded-lg border border-surface-200 object-cover"
                                />
                                <div
                                    v-else
                                    class="flex h-12 w-12 items-center justify-center rounded-lg border border-surface-200 bg-surface-50 text-muted-color"
                                    aria-hidden="true"
                                >
                                    <i class="pi pi-image"></i>
                                </div>
                                <div class="flex min-w-0 flex-col gap-1">
                                    <button type="button" class="product-title-link m-0 cursor-pointer border-0 bg-transparent p-0 text-left font-semibold text-primary" @click="goDetail(data)">
                                        {{ data.title }}
                                    </button>
                                    <span class="truncate text-xs text-muted-color">{{ data.subtitle || data.handle }}</span>
                                </div>
                            </div>
                        </template>
                    </Column>

                    <Column field="handle" header="Handle" style="min-width: 12rem">
                        <template #body="{ data }">
                            <span class="font-mono text-xs text-muted-color">{{ data.handle }}</span>
                        </template>
                    </Column>

                    <Column field="kind" header="Kind" style="min-width: 8rem">
                        <template #body="{ data }">
                            <Tag :value="data.kind === 'mould' ? 'Mould' : 'Machine'" :severity="data.kind === 'mould' ? 'info' : 'primary'" />
                        </template>
                    </Column>

                    <Column field="status" header="Status" style="min-width: 9rem">
                        <template #body="{ data }">
                            <Tag :value="statusLabel(data.status)" :severity="severityFor(data.status)" />
                        </template>
                    </Column>

                    <Column header="EUR" headerClass="text-right" bodyClass="text-right" style="min-width: 8rem">
                        <template #body="{ data }">
                            <span class="font-medium tabular-nums">{{ formatCurrency(data.price_from_eur, 'EUR') }}</span>
                        </template>
                    </Column>

                    <Column header="MAD" headerClass="text-right" bodyClass="text-right" style="min-width: 8rem">
                        <template #body="{ data }">
                            <span class="font-medium tabular-nums">{{ formatCurrency(data.price_from_mad, 'MAD') }}</span>
                        </template>
                    </Column>

                    <Column field="in_stock" header="Stock" style="min-width: 9rem">
                        <template #body="{ data }">
                            <Tag :value="data.in_stock ? 'In stock' : 'Out of stock'" :severity="data.in_stock ? 'success' : 'danger'" />
                        </template>
                    </Column>

                    <Column field="categories" header="Categories" style="min-width: 14rem">
                        <template #body="{ data }">
                            <div class="flex flex-wrap gap-1">
                                <Tag v-for="categoryItem of data.categories" :key="categoryItem.handle" :value="categoryItem.name" size="small" severity="secondary" />
                                <span v-if="!data.categories?.length" class="text-sm text-muted-color">—</span>
                            </div>
                        </template>
                    </Column>

                    <Column field="updated_at" header="Updated" :sortable="true" style="min-width: 8rem">
                        <template #body="{ data }">
                            <span class="text-sm text-muted-color">{{ formatDate(data.updated_at) }}</span>
                        </template>
                    </Column>

                    <Column header="Actions" style="min-width: 7rem">
                        <template #body="{ data }">
                            <div class="flex gap-1">
                                <Button icon="pi pi-eye" text rounded aria-label="View product" @click="goDetail(data)" />
                                <Button icon="pi pi-trash" text rounded severity="danger" aria-label="Delete product" v-autorisation="'admin'" @click="remove(data)" />
                            </div>
                        </template>
                    </Column>
                </DataTable>
            </template>
        </Card>
    </div>
</template>

<style scoped lang="scss">
.products-table {
    min-height: 24rem;
}

.product-title-link:hover {
    text-decoration: underline;
}
</style>
