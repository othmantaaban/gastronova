<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { Form, FormField } from '@primevue/forms';
import { useAuthStore } from '@/stores/auth';
import { useStaffStore } from '@/stores/staff';
import { apiErrorsByPath, isConflict } from '@/services/api';
import type { CreateStaffPayload, StaffListParams, StaffUser } from '@/types';
import Button from 'primevue/button';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Paginator from 'primevue/paginator';
import Select from 'primevue/select';
import Skeleton from 'primevue/skeleton';
import Tag from 'primevue/tag';

const createSchema = z.object({
    email: z.string().trim().toLowerCase().email('Enter a valid email').max(254, 'Email is too long'),
    password: z
        .string()
        .min(10, 'At least 10 characters')
        .max(128, 'At most 128 characters')
        .regex(/[a-z]/, 'Needs a lowercase letter')
        .regex(/[A-Z]/, 'Needs an uppercase letter')
        .regex(/[0-9]/, 'Needs a digit'),
    first_name: z.string().trim().min(1, 'First name is required').max(100, 'At most 100 characters'),
    last_name: z.string().trim().min(1, 'Last name is required').max(100, 'At most 100 characters'),
    role: z.enum(['admin', 'staff']),
});
type CreateForm = z.infer<typeof createSchema>;

const store = useStaffStore();
const authStore = useAuthStore();
const router = useRouter();
const confirm = useConfirm();
const toast = useToast();

const q = ref('');
const roleFilter = ref<'all' | 'admin' | 'staff'>('all');
const statusFilter = ref<'all' | 'active' | 'inactive'>('all');
const page = ref(1);
const limit = ref(20);
const createDialog = ref(false);
const submitting = ref(false);
const fieldErrors = ref<Record<string, string>>({});
const form = ref<CreateForm>({
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    role: 'staff',
});

const roleOptions = [
    { label: 'All roles', value: 'all' },
    { label: 'Staff', value: 'staff' },
    { label: 'Admin', value: 'admin' },
];
const statusOptions = [
    { label: 'All statuses', value: 'all' },
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
];

const params = computed<StaffListParams>(() => ({
    page: page.value,
    limit: limit.value,
    q: q.value.trim() || undefined,
    role: roleFilter.value === 'all' ? undefined : roleFilter.value,
    status: statusFilter.value === 'all' ? undefined : statusFilter.value,
    sort: 'created_at',
    order: 'desc',
}));

async function load() {
    try {
        await store.fetchStaff(params.value);
    } catch {
        // Store error is displayed inline.
    }
}

function onPage(event: { first: number; rows: number }) {
    limit.value = event.rows;
    page.value = Math.floor(event.first / event.rows) + 1;
    void load();
}

function fullName(user: StaffUser): string {
    return [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email;
}

function openCreate() {
    fieldErrors.value = {};
    form.value = { email: '', password: '', first_name: '', last_name: '', role: 'staff' };
    createDialog.value = true;
}

async function submitCreate(event: { values: CreateForm; valid: boolean }) {
    if (!event.valid) return;
    fieldErrors.value = {};
    submitting.value = true;
    try {
        const payload: CreateStaffPayload = { ...event.values };
        const created = await store.createStaff(payload);
        createDialog.value = false;
        toast.add({ severity: 'success', summary: 'Staff account created', life: 2500 });
        await router.push(`/settings/staff/${created.id}`);
    } catch (error: unknown) {
        fieldErrors.value = apiErrorsByPath(error);
        if (isConflict(error)) {
            fieldErrors.value.email = store.error ?? 'An account with this email already exists';
        }
    } finally {
        submitting.value = false;
    }
}

function toggleStatus(user: StaffUser) {
    if (user.id === authStore.user?.id) return;
    const action = user.status === 'active' ? 'deactivate' : 'reactivate';
    confirm.require({
        message: `${action === 'deactivate' ? 'Deactivate' : 'Reactivate'} ${fullName(user)}?`,
        header: 'Confirm staff status change',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: action === 'deactivate' ? 'Deactivate' : 'Reactivate',
        rejectLabel: 'Cancel',
        acceptProps: { severity: action === 'deactivate' ? 'danger' : 'success' },
        rejectProps: { severity: 'secondary', outlined: true },
        accept: async () => {
            try {
                await store.setStatus(user.id, action);
                toast.add({ severity: 'success', summary: 'Staff status updated', life: 2500 });
                await load();
            } catch {
                toast.add({ severity: 'error', summary: 'Could not update staff status', detail: store.error ?? undefined, life: 4000 });
            }
        },
    });
}

onMounted(() => {
    void load();
});
</script>

<route lang="yaml">
meta:
  layout: default
  authorisations: ['admin']
</route>

<template>
    <div class="app-page p-4">
        <div class="app-page__header flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
                <h1 class="app-page__title">Staff accounts</h1>
                <p class="text-sm text-muted-color">Manage back-office access</p>
            </div>
            <Button label="Create staff" icon="pi pi-plus" @click="openCreate" />
        </div>

        <Message v-if="store.error" severity="error" :summary="store.error" class="mb-4" />

        <div class="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
            <InputText v-model="q" placeholder="Search name or email" @keyup.enter="load" />
            <Select v-model="roleFilter" :options="roleOptions" optionLabel="label" optionValue="value" />
            <Select v-model="statusFilter" :options="statusOptions" optionLabel="label" optionValue="value" />
            <Button label="Search" icon="pi pi-search" @click="load" />
        </div>

        <div v-if="store.loading && !store.items.length" class="space-y-2">
            <Skeleton v-for="n in 5" :key="n" height="3rem" />
        </div>
        <template v-else>
            <DataTable :value="store.items" dataKey="id" :loading="store.loading" sm:scrollable="true" scrollHeight="440px">
                <template #empty>No staff accounts found.</template>
                <Column header="Name">
                    <template #body="{ data }">
                        <button class="text-primary-600 hover:underline cursor-pointer" @click="router.push(`/settings/staff/${data.id}`)">
                            {{ fullName(data) }}
                        </button>
                    </template>
                </Column>
                <Column field="email" header="Email" />
                <Column field="role" header="Role">
                    <template #body="{ data }">
                        <Tag :severity="data.role === 'admin' ? 'info' : 'secondary'">{{ data.role }}</Tag>
                    </template>
                </Column>
                <Column field="status" header="Status">
                    <template #body="{ data }">
                        <Tag :severity="data.status === 'active' ? 'success' : 'danger'">{{ data.status }}</Tag>
                    </template>
                </Column>
                <Column header="Actions">
                    <template #body="{ data }">
                        <div class="flex gap-2">
                            <Button
                                icon="pi pi-eye"
                                text
                                rounded
                                severity="info"
                                aria-label="View staff"
                                @click="router.push(`/settings/staff/${data.id}`)"
                            />
                            <Button
                                v-if="data.id !== authStore.user?.id"
                                :icon="data.status === 'active' ? 'pi pi-ban' : 'pi pi-check'"
                                text
                                rounded
                                :severity="data.status === 'active' ? 'danger' : 'success'"
                                :aria-label="data.status === 'active' ? 'Deactivate' : 'Reactivate'"
                                @click="toggleStatus(data)"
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
                @page="onPage"
                class="mt-3"
            />
        </template>

        <Dialog v-model:visible="createDialog" modal header="Create staff account" class="w-full max-w-xl">
            <Form :initialValues="form" :resolver="zodResolver(createSchema)" @submit="submitCreate">
                <FormField name="first_name" v-slot="{ invalid, error }">
                    <label class="block text-sm font-medium mb-1">First name *</label>
                    <InputText name="first_name" fluid :invalid="invalid || !!fieldErrors.first_name" />
                    <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                    <small v-else-if="fieldErrors.first_name" class="text-red-500 block mt-1">{{ fieldErrors.first_name }}</small>
                </FormField>
                <FormField name="last_name" v-slot="{ invalid, error }">
                    <label class="block text-sm font-medium mb-1">Last name *</label>
                    <InputText name="last_name" fluid :invalid="invalid" />
                    <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                </FormField>
                <FormField name="email" v-slot="{ invalid, error }">
                    <label class="block text-sm font-medium mb-1">Email *</label>
                    <InputText name="email" fluid :invalid="invalid || !!fieldErrors.email" />
                    <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                    <small v-else-if="fieldErrors.email" class="text-red-500 block mt-1">{{ fieldErrors.email }}</small>
                </FormField>
                <FormField name="password" v-slot="{ invalid, error }">
                    <label class="block text-sm font-medium mb-1">Temporary password *</label>
                    <InputText name="password" type="password" fluid :invalid="invalid" />
                    <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                </FormField>
                <FormField name="role">
                    <label class="block text-sm font-medium mb-1">Role</label>
                    <Select
                        name="role"
                        :options="[{ label: 'Staff', value: 'staff' }, { label: 'Admin', value: 'admin' }]"
                        optionLabel="label"
                        optionValue="value"
                        fluid
                    />
                </FormField>
                <div class="flex justify-end gap-2 mt-5">
                    <Button type="button" label="Cancel" text @click="createDialog = false" />
                    <Button type="submit" label="Create" :loading="submitting" />
                </div>
            </Form>
        </Dialog>
    </div>
</template>
