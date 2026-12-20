<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useRouter } from 'vue-router';
import { flatNavigation } from '@/config/navigation';
import { useAuthStore } from '@/stores/auth';
import { hasAuthorisations } from '@/utils/authorisation';
import type { NavItem } from '@/types';
import { useEventListener } from '@vueuse/core';

const router = useRouter();
const authStore = useAuthStore();
const visible = ref(false);
const query = ref('');

const results = computed<NavItem[]>(() => {
    const term = query.value.trim().toLowerCase();

    return flatNavigation
        .filter((item) => !item.permission || hasAuthorisations(item.permission, authStore.user))
        .filter((item) => {
            if (!term) {
                return true;
            }

            return [item.label, item.description ?? '', item.href]
                .join(' ')
                .toLowerCase()
                .includes(term);
        })
        .slice(0, 8);
});

function open() {
    visible.value = true;
}

function focusInput() {
    nextTick(() => {
        document.getElementById('global-search-input')?.focus();
    });
}

function visit(item: NavItem) {
    visible.value = false;
    query.value = '';
    void router.push(item.href);
}

function visitFirst() {
    const first = results.value[0];

    if (first) {
        visit(first);
    }
}

useEventListener(window, 'keydown', (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        open();
    }
});
</script>

<template>
    <div class="global-search">
        <button
            type="button"
            class="search-trigger"
            aria-label="Search modules"
            @click="open"
        >
            <i class="pi pi-search" aria-hidden="true" />
            <span class="search-trigger__label">Search</span>
            <kbd class="search-trigger__shortcut">Ctrl K</kbd>
        </button>

        <Dialog
            v-model:visible="visible"
            modal
            dismissableMask 
            position="top"
            :show-header="false"
            :style="{ width: 'min(580px, calc(100vw - 32px))' }"
            class="command-dialog"
            @show="focusInput"
        >
            <div class="command-search">
                <i class="pi pi-search command-search__icon" aria-hidden="true" />
                <InputText
                    id="global-search-input"
                    v-model="query"
                    class="command-search__input"
                    placeholder="Search modules, products, clients…"
                    autocomplete="off"
                    @keydown.enter.prevent="visitFirst"
                />
                <Tag @click="visible = false" value="ESC" severity="secondary" class="command-search__esc cursor-pointer" />
            </div>

            <div class="command-results">
                <p class="command-results__label">
                    {{ query ? 'Matching modules' : 'Jump to' }}
                </p>

                <button
                    v-for="item in results"
                    :key="item.href"
                    type="button"
                    class="command-result"
                    @click="visit(item)"
                >
                    <span class="command-result__icon">
                        <i :class="item.icon" aria-hidden="true" />
                    </span>
                    <span class="command-result__copy">
                        <span class="command-result__label">{{ item.label }}</span>
                        <span class="command-result__description">
                            {{ item.description }}
                        </span>
                    </span>
                    <i class="pi pi-arrow-up-right command-result__arrow" aria-hidden="true" />
                </button>

                <p v-if="results.length === 0" class="command-empty">
                    No modules match “{{ query }}”.
                </p>
            </div>

            <div class="command-footer">
                <span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span>
                <span><kbd>↵</kbd> to open</span>
                <span><kbd>Esc</kbd> to close</span>
            </div>
        </Dialog>
    </div>
</template>
