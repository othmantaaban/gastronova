<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { Form, FormField } from '@primevue/forms';
import { useClientStore } from '@/stores/clients';
import { usePermissions } from '@/composables/usePermissions';
import { useRoute, useRouter } from 'vue-router';
import { formatCurrency } from '@/utils/formatters';
import { severityFor } from '@/constants/statuses';
import Card from 'primevue/card';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Tag from 'primevue/tag';
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Textarea from 'primevue/textarea';
import Select from 'primevue/select';
import Message from 'primevue/message';
import InputNumber from 'primevue/inputnumber';

const store = useClientStore();
const { hasAuthorisations } = usePermissions();
const route = useRoute();
const router = useRouter();

const clientId = ref(route.params.client_id as string);
const client = ref<any>(null);
const orders = ref<any[]>([]);
const editingProfile = ref(false);
const submitting = ref(false);

const profileSchema = z.object({
    tax_id: z.string().optional(),
    preferred_language: z.string().optional(),
    preferred_currency: z.string().optional(),
    tags: z.string().optional(),
    notes: z.string().optional(),
});
type ProfileForm = z.infer<typeof profileSchema>;

const profileForm = ref<ProfileForm>({
    tax_id: '',
    preferred_language: '',
    preferred_currency: '',
    tags: '',
    notes: '',
});

const clientStatus = computed(() => client.value?.status ?? client.value?.profile?.status ?? 'active');

async function load() {
    client.value = await store.fetchClient(clientId.value);
    profileForm.value = {
        tax_id: client.value?.profile?.tax_id ?? '',
        preferred_language: client.value?.profile?.preferred_language ?? '',
        preferred_currency: client.value?.profile?.preferred_currency ?? '',
        tags: (client.value?.profile?.tags ?? []).join(', '),
        notes: client.value?.profile?.notes ?? '',
    };
    const res = await store.fetchClientOrders(clientId.value);
    orders.value = res;
}

function statusSeverity(status: string) {
    return severityFor(status);
}

async function saveProfile() {
    submitting.value = true;
    try {
        const body: any = {
            tax_id: profileForm.value.tax_id || undefined,
            preferred_language: profileForm.value.preferred_language || undefined,
            preferred_currency: profileForm.value.preferred_currency || undefined,
            notes: profileForm.value.notes || undefined,
        };
        if (profileForm.value.tags) {
            body.tags = profileForm.value.tags.split(',').map((t) => t.trim()).filter(Boolean);
        }
        await store.updateClient(clientId.value, body);
        editingProfile.value = false;
        await load();
    } catch {
        // store error already set
    } finally {
        submitting.value = false;
    }
}

async function toggleStatus(action: 'deactivate' | 'reactivate') {
    if (!window.confirm(action === 'deactivate' ? 'Archive this client?' : 'Reactivate this client?')) return;
    try {
        await store.setClientStatus(clientId.value, action);
        await load();
    } catch {
        // store error already set
    }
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
        <div v-if="!client" class="text-sm text-muted-color">Loading…</div>

        <div v-else class="app-page__header flex items-center justify-between mb-4">
            <div>
                <h1 class="app-page__title">{{ client.first_name }} {{ client.last_name }}</h1>
                <p class="text-sm text-muted-color">{{ client.company_name }} · {{ client.email }}</p>
            </div>
            <div class="flex gap-2">
                <Button
                    label="Deactivate"
                    severity="danger"
                    icon="pi pi-times"
                    v-if="clientStatus === 'active'"
                    v-autorisation="'admin'"
                    @click="toggleStatus('deactivate')"
                />
                <Button
                    label="Reactivate"
                    severity="success"
                    icon="pi pi-check"
                    v-else
                    v-autorisation="'admin'"
                    @click="toggleStatus('reactivate')"
                />
                <Button
                    label="Edit profile"
                    icon="pi pi-pencil"
                    :disabled="editingProfile"
                    @click="editingProfile = true"
                />
            </div>
        </div>

        <Message v-if="store.error" severity="error" :summary="store.error" class="mb-4" />

        <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card>
                <template #title>
                    <h2 class="text-lg font-semibold">Status</h2>
                </template>
                <Tag :severity="clientStatus === 'active' ? 'success' : 'danger'" class="text-xl">
                    {{ clientStatus }}
                </Tag>
                <div class="text-xs text-muted-color mt-2">has_login: {{ client.has_login }}</div>
            </Card>
            <Card>
                <template #title>
                    <h2 class="text-lg font-semibold">Orders</h2>
                </template>
                <div class="text-3xl font-semibold mt-2">{{ client.stats.order_count }}</div>
            </Card>
            <Card v-for="(currency, idx) of Object.keys(client.stats.total_spend_by_currency)" :key="currency">
                <template #title>
                    <h2 class="text-lg font-semibold">Spend {{ currency.toUpperCase() }}</h2>
                </template>
                <div class="text-3xl font-semibold mt-2">
                    {{ formatCurrency(client.stats.total_spend_by_currency[currency], currency) }}
                </div>
                <div class="text-xs text-muted-color mt-1">
                    AOV {{ formatCurrency(client.stats.average_order_value_by_currency[currency], currency) }}
                </div>
            </Card>
        </div>

        <Card>
            <template #title>
                <h2 class="text-lg font-semibold">Profile</h2>
            </template>
            <div class="mt-4">
                <Form v-if="editingProfile" :initialValues="profileForm" :resolver="zodResolver(profileSchema)" @submit="saveProfile">
                    <FormField name="tax_id">
                        <label class="block text-sm font-medium mb-1">Tax ID</label>
                        <InputText name="tax_id" fluid />
                    </FormField>
                    <div class="grid grid-cols-3 gap-4 mb-4">
                        <FormField name="preferred_language">
                            <label class="block text-sm font-medium mb-1">Language</label>
                            <InputText name="preferred_language" fluid />
                        </FormField>
                        <FormField name="preferred_currency">
                            <label class="block text-sm font-medium mb-1">Currency</label>
                            <Select name="preferred_currency" :options="[{label:'EUR',value:'eur'},{label:'USD',value:'usd'},{label:'MAD',value:'mad'}]" optionLabel="label" optionValue="value" fluid />
                        </FormField>
                        <FormField name="notes">
                            <label class="block text-sm font-medium mb-1">Notes</label>
                            <Textarea name="notes" fluid rows="2" />
                        </FormField>
                    </div>
                    <FormField name="tags">
                        <label class="block text-sm font-medium mb-1">Tags</label>
                        <InputText name="tags" fluid />
                        <p class="text-xs text-muted-color mt-1">Comma-separated</p>
                    </FormField>
                    <div class="flex justify-end gap-2 mt-4">
                        <Button type="button" label="Cancel" text @click="editingProfile = false" />
                        <Button type="submit" label="Save" :disabled="submitting" />
                    </div>
                </Form>
                <div v-else class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div><span class="font-medium">Email:</span> {{ client.email }}</div>
                    <div><span class="font-medium">Phone:</span> {{ client.phone ?? '—' }}</div>
                    <div><span class="font-medium">Company:</span> {{ client.company_name ?? '—' }}</div>
                    <div><span class="font-medium">Tax ID:</span> {{ client.profile?.tax_id ?? '—' }}</div>
                    <div><span class="font-medium">Language:</span> {{ client.profile?.preferred_language ?? '—' }}</div>
                    <div><span class="font-medium">Currency:</span> {{ client.profile?.preferred_currency ?? '—' }}</div>
                    <div><span class="font-medium">Status:</span> {{ clientStatus }}</div>
                    <div><span class="font-medium">Tags:</span> {{ (client.profile?.tags ?? []).join(', ') || '—' }}</div>
                    <div v-if="client.profile?.notes"><span class="font-medium">Notes:</span> {{ client.profile.notes }}</div>
                </div>
            </div>
        </Card>

        <Card>
            <template #title>
                <h2 class="text-lg font-semibold">Addresses</h2>
            </template>
            <div class="mt-4">
                <DataTable :value="client.addresses" dataKey="id" sm:scrollable="true" scrollHeight="220px">
                    <Column field="address_name" header="Name" />
                    <Column field="address_1" header="Address" />
                    <Column field="city" header="City" />
                    <Column field="postal_code" header="Postal code" />
                    <Column field="country_code" header="Country" />
                </DataTable>
                <div v-if="!client.addresses?.length" class="text-sm text-muted-color mt-2">No addresses on file.</div>
            </div>
        </Card>

        <Card>
            <template #title>
                <h2 class="text-lg font-semibold">Recent orders</h2>
            </template>
            <div class="mt-4">
                <DataTable :value="orders" dataKey="id" sm:scrollable="true" scrollHeight="220px">
                    <Column field="display_id" header="Order" bodyClass="text-right" />
                    <Column field="status" header="Status">
                        <template #body="slotProps">
                            <Tag :severity="statusSeverity(slotProps.data.status)">
                                {{ slotProps.data.status }}
                            </Tag>
                        </template>
                    </Column>
                    <Column field="total" header="Total" bodyClass="text-right">
                        <template #body="slotProps">
                            {{ formatCurrency(slotProps.data.total, slotProps.data.currency_code) }}
                        </template>
                    </Column>
                    <Column field="placed_at" header="Placed at" />
                </DataTable>
                <div v-if="!orders.length" class="text-sm text-muted-color mt-2">No orders.</div>
            </div>
        </Card>
    </div>
</template>
