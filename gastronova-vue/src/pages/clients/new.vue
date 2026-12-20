<script setup lang="ts">
import { ref } from 'vue';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { Form, FormField } from '@primevue/forms';
import { useClientStore } from '@/stores/clients';
import { useRouter } from 'vue-router';
import InputText from 'primevue/inputtext';
import Textarea from 'primevue/textarea';
import Button from 'primevue/button';
import Card from 'primevue/card';
import Message from 'primevue/message';
import InputNumber from 'primevue/inputnumber';
import { formatCurrency } from '@/utils/formatters';

const store = useClientStore();
const router = useRouter();
const submitting = ref(false);

const clientSchema = z.object({
    email: z.string().email('Please enter a valid email address'),
    first_name: z.string().min(1, 'First name is required'),
    last_name: z.string().min(1, 'Last name is required'),
    company_name: z.string().optional(),
    phone: z.string().optional(),
    tags: z.string().optional(),
    notes: z.string().optional(),
});

type ClientForm = z.infer<typeof clientSchema>;

const form = ref<ClientForm>({
    email: '',
    first_name: '',
    last_name: '',
    company_name: '',
    phone: '',
    tags: '',
    notes: '',
});

async function onSubmit(e: { values: ClientForm; valid: boolean }) {
    if (!e.valid) return;
    submitting.value = true;
    try {
        const body = { ...e.values, tags: e.values.tags ? e.values.tags.split(',').map((t) => t.trim()).filter(Boolean) : [] };
        const created = await store.createClient(body);
        await router.push(`/clients/${created.id}`);
    } catch {
        // store error already set
    } finally {
        submitting.value = false;
    }
}

</script>

<route lang="yaml">
meta:
  layout: default
  authorisations: ['admin', 'staff']
</route>

<template>
    <div class="app-page p-4">
        <div class="app-page__header mb-4">
            <h1 class="app-page__title">New client</h1>
            <p class="text-sm text-muted-color">Create client record (no login account)</p>
        </div>

        <Message v-if="store.error" severity="error" :summary="store.error" class="mb-4" />

        <Card class="max-w-2xl">
            <template #content>
                <Form :initialValues="form" :resolver="zodResolver(clientSchema)" @submit="onSubmit">
                    <FormField name="email" v-slot="{ invalid, error }">
                        <label class="block text-sm font-medium mb-1">Email</label>
                        <InputText name="email" fluid :invalid="invalid" placeholder="you@example.com" autocomplete="email" />
                        <small v-if="invalid" class="text-red-500 text-sm block mt-1">{{ error?.message }}</small>
                    </FormField>
                    <div class="grid grid-cols-2 gap-4 mb-4">
                        <FormField name="first_name" v-slot="{ invalid, error }">
                            <label class="block text-sm font-medium mb-1">First name</label>
                            <InputText name="first_name" fluid :invalid="invalid" />
                            <small v-if="invalid" class="text-red-500 text-sm block mt-1">{{ error?.message }}</small>
                        </FormField>
                        <FormField name="last_name" v-slot="{ invalid, error }">
                            <label class="block text-sm font-medium mb-1">Last name</label>
                            <InputText name="last_name" fluid :invalid="invalid" />
                            <small v-if="invalid" class="text-red-500 text-sm block mt-1">{{ error?.message }}</small>
                        </FormField>
                    </div>
                    <FormField name="company_name">
                        <label class="block text-sm font-medium mb-1">Company name</label>
                        <InputText name="company_name" fluid placeholder="e.g. Boulangerie Laurent" />
                    </FormField>
                    <FormField name="phone">
                        <label class="block text-sm font-medium mb-1">Phone</label>
                        <InputText name="phone" fluid placeholder="+212 6 00 00 00 00" />
                    </FormField>
                    <FormField name="tags">
                        <label class="block text-sm font-medium mb-1">Tags</label>
                        <InputText name="tags" fluid placeholder="walk-in, vip" />
                        <p class="text-xs text-muted-color mt-1">Comma-separated tags</p>
                    </FormField>
                    <FormField name="notes">
                        <label class="block text-sm font-medium mb-1">Notes</label>
                        <Textarea name="notes" fluid rows="3" />
                    </FormField>
                    <div class="flex justify-end mt-6">
                        <Button type="submit" label="Create client" :disabled="submitting" />
                    </div>
                </Form>
            </template>
        </Card>
    </div>
</template>
