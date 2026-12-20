<script setup lang="ts">
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';

const router = useRouter();

onMounted(() => {
    void router.replace('/auth/login');
});
</script>

<template>
    <div />
</template>

<route lang="yaml">
meta:
  layout: auth
  bgColor: yellow
</route>
