<script setup lang="ts">
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';

const router = useRouter();

onMounted(() => {
    void router.replace('/settings?tab=security');
});
</script>

<template>
    <div />
</template>
