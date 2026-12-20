<script setup lang="ts">
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';

const router = useRouter();

onMounted(() => {
    void router.replace('/dashboard');
});
</script>

<template>
  <div class="p-4 text-sm text-muted-color">Redirecting…</div>
</template>
