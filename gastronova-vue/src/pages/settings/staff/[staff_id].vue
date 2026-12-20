<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { Form, FormField } from '@primevue/forms';
import { useAuthStore } from '@/stores/auth';
import { useStaffStore } from '@/stores/staff';
import { apiErrorsByPath, isNotFound } from '@/services/api';
import { formatDate } from '@/utils/date';
import type { StaffUser, UpdateStaffPayload } from '@/types';
import Button from 'primevue/button';
import Card from 'primevue/card';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import Skeleton from 'primevue/skeleton';
import Tag from 'primevue/tag';

const editSchema = z.object({
    first_name: z.string().trim().min(1, 'First name is required').max(100, 'At most 100 characters'),
    last_name: z.string().trim().min(1, 'Last name is required').max(100, 'At most 100 characters'),
    role: z.enum(['admin', 'staff']),
});
type EditForm = z.infer<typeof editSchema>;

const store = useStaffStore();
const authStore = useAuthStore();
const route = useRoute();
const router = useRouter();
const toast = useToast();
const confirm = useConfirm();

const member = ref<StaffUser | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);
const editDialog = ref(false);
const submitting = ref(false);
const fieldErrors = ref<Record<string, string>>({});
const editForm = ref<EditForm>({ first_name: '', last_name: '', role: 'staff' });
const originalForm = ref<EditForm>({ ...editForm.value });

const staffId = computed(() => {
    const value = route.params.staff_id;
    return typeof value === 'string' ? value : Array.isArray(value) ? value[0] ?? '' : '';
});
const isSelf = computed(() => !!member.value && member.value.id === authStore.user?.id);
const editDirty = computed(
    () => editDialog.value && JSON.stringify(editForm.value) !== JSON.stringify(originalForm.value),
);

async function load() {
    if (!staffId.value) return;
    loading.value = true;
    error.value = null;
    try {
        member.value = await store.fetchStaffMember(staffId.value);
        const form: EditForm = {
            first_name: member.value.first_name ?? '',
            last_name: member.value.last_name ?? '',
            role: member.value.role,
        };
        editForm.value = form;
        originalForm.value = { ...form };
    } catch (loadError: unknown) {
        error.value = store.error ?? 'Could not load staff member';
        if (isNotFound(loadError)) {
            toast.add({ severity: 'warn', summary: 'Staff member not found', life: 2500 });
            await router.replace('/settings/staff');
        }
    } finally {
        loading.value = false;
    }
}

function openEdit() {
    fieldErrors.value = {};
    editDialog.value = true;
}

async function submitEdit(event: { values: EditForm; valid: boolean }) {
    if (!event.valid || !member.value) return;
    fieldErrors.value = {};
    const payload: UpdateStaffPayload = {};
    if (event.values.first_name !== originalForm.value.first_name) payload.first_name = event.values.first_name;
    if (event.values.last_name !== originalForm.value.last_name) payload.last_name = event.values.last_name;
    if (event.values.role !== originalForm.value.role) payload.role = event.values.role;
    if (!Object.keys(payload).length) {
        editDialog.value = false;
        return;
    }

    submitting.value = true;
    try {
        member.value = await store.updateStaff(member.value.id, payload);
        const form: EditForm = {
            first_name: member.value.first_name ?? '',
            last_name: member.value.last_name ?? '',
            role: member.value.role,
        };
        editForm.value = form;
        originalForm.value = { ...form };
        editDialog.value = false;
        toast.add({ severity: 'success', summary: 'Staff member updated', life: 2500 });
    } catch (updateError: unknown) {
        fieldErrors.value = apiErrorsByPath(updateError);
        toast.add({ severity: 'error', summary: 'Could not update staff member', detail: store.error ?? undefined, life: 4000 });
    } finally {
        submitting.value = false;
    }
}

function toggleStatus() {
    if (!member.value || isSelf.value) return;
    const action = member.value.status === 'active' ? 'deactivate' : 'reactivate';
    confirm.require({
        message: `${action === 'deactivate' ? 'Deactivate' : 'Reactivate'} this staff account?`,
        header: 'Confirm staff status change',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: action === 'deactivate' ? 'Deactivate' : 'Reactivate',
        rejectLabel: 'Cancel',
        acceptProps: { severity: action === 'deactivate' ? 'danger' : 'success' },
        rejectProps: { severity: 'secondary', outlined: true },
        accept: async () => {
            try {
                member.value = await store.setStatus(member.value!.id, action);
                toast.add({ severity: 'success', summary: 'Staff status updated', life: 2500 });
            } catch {
                toast.add({ severity: 'error', summary: 'Could not update staff status', detail: store.error ?? undefined, life: 4000 });
            }
        },
    });
}

watch(staffId, (id, previous) => {
    if (id && id !== previous) void load();
});

onBeforeRouteLeave(() => {
    if (!editDirty.value) return true;
    return window.confirm('Discard unsaved staff changes?');
});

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
        <Button label="Back to staff" icon="pi pi-arrow-left" text @click="router.push('/settings/staff')" />

        <div v-if="loading && !member" class="mt-4 space-y-3">
            <Skeleton height="6rem" />
            <Skeleton height="12rem" />
        </div>

        <template v-else-if="member">
            <div class="app-page__header flex flex-wrap items-center justify-between gap-3 mt-2 mb-4">
                <div>
                    <h1 class="app-page__title">{{ member.first_name }} {{ member.last_name }}</h1>
                    <p class="text-sm text-muted-color">{{ member.email }}</p>
                </div>
                <div class="flex gap-2">
                    <Tag :severity="member.role === 'admin' ? 'info' : 'secondary'">{{ member.role }}</Tag>
                    <Tag :severity="member.status === 'active' ? 'success' : 'danger'">{{ member.status }}</Tag>
                </div>
            </div>

            <Message v-if="error" severity="error" :summary="error" class="mb-4" />

            <div class="flex flex-wrap gap-2 mb-5">
                <Button label="Edit" icon="pi pi-pencil" outlined @click="openEdit" />
                <Button
                    v-if="!isSelf"
                    :label="member.status === 'active' ? 'Deactivate' : 'Reactivate'"
                    :icon="member.status === 'active' ? 'pi pi-ban' : 'pi pi-check'"
                    :severity="member.status === 'active' ? 'danger' : 'success'"
                    outlined
                    @click="toggleStatus"
                />
            </div>

            <Card>
                <template #title><h2 class="text-base font-semibold">Account details</h2></template>
                <template #content>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div><span class="text-muted-color">Email:</span> {{ member.email }}</div>
                        <div><span class="text-muted-color">Role:</span> {{ member.role }}</div>
                        <div><span class="text-muted-color">Status:</span> {{ member.status }}</div>
                        <div><span class="text-muted-color">Created:</span> {{ formatDate(member.created_at) }}</div>
                        <div><span class="text-muted-color">Updated:</span> {{ formatDate(member.updated_at) }}</div>
                    </div>
                </template>
            </Card>
        </template>

        <Dialog v-model:visible="editDialog" modal header="Edit staff member" class="w-full max-w-xl">
            <Form :initialValues="editForm" :resolver="zodResolver(editSchema)" @submit="submitEdit">
                <FormField name="first_name" v-slot="{ invalid, error: fieldError }">
                    <label class="block text-sm font-medium mb-1">First name *</label>
                    <InputText name="first_name" fluid :invalid="invalid || !!fieldErrors.first_name" />
                    <small v-if="invalid" class="text-red-500 block mt-1">{{ fieldError?.message }}</small>
                    <small v-else-if="fieldErrors.first_name" class="text-red-500 block mt-1">{{ fieldErrors.first_name }}</small>
                </FormField>
                <FormField name="last_name" v-slot="{ invalid, error: fieldError }">
                    <label class="block text-sm font-medium mb-1">Last name *</label>
                    <InputText name="last_name" fluid :invalid="invalid" />
                    <small v-if="invalid" class="text-red-500 block mt-1">{{ fieldError?.message }}</small>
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
                    <Button type="button" label="Cancel" text @click="editDialog = false" />
                    <Button type="submit" label="Save" :loading="submitting" />
                </div>
            </Form>
        </Dialog>
    </div>
</template>
