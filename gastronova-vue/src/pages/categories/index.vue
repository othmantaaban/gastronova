<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { Form, FormField } from '@primevue/forms';
import { useCategoryStore } from '@/stores/categories';
import { usePermissions } from '@/composables/usePermissions';
import { formatCurrency } from '@/utils/formatters';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Tag from 'primevue/tag';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Textarea from 'primevue/textarea';
import Select from 'primevue/select';
import Message from 'primevue/message';
import InputNumber from 'primevue/inputnumber';
import Checkbox from 'primevue/checkbox';
import { useRouter } from 'vue-router';

const store = useCategoryStore();
const { hasAuthorisations } = usePermissions();
const router = useRouter();

const isAdmin = computed(() => hasAuthorisations('admin'));
const showForm = ref(false);
const editing = ref(false);
const formId = ref<string | null>(null);
const submitting = ref(false);
const deleteConfirmId = ref<string | null>(null);

const categorySchema = z.object({
    name: z.string().min(1, 'Name is required'),
    handle: z.string().min(1, 'Handle is required'),
    description: z.string().optional(),
    parent_category_id: z.string().nullable().optional(),
    rank: z.coerce.number().optional(),
    is_active: z.boolean().optional(),
});

type CategoryForm = z.infer<typeof categorySchema>;

const initialForm: CategoryForm = {
    name: '',
    handle: '',
    description: '',
    parent_category_id: null,
    rank: 0,
    is_active: true,
};

const form = ref<CategoryForm>({ ...initialForm });

async function load() {
    await store.fetchCategories();
}

function openCreate() {
    editing.value = false;
    formId.value = null;
    form.value = { ...initialForm };
    showForm.value = true;
}

function openEdit(category: any) {
    editing.value = true;
    formId.value = category.id;
    form.value = {
        name: category.name,
        handle: category.handle,
        description: category.description ?? '',
        parent_category_id: category.parent_category_id ?? null,
        rank: category.rank ?? 0,
        is_active: category.is_active ?? true,
    };
    showForm.value = true;
}

async function onSubmit(e: { values: CategoryForm; valid: boolean }) {
    if (!e.valid) return;
    submitting.value = true;
    try {
        if (editing.value && formId.value) {
            await store.updateCategory(formId.value, e.values);
        } else {
            await store.createCategory(e.values);
        }
        showForm.value = false;
        await load();
    } catch {
        // error already set in store
    } finally {
        submitting.value = false;
    }
}

async function remove(category: any) {
    if (!window.confirm(`Delete category “${category.name}"?`)) return;
    try {
        await store.deleteCategory(category.id);
        await load();
    } catch {
        // error already set in store
    }
}

const parentOptions = computed(() =>
    store.items.map((c) => ({ label: c.name, value: c.id })),
);

onMounted(() => {
    void load();
});

</script>

<template>
    <div class="app-page p-4">
        <div class="app-page__header flex items-center justify-between mb-4">
            <div>
                <h1 class="app-page__title">Categories</h1>
                <p class="text-sm text-muted-color">Product categories tree</p>
            </div>
            <Button
                label="New category"
                icon="pi pi-plus"
                v-autorisation="'admin'"
                @click="openCreate"
            />
        </div>

        <Message v-if="store.error" severity="error" :summary="store.error" class="mb-4" />

        <DataTable
            :value="store.items"
            dataKey="id"
            sm:scrollable="true"
            scrollHeight="400px"
        >
            <Column field="name" header="Name" />
            <Column field="handle" header="Handle" />
            <Column field="description" header="Description" />
            <Column field="rank" header="Rank" bodyClass="text-right" />
            <Column header="Parent">
                <template #body="slotProps">
                    {{ slotProps.data.parent_category?.name ?? '—' }}
                </template>
            </Column>
            <Column header="Active">
                <template #body="slotProps">
                    <Tag :severity="slotProps.data.is_active ? 'success' : 'danger'">
                        {{ slotProps.data.is_active ? 'Active' : 'Inactive' }}
                    </Tag>
                </template>
            </Column>
            <Column header="Actions" styleClass="w-8rem">
                <template #body="slotProps">
                    <div class="flex gap-2">
                        <Button
                            icon="pi pi-pencil"
                            text
                            :disabled="!hasAuthorisations('admin')"
                            @click="openEdit(slotProps.data)"
                        />
                        <Button
                            icon="pi pi-trash"
                            text
                            severity="danger"
                            v-autorisation="'admin'"
                            @click="remove(slotProps.data)"
                        />
                    </div>
                </template>
            </Column>
        </DataTable>

        <Dialog
            v-model:visible="showForm"
            :header="editing ? 'Edit category' : 'New category'"
            :style="{ width: 'min(560px, 90vw)' }"
            :blockScroll="false"
            modal
        >
            <Form
                :key="formId ?? 'new'"
                :initialValues="form"
                :resolver="zodResolver(categorySchema)"
                @submit="onSubmit"
            >
                    <FormField name="name" v-slot="{ invalid, error }">
                        <label class="block text-sm font-medium mb-1">Name</label>
                        <InputText name="name" fluid />
                        <small v-if="invalid" class="text-red-500 text-sm block mt-1">{{ error?.message }}</small>
                    </FormField>
                    <FormField name="handle">
                        <label class="block text-sm font-medium mb-1">Handle</label>
                        <InputText name="handle" fluid placeholder="waffle-moulds" />
                    </FormField>
                    <FormField name="description">
                        <label class="block text-sm font-medium mb-1">Description</label>
                        <Textarea name="description" fluid />
                    </FormField>
                    <FormField name="parent_category_id">
                        <label class="block text-sm font-medium mb-1">Parent category</label>
                        <Select
                            name="parent_category_id"
                            :options="parentOptions"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="None"
                            clearable
                            fluid
                        />
                    </FormField>
                    <FormField name="rank">
                        <label class="block text-sm font-medium mb-1">Rank</label>
                        <InputNumber name="rank" mode="decimal" min="0" fluid />
                    </FormField>
                    <FormField name="is_active">
                        <span class="flex items-center gap-2">
                            <Checkbox name="is_active" inputId="is_active" :binary="true" />
                            <label for="is_active" class="text-sm">Active</label>
                        </span>
                    </FormField>
                    <div class="flex justify-end gap-2 mt-4">
                        <Button type="button" label="Cancel" @click="showForm = false" text />
                        <Button type="submit" :label="editing ? 'Save changes' : 'Create category'" :disabled="submitting" />
                    </div>
            </Form>
        </Dialog>
    </div>
</template>
