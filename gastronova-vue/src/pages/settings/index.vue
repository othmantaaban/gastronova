<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { useToast } from 'primevue/usetoast';
import { z } from 'zod';
import { zodResolver } from '@primevue/forms/resolvers/zod';
import { Form, FormField } from '@primevue/forms';
import { useAccountStore } from '@/stores/account';
import { apiErrorsByPath } from '@/services/api';
import type { AccountProfile, UpdateAccountPayload } from '@/types';
import Button from 'primevue/button';
import Card from 'primevue/card';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Skeleton from 'primevue/skeleton';
import Tab from 'primevue/tab';
import TabList from 'primevue/tablist';
import TabPanel from 'primevue/tabpanel';
import TabPanels from 'primevue/tabpanels';
import Tabs from 'primevue/tabs';

const profileSchema = z.object({
    first_name: z.string().trim().min(1, 'First name is required').max(100, 'At most 100 characters'),
    last_name: z.string().trim().min(1, 'Last name is required').max(100, 'At most 100 characters'),
    phone: z
        .string()
        .trim()
        .refine((value) => !value || /^\+?[0-9 ()\-.]{6,20}$/.test(value), {
            message: 'Invalid phone number',
        })
        .optional(),
    company_name: z.string().trim().max(150, 'At most 150 characters').optional(),
});
type ProfileForm = z.infer<typeof profileSchema>;

const passwordSchema = z
    .object({
        current_password: z.string().min(1, 'Current password is required').max(128, 'At most 128 characters'),
        new_password: z
            .string()
            .min(10, 'At least 10 characters')
            .max(128, 'At most 128 characters')
            .regex(/[a-z]/, 'Needs a lowercase letter')
            .regex(/[A-Z]/, 'Needs an uppercase letter')
            .regex(/[0-9]/, 'Needs a digit'),
        confirm_password: z.string().min(1, 'Confirm your new password'),
    })
    .refine((value) => value.new_password === value.confirm_password, {
        path: ['confirm_password'],
        message: 'Passwords do not match',
    });
type PasswordForm = z.infer<typeof passwordSchema>;

const store = useAccountStore();
const route = useRoute();
const router = useRouter();
const toast = useToast();

const activeTab = ref<string>(route.query.tab === 'security' ? 'security' : 'profile');
const profileForm = ref<ProfileForm>({ first_name: '', last_name: '', phone: '', company_name: '' });
const originalProfile = ref<ProfileForm>({ ...profileForm.value });
const passwordForm = ref<PasswordForm>({
    current_password: '',
    new_password: '',
    confirm_password: '',
});
const fieldErrors = ref<Record<string, string>>({});

const isClient = computed(() => store.profile?.role === 'client');
const profileDirty = computed(
    () => JSON.stringify(profileForm.value) !== JSON.stringify(originalProfile.value),
);

function formFromProfile(profile: AccountProfile): ProfileForm {
    return {
        first_name: profile.first_name ?? '',
        last_name: profile.last_name ?? '',
        phone: profile.phone ?? '',
        company_name: profile.company_name ?? '',
    };
}

async function load() {
    try {
        const profile = await store.fetchProfile();
        const form = formFromProfile(profile);
        profileForm.value = form;
        originalProfile.value = { ...form };
    } catch {
        // Store error is displayed inline.
    }
}

async function saveProfile(event: { values: ProfileForm; valid: boolean }) {
    if (!event.valid) return;
    fieldErrors.value = {};
    const payload: UpdateAccountPayload = {
        first_name: event.values.first_name,
        last_name: event.values.last_name,
    };
    if (isClient.value) {
        payload.phone = event.values.phone?.trim() || null;
        payload.company_name = event.values.company_name?.trim() || null;
    }
    try {
        const profile = await store.updateProfile(payload);
        const form = formFromProfile(profile);
        profileForm.value = form;
        originalProfile.value = { ...form };
        toast.add({ severity: 'success', summary: 'Profile updated', life: 2500 });
    } catch (error: unknown) {
        fieldErrors.value = apiErrorsByPath(error);
        toast.add({ severity: 'error', summary: 'Could not save profile', detail: store.error ?? undefined, life: 4000 });
    }
}

async function changePassword(event: { values: PasswordForm; valid: boolean }) {
    if (!event.valid) return;
    fieldErrors.value = {};
    try {
        const message = await store.changePassword({
            current_password: event.values.current_password,
            new_password: event.values.new_password,
        });
        passwordForm.value = { current_password: '', new_password: '', confirm_password: '' };
        toast.add({ severity: 'success', summary: 'Password changed', detail: message, life: 4000 });
    } catch (error: unknown) {
        fieldErrors.value = apiErrorsByPath(error);
        toast.add({ severity: 'error', summary: 'Could not change password', detail: store.error ?? undefined, life: 4000 });
    }
}

watch(activeTab, (value) => {
    void router.replace({ query: { tab: value } });
});

onBeforeRouteLeave(() => {
    if (!profileDirty.value) return true;
    return window.confirm('Discard unsaved profile changes?');
});

onMounted(() => {
    void load();
});
</script>

<route lang="yaml">
meta:
  layout: default
  authorisations: ['admin', 'staff', 'client']
</route>

<template>
    <div class="app-page p-4 max-w-4xl mx-auto">
        <div class="app-page__header mb-4">
            <h1 class="app-page__title">Account settings</h1>
            <p class="text-sm text-muted-color">Manage your personal information and password</p>
        </div>

        <Message v-if="store.error" severity="error" :summary="store.error" class="mb-4" />

        <div v-if="store.loading && !store.profile" class="space-y-3">
            <Skeleton height="3rem" />
            <Skeleton height="16rem" />
        </div>

        <Tabs v-else v-model:value="activeTab">
            <TabList>
                <Tab value="profile">Personal information</Tab>
                <Tab value="security">Password & security</Tab>
            </TabList>
            <TabPanels>
                <TabPanel value="profile">
                    <Card class="mt-3">
                        <template #title><h2 class="text-base font-semibold">Personal information</h2></template>
                        <template #content>
                            <p v-if="store.profile" class="text-sm text-muted-color mb-4">
                                Signed in as {{ store.profile.email }} ({{ store.profile.role }})
                            </p>
                            <Form
                                v-if="store.profile"
                                :key="store.profile.id"
                                :initialValues="profileForm"
                                :resolver="zodResolver(profileSchema)"
                                @submit="saveProfile"
                            >
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <FormField name="first_name" v-slot="{ invalid, error }">
                                        <label class="block text-sm font-medium mb-1">First name *</label>
                                        <InputText name="first_name" fluid :invalid="invalid || !!fieldErrors.first_name" />
                                        <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                                        <small v-else-if="fieldErrors.first_name" class="text-red-500 block mt-1">{{ fieldErrors.first_name }}</small>
                                    </FormField>
                                    <FormField name="last_name" v-slot="{ invalid, error }">
                                        <label class="block text-sm font-medium mb-1">Last name *</label>
                                        <InputText name="last_name" fluid :invalid="invalid || !!fieldErrors.last_name" />
                                        <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                                        <small v-else-if="fieldErrors.last_name" class="text-red-500 block mt-1">{{ fieldErrors.last_name }}</small>
                                    </FormField>
                                    <template v-if="isClient">
                                        <FormField name="phone">
                                            <label class="block text-sm font-medium mb-1">Phone</label>
                                            <InputText name="phone" fluid />
                                        </FormField>
                                        <FormField name="company_name">
                                            <label class="block text-sm font-medium mb-1">Company</label>
                                            <InputText name="company_name" fluid />
                                        </FormField>
                                    </template>
                                </div>
                                <div class="flex justify-end mt-5">
                                    <Button type="submit" label="Save changes" icon="pi pi-check" :loading="store.saving" />
                                </div>
                            </Form>
                        </template>
                    </Card>
                </TabPanel>

                <TabPanel value="security">
                    <Card class="mt-3">
                        <template #title><h2 class="text-base font-semibold">Change password</h2></template>
                        <template #content>
                            <p class="text-sm text-muted-color mb-4">
                                Changing your password signs out your other active sessions.
                            </p>
                            <Form
                                :key="'password'"
                                :initialValues="passwordForm"
                                :resolver="zodResolver(passwordSchema)"
                                @submit="changePassword"
                            >
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <FormField name="current_password" v-slot="{ invalid, error }">
                                        <label class="block text-sm font-medium mb-1">Current password *</label>
                                        <InputText name="current_password" type="password" fluid :invalid="invalid || !!fieldErrors.current_password" />
                                        <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                                        <small v-else-if="fieldErrors.current_password" class="text-red-500 block mt-1">{{ fieldErrors.current_password }}</small>
                                    </FormField>
                                    <div></div>
                                    <FormField name="new_password" v-slot="{ invalid, error }">
                                        <label class="block text-sm font-medium mb-1">New password *</label>
                                        <InputText name="new_password" type="password" fluid :invalid="invalid" />
                                        <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                                    </FormField>
                                    <FormField name="confirm_password" v-slot="{ invalid, error }">
                                        <label class="block text-sm font-medium mb-1">Confirm new password *</label>
                                        <InputText name="confirm_password" type="password" fluid :invalid="invalid" />
                                        <small v-if="invalid" class="text-red-500 block mt-1">{{ error?.message }}</small>
                                    </FormField>
                                </div>
                                <div class="flex justify-end mt-5">
                                    <Button type="submit" label="Change password" icon="pi pi-lock" :loading="store.saving" />
                                </div>
                            </Form>
                        </template>
                    </Card>
                </TabPanel>
            </TabPanels>
        </Tabs>
    </div>
</template>
