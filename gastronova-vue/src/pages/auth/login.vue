<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { z } from 'zod'
import { zodResolver } from '@primevue/forms/resolvers/zod'
import { Form, FormField } from '@primevue/forms'
import { useAuthStore } from '@/stores/auth'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button'
import Card from 'primevue/card'
import Message from 'primevue/message'

const router = useRouter()
const authStore = useAuthStore()

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

type LoginForm = z.infer<typeof loginSchema>

const submitMessage = ref<{ severity: 'info' | 'error' | 'warn' | 'success'; summary: string; detail: string } | null>(null)

const onSubmit = async (e: { values: LoginForm; valid: boolean; errors: Record<string, string[]>; reset: () => void }) => {
  if (!e.valid) return

  submitMessage.value = null

  try {
    await authStore.login(e.values)
    await router.push('/dashboard')
  } catch (error: any) {
    const message = error.response?.data?.error?.message || error.message || 'Login failed'
    submitMessage.value = {
      severity: 'error',
      summary: 'Login failed',
      detail: message,
    }
  }
}
</script>

<route lang="yaml">
meta:
  layout: auth
</route>

<template>
  <div class="flex min-h-screen items-center justify-center p-4">
    <Card class="max-w-md w-full">
      <template #title>
        <h1 class="text-2xl font-semibold text-center">Sign in</h1>
      </template>

      <template #content>
        <Form :initialValues="{ email: '', password: '' }" :resolver="zodResolver(loginSchema)" @submit="onSubmit">
          <FormField name="email" v-slot="{ invalid, error }">
            <label for="email" class="block text-sm font-medium mb-1">Email</label>
            <InputText id="email" name="email" fluid :invalid="invalid" placeholder="you@example.com" autocomplete="email" />
            <small v-if="error" class="text-red-500 text-sm block mt-1">{{ error?.message ?? '' }}</small>
          </FormField>

          <FormField name="password" v-slot="{ invalid, error }">
            <label for="password" class="block text-sm font-medium mb-1">Password</label>
            <InputText id="password" name="password" type="password" fluid :invalid="invalid" placeholder="••••••••" autocomplete="current-password" />
            <small v-if="error" class="text-red-500 text-sm block mt-1">{{ error?.message ?? '' }}</small>
          </FormField>

          <Message v-if="submitMessage" :severity="submitMessage.severity" :summary="submitMessage.summary" :detail="submitMessage.detail" class="mt-4" />

          <div class="flex items-center justify-between mt-4">
            <RouterLink to="/auth/forgotpassword" class="text-sm text-primary-600 hover:underline">Forgot password?</RouterLink>
          </div>

          <Button type="submit" label="Sign in" fluid class="mt-6" />
        </Form>

        <p class="mt-6 text-center text-sm text-muted-color">
          Don't have an account?
          <RouterLink to="/auth/register" class="ml-1 text-primary-600 hover:underline font-medium">Create one</RouterLink>
        </p>
      </template>
    </Card>
  </div>
</template>
