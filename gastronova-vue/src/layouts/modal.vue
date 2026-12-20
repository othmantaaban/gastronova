
<script setup lang="ts">

</script>

<template>
    <div class="fixed inset-0 z-50">
        <!-- Backdrop -->
        <div
            class="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        />
            <!-- @click="$router.back()" -->

        <!-- Modal panel -->
        <div
            class="
                absolute inset-y-0 right-0
                w-full
                sm:w-2/3
                lg:w-1/2
                xl:max-w-lg
                bg-background
                shadow-2xl
                overflow-y-auto
                animate-in slide-in-from-right
                duration-300
            "
        >
            <RouterView />
        </div>
    </div>
</template>
