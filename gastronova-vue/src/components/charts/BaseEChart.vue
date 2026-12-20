<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as echarts from 'echarts/core';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import {
    GridComponent,
    LegendComponent,
    TooltipComponent,
    TitleComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';

echarts.use([
    BarChart,
    LineChart,
    PieChart,
    GridComponent,
    LegendComponent,
    TooltipComponent,
    TitleComponent,
    CanvasRenderer,
]);

const props = withDefaults(
    defineProps<{
        option: EChartsCoreOption;
        height?: string;
        ariaLabel?: string;
        loading?: boolean;
        empty?: boolean;
        emptyMessage?: string;
    }>(),
    {
        height: '320px',
        ariaLabel: 'Chart',
        loading: false,
        empty: false,
        emptyMessage: 'No data available',
    },
);

const el = ref<HTMLDivElement | null>(null);
let chart: EChartsType | null = null;
let observer: ResizeObserver | null = null;

function themeColor(name: string, fallback: string): string {
    if (typeof window === 'undefined') return fallback;
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
}

function loadingOptions() {
    return {
        text: '',
        maskColor: 'color-mix(in srgb, var(--p-surface-0, #ffffff) 70%, transparent)',
        lineWidth: 2,
        spinnerRadius: 14,
        color: themeColor('--p-primary-color', '#6366f1'),
    };
}

function render() {
    if (!chart) return;
    chart.setOption(props.option, { notMerge: true, lazyUpdate: true });
    if (props.loading) chart.showLoading('default', loadingOptions());
    else chart.hideLoading();
}

onMounted(() => {
    if (!el.value) return;
    chart = echarts.init(el.value);
    render();
    observer = new ResizeObserver(() => chart?.resize());
    observer.observe(el.value);
});

watch(
    () => props.option,
    () => render(),
    { deep: true },
);

watch(
    () => props.loading,
    (v) => {
        if (!chart) return;
        if (v) chart.showLoading('default', loadingOptions());
        else chart.hideLoading();
    },
);

onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
    chart?.dispose();
    chart = null;
});
</script>

<template>
    <div class="relative w-full" :style="{ minHeight: height }">
        <div
            v-show="!empty"
            ref="el"
            class="w-full"
            :style="{ height }"
            role="img"
            :aria-label="ariaLabel"
        />
        <div
            v-if="empty && !loading"
            class="flex flex-col items-center justify-center gap-2 text-muted-color"
            :style="{ height }"
        >
            <i class="pi pi-chart-line text-2xl opacity-60" aria-hidden="true" />
            <p class="m-0 text-sm">{{ emptyMessage }}</p>
        </div>
    </div>
</template>
