<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';
import { useOrderStore } from '@/stores/orders';
import { orderStatusLabels, severityFor } from '@/constants/statuses';
import { formatCurrency } from '@/utils/formatters';
import type { Order, OrderListParams, OrderStatus, PaymentStatus } from '@/types';
import Button from 'primevue/button';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import DatePicker from 'primevue/datepicker';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import MultiSelect from 'primevue/multiselect';
import Paginator from 'primevue/paginator';
import Select from 'primevue/select';
import Skeleton from 'primevue/skeleton';
import Tag from 'primevue/tag';

const store = useOrderStore();
const router = useRouter();
const confirm = useConfirm();
const toast = useToast();

const q = ref('');
const statusFilter = ref<OrderStatus[]>([]);
const paymentFilter = ref<PaymentStatus | ''>('');
const dateFrom = ref<Date | null>(null);
const dateTo = ref<Date | null>(null);
const page = ref(1);
const limit = ref(20);
const busyId = ref<string | null>(null);

const statusOptions = (Object.keys(orderStatusLabels) as OrderStatus[]).map((value) => ({
    label: orderStatusLabels[value],
    value,
}));
const paymentOptions = [
    { label: 'All payments', value: '' },
    { label: 'Paid', value: 'paid' },
    { label: 'Unpaid', value: 'unpaid' },
];

function isoDay(value: Date | null): string | undefined {
    if (!value) return undefined;
    const year = value.getFullYear();
    const month = `${value.getMonth() + 1}`.padStart(2, '0');
    const day = `${value.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
}

const params = computed<OrderListParams>(() => ({
    page: page.value,
    limit: limit.value,
    q: q.value.trim() || undefined,
    status: statusFilter.value.length ? statusFilter.value : undefined,
    payment_status: paymentFilter.value || undefined,
    date_from: isoDay(dateFrom.value),
    date_to: isoDay(dateTo.value),
    sort: 'placed_at',
    order: 'desc',
}));

async function load() {
    try {
        await store.fetchOrders(params.value);
    } catch {
        // Store error is displayed inline.
    }
}

function onPage(event: { first: number; rows: number }) {
    limit.value = event.rows;
    page.value = Math.floor(event.first / event.rows) + 1;
    void load();
}

function orderLabel(order: Order): string {
    return order.display_id ? `#${order.display_id}` : `#${order.id.slice(-6)}`;
}

function formatDate(value: string): string {
    return new Intl.DateTimeFormat('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));
}

function goDetail(order: Order) {
    void router.push(`/orders/${order.id}`);
}

async function togglePayment(order: Order) {
    busyId.value = order.id;
    try {
        const next = order.payment_status === 'paid' ? 'unpaid' : 'paid';
        await store.setPayment(order.id, next);
        toast.add({
            severity: 'success',
            summary: next === 'paid' ? 'Order marked as paid' : 'Order marked as unpaid',
            life: 2500,
        });
    } catch {
        toast.add({ severity: 'error', summary: 'Could not update payment', detail: store.error ?? undefined, life: 4000 });
    } finally {
        busyId.value = null;
    }
}

function askDelete(order: Order) {
    confirm.require({
        message: `Delete ${orderLabel(order)}? This hides the order from the list and cannot be undone from the UI.`,
        header: 'Confirm order deletion',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Delete',
        rejectLabel: 'Cancel',
        acceptProps: { severity: 'danger' },
        rejectProps: { severity: 'secondary', outlined: true },
        accept: async () => {
            try {
                await store.deleteOrder(order.id);
                toast.add({ severity: 'success', summary: 'Order deleted', life: 2500 });
            } catch {
                toast.add({ severity: 'error', summary: 'Could not delete order', detail: store.error ?? undefined, life: 4000 });
            }
        },
    });
}

onMounted(() => {
    void load();
});
</script>

<!-- <route lang="yaml">
meta:
  layout: default
  authorisations: ['admin', 'staff']
</route> -->

<template>
    <div class="app-page p-4">
        <div class="app-page__header flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
                <h1 class="app-page__title">Orders</h1>
                <p class="text-sm text-muted-color">Track fulfilment, payment and delivery</p>
            </div>
            <Button label="New order" icon="pi pi-plus" @click="router.push('/orders/new')" />
        </div>

        <Message v-if="store.error" severity="error" :summary="store.error" class="mb-4" />

        <div class="grid grid-cols-1 md:grid-cols-5 gap-3 mb-4">
            <InputText v-model="q" placeholder="Search #, email, order id" @keyup.enter="load" />
            <MultiSelect
                v-model="statusFilter"
                :options="statusOptions"
                optionLabel="label"
                optionValue="value"
                placeholder="All statuses"
                display="comma"
            />
            <Select v-model="paymentFilter" :options="paymentOptions" optionLabel="label" optionValue="value" />
            <DatePicker v-model="dateFrom" dateFormat="yy-mm-dd" placeholder="From date" showIcon />
            <DatePicker v-model="dateTo" dateFormat="yy-mm-dd" placeholder="To date" showIcon />
        </div>
        <div class="flex justify-end mb-4">
            <Button label="Search" icon="pi pi-search" @click="load" />
        </div>

        <div v-if="store.loading && !store.items.length" class="space-y-2">
            <Skeleton v-for="n in 6" :key="n" height="3rem" />
        </div>
        <template v-else>
            <DataTable
                :value="store.items"
                dataKey="id"
                :loading="store.loading"
                @row-click="goDetail"
                sm:scrollable="true"
                scrollHeight="480px"
            >
                <template #empty>No orders found.</template>
                <Column header="Order">
                    <template #body="{ data }">
                        <span class="font-medium text-primary-600">{{ orderLabel(data) }}</span>
                    </template>
                </Column>
                <Column header="Placed">
                    <template #body="{ data }">{{ formatDate(data.placed_at) }}</template>
                </Column>
                <Column field="customer.email" header="Customer" />
                <Column field="item_count" header="Items" bodyClass="text-right" />
                <Column header="Total" bodyClass="text-right">
                    <template #body="{ data }">
                        {{ formatCurrency(data.total, data.currency_code) }}
                    </template>
                </Column>
                <Column header="Payment">
                    <template #body="{ data }">
                        <Tag :severity="data.payment_status === 'paid' ? 'success' : 'warn'">
                            {{ data.payment_status }}
                        </Tag>
                    </template>
                </Column>
                <Column header="Status">
                    <template #body="{ data }">
                        <Tag :severity="severityFor(data.status)">{{ data.status }}</Tag>
                    </template>
                </Column>
                <Column field="tracking_number" header="Tracking">
                    <template #body="{ data }">{{ data.tracking_number || '—' }}</template>
                </Column>
                <Column header="Actions">
                    <template #body="{ data }">
                        <div class="flex gap-2" @click.stop>
                            <Button
                                icon="pi pi-eye"
                                text
                                rounded
                                severity="info"
                                aria-label="View order"
                                @click="goDetail(data)"
                            />
                            <Button
                                :icon="data.payment_status === 'paid' ? 'pi pi-undo' : 'pi pi-check'"
                                text
                                rounded
                                :severity="data.payment_status === 'paid' ? 'secondary' : 'success'"
                                :loading="busyId === data.id"
                                :aria-label="data.payment_status === 'paid' ? 'Mark unpaid' : 'Mark paid'"
                                @click="togglePayment(data)"
                            />
                            <Button
                                v-if="data.status === 'cancelled' || data.status === 'refunded'"
                                v-autorisation="'admin'"
                                icon="pi pi-trash"
                                text
                                rounded
                                severity="danger"
                                aria-label="Delete order"
                                @click="askDelete(data)"
                            />
                        </div>
                    </template>
                </Column>
            </DataTable>

            <Paginator
                v-if="store.meta"
                :totalRecords="store.meta.total"
                :rows="limit"
                :first="(page - 1) * limit"
                :rowsPerPageOptions="[10, 20, 50]"
                template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown"
                @page="onPage"
                class="mt-3"
            />
        </template>
    </div>
</template>
