import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import AutoImport from 'unplugin-auto-import/vite';
import Components from 'unplugin-vue-components/vite';
import VueRouter from 'unplugin-vue-router/vite';
import {PrimeVueResolver} from 'unplugin-vue-components/resolvers';
import Layouts from 'vite-plugin-vue-layouts';

export default defineConfig({
    plugins: [
        VueRouter(),
        vue(),
        Layouts({
            layoutsDirs: 'src/layouts',
            defaultLayout: 'default',
        }),
        AutoImport({
            imports: ['vue', 'vue-router', 'pinia', '@vueuse/core'],
            dts: 'auto-imports.d.ts',
        }),
        Components({
            dirs: ['src/components', 'src/layouts/components'],
            dts: 'components.d.ts',
            resolvers: [
                PrimeVueResolver()
            ]
        }),
        tailwindcss(),
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
});
