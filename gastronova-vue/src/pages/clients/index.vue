<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useClientStore } from '@/stores/clients';
import { usePermissions } from '@/composables/usePermissions';
import { formatCurrency } from '@/utils/formatters';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Tag from 'primevue/tag';
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Select from 'primevue/select';
import ToggleButton from 'primevue/togglebutton';
import Message from 'primevue/message';
import { useRouter } from 'vue-router';

const store = useClientStore();
const { hasAuthorisations } = usePermissions();
const router = useRouter();

const q = ref('');
const statusFilter = ref('all');
const tagFilter = ref('');
const hasOrders = ref(false);
const sort = ref('total_spend');
const order = ref('desc');
const page = ref(1);
const limit = ref(20);

const params = computed(() => ({
    q: q.value || undefined,
    status: statusFilter.value === 'all' ? undefined : statusFilter.value,
    tag: tagFilter.value || undefined,
    has_orders: hasOrders.value ? 'true' : undefined,
    sort: sort.value,
    order: order.value,
    page: page.value,
    limit: limit.value,
}));

async function load() {
    await store.fetchClients(params.value);
}

function onPage(event: { page: number; first: number; rows: number }) {
    page.value = event.page + 1;
    void load();
}

function goDetail(client: any) {
    router.push(`/clients/${client.id}`);
}

onMounted(() => {
    void load();
});

</script>

<route lang="yaml">
meta:
  layout: default
  authorisations: ['admin', 'staff']
</route>

<template>
    <div class="app-page p-4">
        <div class="app-page__header flex items-center justify-between mb-4">
            <div>
                <h1 class="app-page__title">Clients</h1>
                <p class="text-sm text-muted-color">Client directory, spend and history</p>
            </div>
            <Button label="New client" icon="pi pi-plus" @click="router.push('/clients/new')" />
        </div>

        <Message v-if="store.error" severity="error" :summary="store.error" class="mb-4" />

        <div class="mb-4">
            <InputText
                v-model="q"
                placeholder="Search name, email, company…"
                class="w-sm-120px w-md-240px"
            />
            <Select
                v-model="statusFilter"
                :options="[
                    { label: 'All', value: 'all' },
                    { label: 'Active', value: 'active' },
                    { label: 'Archived', value: 'archived' }
                ]"
                optionLabel="label"
                optionValue="value"
                class="w-sm-120px"
            />
            <InputText v-model="tagFilter" placeholder="Tag" class="w-sm-120px" />
            <ToggleButton
                v-model="hasOrders"
                offLabel="All"
                onLabel="Has orders"
            />
            <Button label="Search" @click="load" class="ml-2" icon="pi pi-search" />
        </div>

        <DataTable
            :value="store.items"
            dataKey="id"
            :lazy="true"
            @page="onPage"
            sm:scrollable="true"
            scrollHeight="450px"
        >
            <Column field="first_name" header="Name">
                <template #body="slotProps">
                    <a class="text-primary-600 hover:underline cursor-pointer" @click="goDetail(slotProps.data)">
                        {{ slotProps.data.first_name }} {{ slotProps.data.last_name }}
                    </a>
                </template>
            </Column>
            <Column field="company_name" header="Company" />
            <Column field="email" header="Email" />
            <Column field="phone" header="Phone" />
            <Column field="status" header="Status">
                <template #body="slotProps">
                    <Tag :severity="slotProps.data.status === 'active' ? 'success' : 'danger'">
                        {{ slotProps.data.status }}
                    </Tag>
                </template>
            </Column>
            <Column field="tags" header="Tags">
                <template #body="slotProps">
                    <div class="flex gap-1">
                        <Tag v-for="t of slotProps.data.tags" :key="t" :value="t" size="small" />
                    </div>
                </template>
            </Column>
            <Column field="order_count" header="Orders" bodyClass="text-right" />
            <Column field="total_spend" header="Total spend" bodyClass="text-right">
                <template #body="slotProps">
                    {{ formatCurrency(slotProps.data.total_spend, store.meta?.spend_currency) }}
                </template>
            </Column>
            <Column field="last_order_at" header="Last order" />
        </DataTable>

        <div v-if="store.items.length === 0" class="text-sm text-muted-color mt-6">
            No clients found.
        </div>

        <div v-if="store.meta" class="mt-4 flex items-center justify-between">
            <span class="text-sm text-muted-color">
                Page {{ store.meta.page }} of {{ store.meta.total_pages }} ({{ store.meta.total }} total)
            </span>
        </div>
    </div>
</template>
