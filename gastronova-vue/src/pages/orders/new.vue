<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';
import { useToast } from 'primevue/usetoast';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { Form, FormField } from '@primevue/forms';
import { useClientStore } from '@/stores/clients';
import { useOrderStore } from '@/stores/orders';
import { useProductStore } from '@/stores/products';
import { apiErrorsByPath } from '@/services/api';
import { formatCurrency } from '@/utils/formatters';
import type { Client, OrderDraftItem, ProductVariant } from '@/types';
import Button from 'primevue/button';
import Card from 'primevue/card';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import Textarea from 'primevue/textarea';

interface DraftLine extends OrderDraftItem {
    product_title: string;
    variant_title: string;
    sku: string | null;
    unit_price: number;
}

const orderSchema = z.object({
    customer_id: z.string().min(1, 'Select a client'),
    currency: z.enum(['eur', 'usd', 'mad']),
    first_name: z.string().trim().min(1, 'First name is required').max(100, 'At most 100 characters'),
    last_name: z.string().trim().min(1, 'Last name is required').max(100, 'At most 100 characters'),
    company: z.string().trim().max(150, 'At most 150 characters').optional(),
    phone: z
        .string()
        .trim()
        .refine((value) => !value || /^\+?[0-9 ()\-.]{6,20}$/.test(value), {
            message: 'Invalid phone number',
        })
        .optional(),
    address_1: z.string().trim().min(1, 'Address is required').max(200, 'At most 200 characters'),
    address_2: z.string().trim().max(200, 'At most 200 characters').optional(),
    city: z.string().trim().min(1, 'City is required').max(100, 'At most 100 characters'),
    province: z.string().trim().max(100, 'At most 100 characters').optional(),
    postal_code: z.string().trim().min(1, 'Postal code is required').max(20, 'At most 20 characters'),
    country_code: z.string().trim().length(2, 'Use a two-letter country code'),
    customer_note: z.string().trim().max(1000, 'At most 1000 characters').optional(),
});
type OrderForm = z.infer<typeof orderSchema>;

const store = useOrderStore();
const clientStore = useClientStore();
const productStore = useProductStore();
const router = useRouter();
const toast = useToast();

const form = ref<OrderForm>({
    customer_id: '',
    currency: 'eur',
    first_name: '',
    last_name: '',
    company: '',
    phone: '',
    address_1: '',
    address_2: '',
    city: '',
    province: '',
    postal_code: '',
    country_code: 'ma',
    customer_note: '',
});

const selectedProductId = ref<string | null>(null);
const selectedVariantId = ref<string | null>(null);
const quantity = ref(1);
const draftItems = ref<DraftLine[]>([]);
const fieldErrors = ref<Record<string, string>>({});
const submitting = ref(false);
const submitted = ref(false);
const formError = ref<string | null>(null);

const currencyOptions = [
    { label: 'EUR', value: 'eur' },
    { label: 'USD', value: 'usd' },
    { label: 'MAD', value: 'mad' },
];

const clientOptions = computed(() =>
    clientStore.items.map((client: Client) => ({
        label: `${[client.first_name, client.last_name].filter(Boolean).join(' ')} · ${client.email}`,
        value: client.id,
    })),
);

const productOptions = computed(() =>
    productStore.items.map((product) => ({
        label: product.title,
        value: product.id,
    })),
);

const availableVariants = computed<ProductVariant[]>(() => {
    const product = productStore.items.find((item) => item.id === selectedProductId.value);
    return product?.variants ?? [];
});

const variantOptions = computed(() =>
    availableVariants.value.map((variant) => ({
        label: `${variant.sku || variant.title}${variant.price?.amount !== undefined && variant.price?.amount !== null
            ? ` · ${formatCurrency(variant.price.amount, variant.price.currency_code)}`
            : ''}`,
        value: variant.id,
    })),
);

const hasDraft = computed(() =>
    !!form.value.customer_id ||
    !!form.value.address_1 ||
    draftItems.value.length > 0,
);

function addItem() {
    formError.value = null;
    const variant = availableVariants.value.find((item) => item.id === selectedVariantId.value);
    if (!variant) {
        formError.value = 'Select a product variant first';
        return;
    }
    if (!Number.isInteger(quantity.value) || quantity.value < 1 || quantity.value > 1000) {
        formError.value = 'Quantity must be between 1 and 1000';
        return;
    }
    const existing = draftItems.value.find((item) => item.variant_id === variant.id);
    if (existing) {
        if (existing.quantity + quantity.value > 1000) {
            formError.value = 'A product line cannot exceed 1000 units';
            return;
        }
        existing.quantity += quantity.value;
        return;
    }
    if (draftItems.value.length >= 50) {
        formError.value = 'An order can contain at most 50 product lines';
        return;
    }
    draftItems.value.push({
        variant_id: variant.id,
        quantity: quantity.value,
        product_title: productStore.items.find((item) => item.id === selectedProductId.value)?.title ?? variant.title,
        variant_title: variant.title,
        sku: variant.sku,
        unit_price: variant.price?.amount ?? 0,
    });
}

function removeItem(variantId: string) {
    draftItems.value = draftItems.value.filter((item) => item.variant_id !== variantId);
}

async function load() {
    try {
        await Promise.all([
            clientStore.fetchClients({ page: 1, limit: 100 }),
            productStore.fetchProducts({ limit: 100, status: 'published' }),
        ]);
    } catch {
        // Store errors are displayed inline.
    }
}

async function onSubmit(event: { values: OrderForm; valid: boolean }) {
    if (!event.valid) return;
    fieldErrors.value = {};
    formError.value = null;
    if (!draftItems.value.length) {
        formError.value = 'Add at least one item to the order';
        return;
    }

    submitting.value = true;
    try {
        const values = event.values;
        const created = await store.createOrder({
            customer_id: values.customer_id,
            currency: values.currency,
            items: draftItems.value.map((item) => ({
                variant_id: item.variant_id,
                quantity: item.quantity,
            })),
            shipping_address: {
                first_name: values.first_name,
                last_name: values.last_name,
                company: values.company || undefined,
                phone: values.phone || undefined,
                address_1: values.address_1,
                address_2: values.address_2 || undefined,
                city: values.city,
                province: values.province || undefined,
                postal_code: values.postal_code,
                country_code: values.country_code.toLowerCase(),
            },
            customer_note: values.customer_note || undefined,
        });
        submitted.value = true;
        toast.add({ severity: 'success', summary: 'Order created', life: 2500 });
        await router.push(`/orders/${created.id}`);
    } catch (error: unknown) {
        fieldErrors.value = apiErrorsByPath(error);
        formError.value = store.error ?? 'Could not create order';
    } finally {
        submitting.value = false;
    }
}

onBeforeRouteLeave(() => {
    if (!hasDraft.value || submitted.value) return true;
    return window.confirm('Discard this new order?');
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
        <div class="app-page__header mb-4">
            <h1 class="app-page__title">New order</h1>
            <p class="text-sm text-muted-color">Place an order on behalf of a client</p>
        </div>

        <Message v-if="clientStore.error || productStore.error || store.error || formError" severity="error" :summary="formError || store.error || clientStore.error || productStore.error || undefined" class="mb-4" />

        <Form :initialValues="form" :resolver="zodResolver(orderSchema)" @submit="onSubmit">
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <Card class="lg:col-span-2">
                    <template #title><h2 class="text-base font-semibold">Client & items</h2></template>
                    <template #content>
                        <FormField name="customer_id" v-slot="{ invalid, error }">
                            <label class="block text-sm font-medium mb-1">Client *</label>
                            <Select
                                name="customer_id"
                                :modelValue="form.customer_id"
                                @update:modelValue="form.customer_id = $event"
                                :options="clientOptions"
                                optionLabel="label"
                                optionValue="value"
                                filter
                                placeholder="Search clients"
                                fluid
                                :invalid="invalid || !!fieldErrors.customer_id"
                            />
                            <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                            <small v-else-if="fieldErrors.customer_id" class="text-red-500 block mt-1">{{ fieldErrors.customer_id }}</small>
                        </FormField>

                        <div class="grid grid-cols-1 md:grid-cols-4 gap-3 mt-4">
                            <div>
                                <label class="block text-sm font-medium mb-1">Product</label>
                                <Select
                                    v-model="selectedProductId"
                                    :options="productOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    filter
                                    placeholder="Select product"
                                    fluid
                                    @update:modelValue="selectedVariantId = null"
                                />
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Variant</label>
                                <Select
                                    v-model="selectedVariantId"
                                    :options="variantOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    placeholder="Select variant"
                                    fluid
                                />
                            </div>
                            <div>
                                <label class="block text-sm font-medium mb-1">Quantity</label>
                                <InputNumber v-model="quantity" :min="1" :max="1000" fluid showButtons />
                            </div>
                            <div class="flex items-end">
                                <Button label="Add item" icon="pi pi-plus" outlined @click="addItem" />
                            </div>
                        </div>

                        <div class="mt-5">
                            <DataTable :value="draftItems" dataKey="variant_id" sm:scrollable="true" scrollHeight="240px">
                                <template #empty>No items added yet.</template>
                                <Column field="product_title" header="Product" />
                                <Column field="variant_title" header="Variant" />
                                <Column field="sku" header="SKU">
                                    <template #body="{ data }">{{ data.sku || '—' }}</template>
                                </Column>
                                <Column field="quantity" header="Qty" bodyClass="text-right" />
                                <Column header="Unit price" bodyClass="text-right">
                                    <template #body="{ data }">{{ formatCurrency(data.unit_price, form.currency) }}</template>
                                </Column>
                                <Column header="">
                                    <template #body="{ data }">
                                        <Button
                                            icon="pi pi-trash"
                                            text
                                            rounded
                                            severity="danger"
                                            aria-label="Remove item"
                                            @click="removeItem(data.variant_id)"
                                        />
                                    </template>
                                </Column>
                            </DataTable>
                            <small v-if="fieldErrors.items" class="text-red-500 block mt-1">{{ fieldErrors.items }}</small>
                        </div>

                        <FormField name="customer_note" class="mt-5 block">
                            <label class="block text-sm font-medium mb-1">Customer note</label>
                            <Textarea name="customer_note" rows="3" fluid />
                        </FormField>
                    </template>
                </Card>

                <Card>
                    <template #title><h2 class="text-base font-semibold">Shipping address</h2></template>
                    <template #content>
                        <FormField name="currency" v-slot="{ invalid, error }">
                            <label class="block text-sm font-medium mb-1">Currency</label>
                            <Select
                                name="currency"
                                :options="currencyOptions"
                                optionLabel="label"
                                optionValue="value"
                                fluid
                                :invalid="invalid"
                            />
                            <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                        </FormField>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
                            <FormField name="first_name" v-slot="{ invalid, error }">
                                <label class="block text-sm font-medium mb-1">First name *</label>
                                <InputText name="first_name" fluid :invalid="invalid" />
                                <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                            </FormField>
                            <FormField name="last_name" v-slot="{ invalid, error }">
                                <label class="block text-sm font-medium mb-1">Last name *</label>
                                <InputText name="last_name" fluid :invalid="invalid" />
                                <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                            </FormField>
                            <FormField name="company">
                                <label class="block text-sm font-medium mb-1">Company</label>
                                <InputText name="company" fluid />
                            </FormField>
                            <FormField name="phone">
                                <label class="block text-sm font-medium mb-1">Phone</label>
                                <InputText name="phone" fluid />
                            </FormField>
                            <FormField name="address_1" v-slot="{ invalid, error }">
                                <label class="block text-sm font-medium mb-1">Address *</label>
                                <InputText name="address_1" fluid :invalid="invalid || !!fieldErrors['shipping_address.address_1']" />
                                <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                                <small v-else-if="fieldErrors['shipping_address.address_1']" class="text-red-500 block mt-1">
                                    {{ fieldErrors['shipping_address.address_1'] }}
                                </small>
                            </FormField>
                            <FormField name="address_2">
                                <label class="block text-sm font-medium mb-1">Address 2</label>
                                <InputText name="address_2" fluid />
                            </FormField>
                            <FormField name="city" v-slot="{ invalid, error }">
                                <label class="block text-sm font-medium mb-1">City *</label>
                                <InputText name="city" fluid :invalid="invalid" />
                                <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                            </FormField>
                            <FormField name="province">
                                <label class="block text-sm font-medium mb-1">Province</label>
                                <InputText name="province" fluid />
                            </FormField>
                            <FormField name="postal_code" v-slot="{ invalid, error }">
                                <label class="block text-sm font-medium mb-1">Postal code *</label>
                                <InputText name="postal_code" fluid :invalid="invalid" />
                                <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                            </FormField>
                            <FormField name="country_code" v-slot="{ invalid, error }">
                                <label class="block text-sm font-medium mb-1">Country code *</label>
                                <InputText name="country_code" fluid :invalid="invalid" />
                                <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                            </FormField>
                        </div>
                    </template>
                </Card>
            </div>

            <div class="flex justify-end gap-2 mt-5">
                <Button label="Cancel" text @click="router.push('/orders')" />
                <Button type="submit" label="Create order" icon="pi pi-check" :loading="submitting" />
            </div>
        </Form>
    </div>
</template>
