<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';
import { useOrderStore } from '@/stores/orders';
import { usePermissions } from '@/composables/usePermissions';
import { isNotFound, apiErrorsByPath } from '@/services/api';
import { orderStatusLabels, orderTransitions, severityFor } from '@/constants/statuses';
import { formatCurrency } from '@/utils/formatters';
import type {
    Order,
    OrderAddress,
    OrderStatus,
    PaymentStatus,
    TransitionOrderPayload,
    UpdateOrderPayload,
} from '@/types';
import Button from 'primevue/button';
import Card from 'primevue/card';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Skeleton from 'primevue/skeleton';
import Tag from 'primevue/tag';
import Textarea from 'primevue/textarea';
import Timeline from 'primevue/timeline';

interface EditForm {
    customer_note: string;
    tracking_number: string;
    carrier: string;
    shipping_address: OrderAddress;
}

interface TransitionForm {
    status: OrderStatus;
    note: string;
    tracking_number: string;
    carrier: string;
}

const store = useOrderStore();
const route = useRoute();
const router = useRouter();
const toast = useToast();
const confirm = useConfirm();
const { hasAuthorisations } = usePermissions();

const order = ref<Order | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);
const actionLoading = ref(false);
const statusDialog = ref(false);
const editDialog = ref(false);
const fieldErrors = ref<Record<string, string>>({});
const transitionForm = ref<TransitionForm>({
    status: 'confirmed',
    note: '',
    tracking_number: '',
    carrier: '',
});
const editForm = ref<EditForm>({
    customer_note: '',
    tracking_number: '',
    carrier: '',
    shipping_address: {
        first_name: '',
        last_name: '',
        address_1: '',
        city: '',
        postal_code: '',
        country_code: '',
    },
});
const originalEdit = ref<EditForm>(JSON.parse(JSON.stringify(editForm.value)) as EditForm);

const routeId = computed(() => {
    const value = route.params.order_id;
    return typeof value === 'string' ? value : Array.isArray(value) ? value[0] ?? '' : '';
});

const nextStatuses = computed<OrderStatus[]>(() =>
    order.value ? orderTransitions[order.value.status] : [],
);
const isEditable = computed(() => {
    const status = order.value?.status;
    return !!status && status !== 'cancelled' && status !== 'refunded';
});
const addressEditable = computed(() => {
    const status = order.value?.status;
    return !!status && !['shipped', 'delivered', 'cancelled', 'refunded'].includes(status);
});
const canDelete = computed(() => {
    const status = order.value?.status;
    return hasAuthorisations('admin') && !!status && ['cancelled', 'refunded'].includes(status);
});
const editDirty = computed(
    () => editDialog.value && JSON.stringify(editForm.value) !== JSON.stringify(originalEdit.value),
);

const phonePattern = /^\+?[0-9 ()\-.]{6,20}$/;

function emptyAddress(): OrderAddress {
    return {
        first_name: '',
        last_name: '',
        address_1: '',
        city: '',
        postal_code: '',
        country_code: '',
    };
}

function addressErrors(address: OrderAddress): Record<string, string> {
    const errors: Record<string, string> = {};
    const fields: Array<[keyof OrderAddress, string, number, boolean]> = [
        ['first_name', 'First name', 100, true],
        ['last_name', 'Last name', 100, true],
        ['company', 'Company', 150, false],
        ['phone', 'Phone', 20, false],
        ['address_1', 'Address', 200, true],
        ['address_2', 'Address 2', 200, false],
        ['city', 'City', 100, true],
        ['province', 'Province', 100, false],
        ['postal_code', 'Postal code', 20, true],
    ];
    for (const [key, label, max, required] of fields) {
        const value = typeof address[key] === 'string' ? String(address[key]).trim() : '';
        const fieldKey = `shipping_address.${key}`;
        if (required && !value) {
            errors[fieldKey] = `${label} is required`;
        } else if (value.length > max) {
            errors[fieldKey] = `${label} must be at most ${max} characters`;
        }
    }
    if ((address.country_code ?? '').trim().length !== 2) {
        errors['shipping_address.country_code'] = 'Use a two-letter country code';
    }
    const phone = address.phone?.trim();
    if (phone && !phonePattern.test(phone)) {
        errors['shipping_address.phone'] = 'Invalid phone number';
    }
    return errors;
}

function formFromOrder(value: Order): EditForm {
    return {
        customer_note: value.customer_note ?? '',
        tracking_number: value.tracking_number ?? '',
        carrier: value.tracking.carrier ?? '',
        shipping_address: value.shipping_address ? { ...value.shipping_address } : emptyAddress(),
    };
}

async function load() {
    if (!routeId.value) return;
    loading.value = true;
    error.value = null;
    try {
        order.value = await store.fetchOrder(routeId.value);
        const form = formFromOrder(order.value);
        editForm.value = form;
        originalEdit.value = JSON.parse(JSON.stringify(form)) as EditForm;
    } catch (loadError: unknown) {
        error.value = store.error ?? 'Could not load order';
        if (isNotFound(loadError)) {
            toast.add({ severity: 'warn', summary: 'Order not found', life: 2500 });
            await router.replace('/orders');
        }
    } finally {
        loading.value = false;
    }
}

function orderLabel(value: Order): string {
    return value.display_id ? `#${value.display_id}` : `#${value.id.slice(-6)}`;
}

function formatDate(value: string | null): string {
    if (!value) return '—';
    return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function statusLabel(value: OrderStatus): string {
    return orderStatusLabels[value] ?? value;
}

function addressLines(address: OrderAddress | null): string[] {
    if (!address) return [];
    return [
        `${address.first_name} ${address.last_name}`.trim(),
        address.company ?? '',
        address.address_1,
        address.address_2 ?? '',
        [address.city, address.province, address.postal_code].filter(Boolean).join(' '),
        address.country_code.toUpperCase(),
        address.phone ?? '',
    ].filter(Boolean);
}

function openStatusDialog(status: OrderStatus) {
    fieldErrors.value = {};
    transitionForm.value = {
        status,
        note: '',
        tracking_number: order.value?.tracking_number ?? '',
        carrier: order.value?.tracking.carrier ?? '',
    };
    statusDialog.value = true;
}

function openEditDialog() {
    fieldErrors.value = {};
    editForm.value = formFromOrder(order.value!);
    originalEdit.value = JSON.parse(JSON.stringify(editForm.value)) as EditForm;
    editDialog.value = true;
}

async function submitTransition() {
    if (!order.value) return;
    fieldErrors.value = {};
    const note = transitionForm.value.note.trim();
    const trackingNumber = transitionForm.value.tracking_number.trim();
    const carrier = transitionForm.value.carrier.trim();
    if (transitionForm.value.status === 'shipped' && !trackingNumber) {
        fieldErrors.value.tracking_number = 'A tracking number is required to ship an order';
        return;
    }
    if (trackingNumber && (trackingNumber.length < 3 || trackingNumber.length > 100)) {
        fieldErrors.value.tracking_number = 'Tracking number must be between 3 and 100 characters';
        return;
    }
    if (note.length > 1000) {
        fieldErrors.value.note = 'Note must be at most 1000 characters';
        return;
    }
    if (carrier.length > 100) {
        fieldErrors.value.carrier = 'Carrier must be at most 100 characters';
        return;
    }
    actionLoading.value = true;
    try {
        const payload: TransitionOrderPayload = {
            status: transitionForm.value.status,
            note: note || undefined,
            tracking_number: trackingNumber || undefined,
            carrier: carrier || undefined,
        };
        order.value = await store.transitionOrder(order.value.id, payload);
        statusDialog.value = false;
        toast.add({
            severity: 'success',
            summary: `Order moved to ${statusLabel(payload.status)}`,
            life: 2500,
        });
    } catch (transitionError: unknown) {
        fieldErrors.value = apiErrorsByPath(transitionError);
        toast.add({
            severity: 'error',
            summary: 'Status update failed',
            detail: store.error ?? undefined,
            life: 4000,
        });
    } finally {
        actionLoading.value = false;
    }
}

async function submitEdit() {
    if (!order.value) return;
    fieldErrors.value = {};
    const payload: UpdateOrderPayload = {};
    const form = editForm.value;
    const original = originalEdit.value;
    const customerNote = form.customer_note.trim();
    const trackingNumber = form.tracking_number.trim();
    const carrier = form.carrier.trim();

    if (customerNote.length > 1000) {
        fieldErrors.value.customer_note = 'Customer note must be at most 1000 characters';
        return;
    }
    if (trackingNumber && (trackingNumber.length < 3 || trackingNumber.length > 100)) {
        fieldErrors.value.tracking_number = 'Tracking number must be between 3 and 100 characters';
        return;
    }
    if (carrier.length > 100) {
        fieldErrors.value.carrier = 'Carrier must be at most 100 characters';
        return;
    }
    if (addressEditable.value && JSON.stringify(form.shipping_address) !== JSON.stringify(original.shipping_address)) {
        const errors = addressErrors(form.shipping_address);
        if (Object.keys(errors).length) {
            fieldErrors.value = errors;
            return;
        }
        payload.shipping_address = form.shipping_address;
    }
    if (form.customer_note !== original.customer_note) {
        payload.customer_note = customerNote || null;
    }
    if (form.tracking_number !== original.tracking_number) {
        payload.tracking_number = trackingNumber || null;
    }
    if (form.carrier !== original.carrier) {
        payload.carrier = carrier || null;
    }
    if (!Object.keys(payload).length) {
        editDialog.value = false;
        return;
    }

    actionLoading.value = true;
    try {
        order.value = await store.updateOrder(order.value.id, payload);
        editDialog.value = false;
        toast.add({ severity: 'success', summary: 'Order updated', life: 2500 });
    } catch (updateError: unknown) {
        fieldErrors.value = apiErrorsByPath(updateError);
        toast.add({ severity: 'error', summary: 'Could not update order', detail: store.error ?? undefined, life: 4000 });
    } finally {
        actionLoading.value = false;
    }
}

async function togglePayment() {
    if (!order.value) return;
    actionLoading.value = true;
    try {
        const nextPayment: PaymentStatus = order.value.payment_status === 'paid' ? 'unpaid' : 'paid';
        order.value = await store.setPayment(order.value.id, nextPayment);
        toast.add({
            severity: 'success',
            summary: nextPayment === 'paid' ? 'Order marked as paid' : 'Order marked as unpaid',
            life: 2500,
        });
    } catch {
        toast.add({ severity: 'error', summary: 'Payment update failed', detail: store.error ?? undefined, life: 4000 });
    } finally {
        actionLoading.value = false;
    }
}

function askDelete() {
    if (!order.value) return;
    const target = order.value;
    confirm.require({
        message: `Delete ${orderLabel(target)}? The order will be hidden from the list.`,
        header: 'Confirm order deletion',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Delete',
        rejectLabel: 'Cancel',
        acceptProps: { severity: 'danger' },
        rejectProps: { severity: 'secondary', outlined: true },
        accept: async () => {
            try {
                await store.deleteOrder(target.id);
                toast.add({ severity: 'success', summary: 'Order deleted', life: 2500 });
                await router.push('/orders');
            } catch {
                toast.add({ severity: 'error', summary: 'Could not delete order', detail: store.error ?? undefined, life: 4000 });
            }
        },
    });
}

watch(routeId, (id, previous) => {
    if (id && id !== previous) void load();
});

onBeforeRouteLeave(() => {
    if (!editDirty.value) return true;
    return window.confirm('Discard unsaved order changes?');
});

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
                <Button label="Back to orders" icon="pi pi-arrow-left" text @click="router.push('/orders')" />
                <h1 class="app-page__title mt-2">{{ order ? orderLabel(order) : 'Order' }}</h1>
                <p v-if="order" class="text-sm text-muted-color">
                    Placed {{ formatDate(order.placed_at) }} · {{ order.customer.email }}
                </p>
            </div>
            <div v-if="order" class="flex flex-wrap gap-2">
                <Tag :severity="severityFor(order.status)">{{ statusLabel(order.status) }}</Tag>
                <Tag :severity="order.payment_status === 'paid' ? 'success' : 'warn'">
                    {{ order.payment_status }}
                </Tag>
            </div>
        </div>

        <div v-if="loading && !order" class="space-y-3">
            <Skeleton height="6rem" />
            <Skeleton height="18rem" />
        </div>

        <template v-else-if="order">
            <Message v-if="error" severity="error" :summary="error" class="mb-4" />

            <div class="flex flex-wrap gap-2 mb-5">
                <Button
                    v-if="hasAuthorisations(['admin', 'staff'])"
                    :label="order.payment_status === 'paid' ? 'Mark unpaid' : 'Mark paid'"
                    :icon="order.payment_status === 'paid' ? 'pi pi-undo' : 'pi pi-check'"
                    :severity="order.payment_status === 'paid' ? 'secondary' : 'success'"
                    :loading="actionLoading"
                    @click="togglePayment"
                />
                <Button
                    v-if="isEditable && hasAuthorisations(['admin', 'staff'])"
                    label="Edit order"
                    icon="pi pi-pencil"
                    outlined
                    @click="openEditDialog"
                />
                <Button
                    v-if="canDelete"
                    label="Delete"
                    icon="pi pi-trash"
                    severity="danger"
                    outlined
                    @click="askDelete"
                />
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
                <Card>
                    <template #title><h2 class="text-base font-semibold">Summary</h2></template>
                    <template #content>
                        <div class="space-y-1 text-sm">
                            <div><span class="text-muted-color">Subtotal:</span> {{ formatCurrency(order.subtotal, order.currency_code) }}</div>
                            <div><span class="text-muted-color">Shipping:</span> {{ formatCurrency(order.shipping_total, order.currency_code) }}</div>
                            <div class="font-semibold text-lg">{{ formatCurrency(order.total, order.currency_code) }}</div>
                            <div><span class="text-muted-color">Items:</span> {{ order.item_count }}</div>
                        </div>
                    </template>
                </Card>
                <Card>
                    <template #title><h2 class="text-base font-semibold">Customer</h2></template>
                    <template #content>
                        <div class="text-sm space-y-1">
                            <div>{{ order.customer.email }}</div>
                            <Button
                                v-if="hasAuthorisations(['admin', 'staff'])"
                                label="View client"
                                icon="pi pi-user"
                                text
                                size="small"
                                @click="router.push(`/clients/${order.customer.id}`)"
                            />
                        </div>
                    </template>
                </Card>
                <Card>
                    <template #title><h2 class="text-base font-semibold">Tracking</h2></template>
                    <template #content>
                        <div class="text-sm space-y-1">
                            <div><span class="text-muted-color">Carrier:</span> {{ order.tracking.carrier || '—' }}</div>
                            <div><span class="text-muted-color">Number:</span> {{ order.tracking.number || '—' }}</div>
                            <div><span class="text-muted-color">Paid at:</span> {{ formatDate(order.paid_at) }}</div>
                        </div>
                    </template>
                </Card>
            </div>

            <Card class="mb-5">
                <template #title><h2 class="text-base font-semibold">Items</h2></template>
                <template #content>
                    <DataTable :value="order.items" dataKey="variant_id" sm:scrollable="true" scrollHeight="320px">
                        <Column header="Product">
                            <template #body="{ data }">
                                <div class="flex items-center gap-2">
                                    <img
                                        v-if="data.thumbnail"
                                        :src="data.thumbnail"
                                        :alt="data.product_title"
                                        class="w-10 h-10 object-cover rounded"
                                    />
                                    <div>
                                        <div class="font-medium">{{ data.product_title }}</div>
                                        <div class="text-xs text-muted-color">{{ data.variant_title }}</div>
                                    </div>
                                </div>
                            </template>
                        </Column>
                        <Column field="sku" header="SKU">
                            <template #body="{ data }">{{ data.sku || '—' }}</template>
                        </Column>
                        <Column field="quantity" header="Qty" bodyClass="text-right" />
                        <Column header="Unit price" bodyClass="text-right">
                            <template #body="{ data }">{{ formatCurrency(data.unit_price, order.currency_code) }}</template>
                        </Column>
                        <Column header="Total" bodyClass="text-right">
                            <template #body="{ data }">{{ formatCurrency(data.total, order.currency_code) }}</template>
                        </Column>
                    </DataTable>
                </template>
            </Card>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                <Card>
                    <template #title><h2 class="text-base font-semibold">Shipping address</h2></template>
                    <template #content>
                        <p v-if="!addressLines(order.shipping_address).length" class="text-sm text-muted-color">No shipping address.</p>
                        <p v-for="(line, index) of addressLines(order.shipping_address)" :key="index" class="text-sm m-0">{{ line }}</p>
                    </template>
                </Card>
                <Card>
                    <template #title><h2 class="text-base font-semibold">Billing address</h2></template>
                    <template #content>
                        <p v-if="!addressLines(order.billing_address).length" class="text-sm text-muted-color">No billing address.</p>
                        <p v-for="(line, index) of addressLines(order.billing_address)" :key="index" class="text-sm m-0">{{ line }}</p>
                    </template>
                </Card>
            </div>

            <Card class="mb-5">
                <template #title><h2 class="text-base font-semibold">Customer note</h2></template>
                <template #content>
                    <p class="text-sm m-0">{{ order.customer_note || 'No note.' }}</p>
                </template>
            </Card>

            <Card class="mb-8">
                <template #title><h2 class="text-base font-semibold">Fulfilment</h2></template>
                <template #content>
                    <div v-if="nextStatuses.length && hasAuthorisations(['admin', 'staff'])" class="flex flex-wrap gap-2 mb-4">
                        <Button
                            v-for="status of nextStatuses"
                            :key="status"
                            :label="`Move to ${statusLabel(status)}`"
                            :severity="status === 'cancelled' || status === 'refunded' ? 'danger' : 'primary'"
                            outlined
                            size="small"
                            @click="openStatusDialog(status)"
                        />
                    </div>
                    <Timeline :value="order.history">
                        <template #content="{ item }">
                            <div class="text-sm">
                                <div class="font-medium">
                                    {{ item.from_status ? `${statusLabel(item.from_status)} → ` : '' }}{{ statusLabel(item.to_status) }}
                                </div>
                                <div class="text-muted-color text-xs">{{ formatDate(item.at) }}</div>
                                <div v-if="item.note">{{ item.note }}</div>
                                <div v-if="item.actor_role" class="text-xs text-muted-color">by {{ item.actor_role }}</div>
                            </div>
                        </template>
                    </Timeline>
                    <p v-if="!order.history.length" class="text-sm text-muted-color">No history events.</p>
                </template>
            </Card>
        </template>

        <Dialog
            v-model:visible="statusDialog"
            modal
            header="Update order status"
            class="w-full max-w-lg"
        >
            <div class="space-y-3">
                <Message v-if="fieldErrors.status" severity="error" :summary="fieldErrors.status" />
                <div>
                    <label class="block text-sm font-medium mb-1">New status</label>
                    <InputText :model-value="statusLabel(transitionForm.status)" disabled fluid />
                </div>
                <div v-if="transitionForm.status === 'shipped'">
                    <label class="block text-sm font-medium mb-1">Tracking number *</label>
                    <InputText v-model="transitionForm.tracking_number" fluid />
                    <small v-if="fieldErrors.tracking_number" class="text-red-500 block mt-1">{{ fieldErrors.tracking_number }}</small>
                </div>
                <div>
                    <label class="block text-sm font-medium mb-1">Carrier</label>
                    <InputText v-model="transitionForm.carrier" fluid />
                    <small v-if="fieldErrors.carrier" class="text-red-500 block mt-1">{{ fieldErrors.carrier }}</small>
                </div>
                <div>
                    <label class="block text-sm font-medium mb-1">Note</label>
                    <Textarea v-model="transitionForm.note" rows="3" fluid />
                    <small v-if="fieldErrors.note" class="text-red-500 block mt-1">{{ fieldErrors.note }}</small>
                </div>
            </div>
            <template #footer>
                <Button label="Cancel" text @click="statusDialog = false" />
                <Button label="Update" :loading="actionLoading" @click="submitTransition" />
            </template>
        </Dialog>

        <Dialog v-model:visible="editDialog" modal header="Edit order" class="w-full max-w-2xl">
            <div class="space-y-4">
                <div>
                    <label class="block text-sm font-medium mb-1">Customer note</label>
                    <Textarea v-model="editForm.customer_note" rows="3" fluid />
                    <small v-if="fieldErrors.customer_note" class="text-red-500 block mt-1">{{ fieldErrors.customer_note }}</small>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label class="block text-sm font-medium mb-1">Tracking number</label>
                        <InputText v-model="editForm.tracking_number" fluid />
                        <small v-if="fieldErrors.tracking_number" class="text-red-500 block mt-1">{{ fieldErrors.tracking_number }}</small>
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-1">Carrier</label>
                        <InputText v-model="editForm.carrier" fluid />
                        <small v-if="fieldErrors.carrier" class="text-red-500 block mt-1">{{ fieldErrors.carrier }}</small>
                    </div>
                </div>
                <template v-if="addressEditable">
                    <div class="border-t pt-3">
                        <h3 class="text-sm font-semibold mb-2">Shipping address</h3>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                                <label class="block text-sm font-medium mb-1">First name *</label>
                                <InputText v-model="editForm.shipping_address.first_name" fluid />
                                <small v-if="fieldErrors['shipping_address.first_name']" class="text-red-500 block mt-1">
                                    {{ fieldErrors['shipping_address.first_name'] }}
                                </small>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Last name *</label>
                                <InputText v-model="editForm.shipping_address.last_name" fluid />
                                <small v-if="fieldErrors['shipping_address.last_name']" class="text-red-500 block mt-1">
                                    {{ fieldErrors['shipping_address.last_name'] }}
                                </small>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Address *</label>
                                <InputText v-model="editForm.shipping_address.address_1" fluid />
                                <small v-if="fieldErrors['shipping_address.address_1']" class="text-red-500 block mt-1">
                                    {{ fieldErrors['shipping_address.address_1'] }}
                                </small>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Address 2</label>
                                <InputText v-model="editForm.shipping_address.address_2" fluid />
                                <small v-if="fieldErrors['shipping_address.address_2']" class="text-red-500 block mt-1">
                                    {{ fieldErrors['shipping_address.address_2'] }}
                                </small>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">City *</label>
                                <InputText v-model="editForm.shipping_address.city" fluid />
                                <small v-if="fieldErrors['shipping_address.city']" class="text-red-500 block mt-1">
                                    {{ fieldErrors['shipping_address.city'] }}
                                </small>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Province</label>
                                <InputText v-model="editForm.shipping_address.province" fluid />
                                <small v-if="fieldErrors['shipping_address.province']" class="text-red-500 block mt-1">
                                    {{ fieldErrors['shipping_address.province'] }}
                                </small>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Postal code *</label>
                                <InputText v-model="editForm.shipping_address.postal_code" fluid />
                                <small v-if="fieldErrors['shipping_address.postal_code']" class="text-red-500 block mt-1">
                                    {{ fieldErrors['shipping_address.postal_code'] }}
                                </small>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Country code *</label>
                                <InputText v-model="editForm.shipping_address.country_code" fluid />
                                <small v-if="fieldErrors['shipping_address.country_code']" class="text-red-500 block mt-1">
                                    {{ fieldErrors['shipping_address.country_code'] }}
                                </small>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Phone</label>
                                <InputText v-model="editForm.shipping_address.phone" fluid />
                                <small v-if="fieldErrors['shipping_address.phone']" class="text-red-500 block mt-1">
                                    {{ fieldErrors['shipping_address.phone'] }}
                                </small>
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Company</label>
                                <InputText v-model="editForm.shipping_address.company" fluid />
                                <small v-if="fieldErrors['shipping_address.company']" class="text-red-500 block mt-1">
                                    {{ fieldErrors['shipping_address.company'] }}
                                </small>
                            </div>
                        </div>
                    </div>
                </template>
            </div>
            <template #footer>
                <Button label="Cancel" text @click="editDialog = false" />
                <Button label="Save changes" :loading="actionLoading" @click="submitEdit" />
            </template>
        </Dialog>
    </div>
</template>
