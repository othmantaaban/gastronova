<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import Card from 'primevue/card';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Tag from 'primevue/tag';
import Button from 'primevue/button';
import Message from 'primevue/message';
import DatePicker from 'primevue/datepicker';
import Skeleton from 'primevue/skeleton';
import Avatar from 'primevue/avatar';
import BaseEChart from '@/components/charts/BaseEChart.vue';
import { useDashboardStore } from '@/stores/dashboard';
import { formatCurrency } from '@/utils/formatters';
import { severityFor, orderStatusLabels } from '@/constants/statuses';
import type { EChartsCoreOption } from 'echarts/core';

const store = useDashboardStore();

const dateRange = ref<Date[] | null>(null);

const CURRENCY = 'MAD';

function toIsoDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

const filters = computed(() => {
    const range = dateRange.value;
    const from = range?.[0] ? toIsoDate(range[0]) : undefined;
    const to = range?.[1] ? toIsoDate(range[1]) : undefined;
    return { currency: 'mad', date_from: from, date_to: to } as const;
});

async function refresh() {
    await store.refresh(filters.value);
}

function clearDates() {
    dateRange.value = null;
    void refresh();
}

onMounted(() => {
    void refresh();
});

function money(value: number | null | undefined): string {
    return formatCurrency(value ?? 0, CURRENCY);
}

function statusLabel(status: string): string {
    return orderStatusLabels[status] ?? status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function cssVar(name: string, fallback: string): string {
    if (typeof window === 'undefined') return fallback;
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
}

const palette = computed(() => ({
    primary: cssVar('--p-primary-color', '#6366f1'),
    primarySoft: cssVar('--p-primary-200', '#c7d2fe'),
    info: cssVar('--p-blue-500', '#3b82f6'),
    success: cssVar('--p-green-500', '#22c55e'),
    warn: cssVar('--p-orange-500', '#f97316'),
    danger: cssVar('--p-red-500', '#ef4444'),
    secondary: cssVar('--p-surface-400', '#94a3b8'),
    text: cssVar('--p-text-color', '#334155'),
    muted: cssVar('--p-text-muted-color', '#64748b'),
    border: cssVar('--p-content-border-color', '#e2e8f0'),
    surface: cssVar('--p-content-background', '#ffffff'),
}));

function statusColor(status: string): string {
    const p = palette.value;
    const map: Record<string, string> = {
        success: p.success,
        info: p.info,
        warn: p.warn,
        danger: p.danger,
        secondary: p.secondary,
        contrast: p.text,
    };
    return map[severityFor(status)] ?? p.secondary;
}

const revenueValue = computed(() => store.overview?.total_revenue ?? 0);
const ordersCount = computed(() => store.overview?.order_count ?? 0);
const aovValue = computed(() => store.overview?.average_order_value ?? 0);
const newClients = computed(() => store.overview?.new_clients ?? 0);
const lowStockCount = computed(() => store.overview?.low_stock_items ?? store.lowStock.length);
const lowStockThreshold = computed(() => store.overview?.low_stock_threshold ?? null);

const salesOption = computed<EChartsCoreOption>(() => {
    const rows = store.sales;
    const c = palette.value;
    return {
        color: [c.primary, c.info],
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: {
            bottom: 0,
            icon: 'circle',
            itemWidth: 8,
            itemHeight: 8,
            textStyle: { color: c.muted, fontSize: 12 },
        },
        grid: { left: 12, right: 16, top: 16, bottom: 44, containLabel: true },
        xAxis: {
            type: 'category',
            data: rows.map((r) => r.period),
            axisLine: { lineStyle: { color: c.border } },
            axisTick: { show: false },
            axisLabel: { color: c.muted, fontSize: 11 },
        },
        yAxis: [
            {
                type: 'value',
                name: 'Revenue (MAD)',
                nameTextStyle: { color: c.muted, fontSize: 11, padding: [0, 0, 0, 24] },
                axisLabel: {
                    color: c.muted,
                    fontSize: 11,
                    formatter: (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`),
                },
                splitLine: { lineStyle: { color: c.border, type: 'dashed' } },
            },
            {
                type: 'value',
                name: 'Orders',
                nameTextStyle: { color: c.muted, fontSize: 11, padding: [0, 24, 0, 0] },
                axisLabel: { color: c.muted, fontSize: 11 },
                splitLine: { show: false },
            },
        ],
        series: [
            {
                name: 'Revenue',
                type: 'line',
                smooth: true,
                showSymbol: false,
                data: rows.map((r) => r.revenue),
                areaStyle: { color: c.primary, opacity: 0.12 },
                lineStyle: { width: 3, color: c.primary },
                itemStyle: { color: c.primary },
            },
            {
                name: 'Orders',
                type: 'bar',
                yAxisIndex: 1,
                barMaxWidth: 28,
                itemStyle: { borderRadius: [6, 6, 0, 0], color: c.info, opacity: 0.75 },
                data: rows.map((r) => r.orders),
            },
        ],
    };
});

const statusOption = computed<EChartsCoreOption>(() => {
    const rows = store.orderStatus;
    const c = palette.value;
    return {
        color: rows.map((r) => statusColor(r.status)),
        tooltip: {
            trigger: 'item',
            formatter: (p: any) => `${p.name}: <b>${p.value}</b> orders (${p.percent}%)`,
        },
        legend: {
            orient: 'vertical',
            right: 8,
            top: 'middle',
            icon: 'circle',
            itemWidth: 8,
            itemHeight: 8,
            textStyle: { color: c.text, fontSize: 12 },
        },
        series: [
            {
                name: 'Order status',
                type: 'pie',
                radius: ['58%', '82%'],
                center: ['35%', '50%'],
                avoidLabelOverlap: true,
                itemStyle: { borderRadius: 6, borderColor: c.surface, borderWidth: 3 },
                label: { show: false },
                emphasis: { label: { show: true, fontSize: 14, fontWeight: 700, formatter: '{b}\n{c}' } },
                labelLine: { show: false },
                data: rows.map((r) => ({ name: statusLabel(r.status), value: r.count })),
            },
        ],
        graphic: rows.length
            ? [
                  {
                      type: 'text',
                      left: '35%',
                      top: '48%',
                      style: {
                          text: String(rows.reduce((s, r) => s + r.count, 0)),
                          textAlign: 'center',
                          fill: c.text,
                          fontSize: 22,
                          fontWeight: 700,
                      },
                  },
                  {
                      type: 'text',
                      left: '35%',
                      top: '57%',
                      style: { text: 'orders', textAlign: 'center', fill: c.muted, fontSize: 12 },
                  },
              ]
            : [],
    };
});

const topProductsOption = computed<EChartsCoreOption>(() => {
    const rows = [...store.topProducts].slice(0, 5).reverse();
    const c = palette.value;
    return {
        color: [c.primary],
        tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            formatter: (params: any) => {
                const p = Array.isArray(params) ? params[0] : params;
                const row = rows[p.dataIndex];
                if (!row) return '';
                return `<b>${row.title}</b><br/>Units sold: ${row.units_sold}<br/>Revenue: ${money(row.revenue)}`;
            },
        },
        grid: { left: 12, right: 24, top: 8, bottom: 8, containLabel: true },
        xAxis: {
            type: 'value',
            axisLabel: { color: c.muted, fontSize: 11 },
            splitLine: { lineStyle: { color: c.border, type: 'dashed' } },
        },
        yAxis: {
            type: 'category',
            data: rows.map((r) => (r.title.length > 26 ? `${r.title.slice(0, 24)}…` : r.title)),
            axisLine: { show: false },
            axisTick: { show: false },
            axisLabel: { color: c.text, fontSize: 12, width: 150, overflow: 'truncate' },
        },
        series: [
            {
                name: 'Units sold',
                type: 'bar',
                barMaxWidth: 22,
                itemStyle: { borderRadius: [0, 6, 6, 0], color: c.primary },
                label: { show: true, position: 'right', color: c.muted, fontSize: 11 },
                data: rows.map((r) => r.units_sold),
            },
        ],
    };
});

const hasSales = computed(() => store.sales.length > 0);
const hasStatus = computed(() => store.orderStatus.length > 0);
const hasTopProducts = computed(() => store.topProducts.length > 0);

const kpiCards = computed(() => [
    {
        key: 'revenue',
        label: 'Total revenue',
        value: money(revenueValue.value),
        note: `${ordersCount.value} order${ordersCount.value === 1 ? '' : 's'} in period`,
        icon: 'pi pi-wallet',
        severity: 'primary' as const,
    },
    {
        key: 'aov',
        label: 'Average order value',
        value: money(aovValue.value),
        note: `Based on ${ordersCount.value} order${ordersCount.value === 1 ? '' : 's'}`,
        icon: 'pi pi-chart-line',
        severity: 'info' as const,
    },
    {
        key: 'clients',
        label: 'New clients',
        value: String(newClients.value),
        note: 'Newly registered in period',
        icon: 'pi pi-users',
        severity: 'success' as const,
    },
    {
        key: 'low-stock',
        label: 'Low stock items',
        value: String(lowStockCount.value),
        note:
            lowStockThreshold.value !== null
                ? `Threshold: ${lowStockThreshold.value} units or less`
                : 'Items at or below threshold',
        icon: 'pi pi-exclamation-triangle',
        severity: (lowStockCount.value > 0 ? 'warn' : 'secondary') as const,
    },
]);
</script>

<route lang="yaml">
meta:
  layout: default
</route>

<template>
    <div class="flex flex-col gap-5">
        <header class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div class="flex flex-col gap-1">
                <p class="m-0 text-sm font-medium text-primary">Overview</p>
                <h1 class="m-0 text-3xl font-semibold tracking-tight text-color">Dashboard</h1>
                <p class="m-0 text-sm text-muted-color">
                    Track revenue, orders, and inventory health for your GastroNova store. All amounts shown in MAD.
                </p>
            </div>
            <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
                <div class="flex flex-col gap-2">
                    <label for="dashboard-date-range" class="text-sm font-medium text-color">Date range</label>
                    <DatePicker
                        inputId="dashboard-date-range"
                        v-model="dateRange"
                        selectionMode="range"
                        :manualInput="false"
                        showIcon
                        iconDisplay="input"
                        dateFormat="yy-mm-dd"
                        placeholder="All time"
                        class="w-full sm:w-72"
                        aria-label="Filter by date range"
                    />
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <Button
                        label="Apply"
                        icon="pi pi-filter"
                        severity="secondary"
                        outlined
                        @click="refresh"
                        :loading="store.loading"
                    />
                    <Button
                        v-if="dateRange?.length"
                        label="Clear"
                        icon="pi pi-times"
                        text
                        severity="secondary"
                        @click="clearDates"
                        :disabled="store.loading"
                    />
                    <Button
                        label="Refresh"
                        icon="pi pi-refresh"
                        @click="refresh"
                        :loading="store.loading"
                    />
                </div>
            </div>
        </header>

        <Message v-if="store.error" severity="error" :closable="false" class="m-0">
            {{ store.error }}
        </Message>

        <section class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4" aria-label="Key performance indicators">
            <Card v-for="card in kpiCards" :key="card.key" class="h-full">
                <template #content>
                    <div class="flex items-start justify-between gap-3">
                        <div class="flex flex-col gap-1">
                            <p class="m-0 text-sm font-medium text-muted-color">{{ card.label }}</p>
                        </div>
                        <Avatar :icon="card.icon" :severity="card.severity" shape="circle" />
                    </div>
                    <div class="mt-4 text-3xl font-semibold text-color">
                        <Skeleton v-if="store.loading && !store.overview" width="8rem" height="2rem" />
                        <span v-else>{{ card.value }}</span>
                    </div>
                    <p class="m-0 mt-2 text-sm text-muted-color">{{ card.note }}</p>
                </template>
            </Card>
        </section>

        <section class="grid grid-cols-1 gap-4 xl:grid-cols-3" aria-label="Performance charts">
            <Card class="xl:col-span-2">
                <template #title>
                    <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div class="flex flex-col gap-1">
                            <span class="text-lg font-semibold text-color">Sales over time</span>
                            <span class="text-sm font-normal text-muted-color">Revenue and order volume by period.</span>
                        </div>
                        <Tag value="MAD" severity="secondary" />
                    </div>
                </template>
                <template #content>
                    <BaseEChart
                        :option="salesOption"
                        :loading="store.loading"
                        :empty="!hasSales"
                        empty-message="No sales data for the selected period."
                        height="340px"
                        aria-label="Line chart showing revenue and orders over time"
                    />
                </template>
            </Card>

            <Card>
                <template #title>
                    <div class="flex flex-col gap-1">
                        <span class="text-lg font-semibold text-color">Order status</span>
                        <span class="text-sm font-normal text-muted-color">Current distribution of orders by status.</span>
                    </div>
                </template>
                <template #content>
                    <BaseEChart
                        :option="statusOption"
                        :loading="store.loading"
                        :empty="!hasStatus"
                        empty-message="No orders to display."
                        height="340px"
                        aria-label="Donut chart showing order status breakdown"
                    />
                </template>
            </Card>

            <Card class="xl:col-span-1">
                <template #title>
                    <div class="flex flex-col gap-1">
                        <span class="text-lg font-semibold text-color">Top products</span>
                        <span class="text-sm font-normal text-muted-color">Best sellers by units sold (top 5).</span>
                    </div>
                </template>
                <template #content>
                    <BaseEChart
                        :option="topProductsOption"
                        :loading="store.loading"
                        :empty="!hasTopProducts"
                        empty-message="No product sales yet."
                        height="320px"
                        aria-label="Horizontal bar chart showing top selling products"
                    />
                </template>
            </Card>

            <Card class="xl:col-span-2">
                <template #title>
                    <div class="flex flex-col gap-1">
                        <span class="text-lg font-semibold text-color">Recent orders</span>
                        <span class="text-sm font-normal text-muted-color">Latest orders placed across the store.</span>
                    </div>
                </template>
                <template #content>
                    <DataTable
                        :value="store.recentOrders"
                        dataKey="id"
                        :loading="store.loading"
                        size="small"
                        scrollable
                        scrollHeight="320px"
                    >
                        <template #empty>
                            <div class="py-6 text-center text-sm text-muted-color">No recent orders.</div>
                        </template>
                        <Column field="display_id" header="Order">
                            <template #body="{ data }">
                                <span class="font-semibold text-color">#{{ data.display_id }}</span>
                            </template>
                        </Column>
                        <Column field="email" header="Customer" style="min-width: 14rem">
                            <template #body="{ data }">
                                <span class="block max-w-[16rem] truncate">{{ data.email || data.customer?.email || '—' }}</span>
                            </template>
                        </Column>
                        <Column field="status" header="Status">
                            <template #body="{ data }">
                                <Tag :value="statusLabel(data.status)" :severity="severityFor(data.status)" />
                            </template>
                        </Column>
                        <Column field="total" header="Total (MAD)" headerClass="text-right" bodyClass="text-right">
                            <template #body="{ data }">
                                <span class="font-medium tabular-nums text-color">{{ money(data.total) }}</span>
                            </template>
                        </Column>
                        <Column field="placed_at" header="Placed" style="min-width: 11rem">
                            <template #body="{ data }">
                                <span class="text-sm text-muted-color">
                                    {{ data.placed_at ? new Date(data.placed_at).toLocaleString() : '—' }}
                                </span>
                            </template>
                        </Column>
                    </DataTable>
                </template>
            </Card>
        </section>

        <section aria-label="Inventory alerts">
            <Card>
                <template #title>
                    <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div class="flex flex-col gap-1">
                            <div class="flex items-center gap-2">
                                <span class="text-lg font-semibold text-color">Low stock alerts</span>
                                <Tag v-if="store.lowStock.length" :value="String(store.lowStock.length)" severity="warn" />
                            </div>
                            <span class="text-sm font-normal text-muted-color">
                                Variants at or below the low-stock threshold. Restock to avoid missed orders.
                            </span>
                        </div>
                    </div>
                </template>
                <template #content>
                    <DataTable
                        :value="store.lowStock"
                        dataKey="variant_id"
                        :loading="store.loading"
                        size="small"
                        scrollable
                        scrollHeight="260px"
                    >
                        <template #empty>
                            <div class="flex items-center justify-center gap-2 py-6 text-sm text-muted-color">
                                <i class="pi pi-check-circle" aria-hidden="true" />
                                <span>All stocked items are above the threshold.</span>
                            </div>
                        </template>
                        <Column field="sku" header="SKU" style="min-width: 8rem">
                            <template #body="{ data }">
                                <span class="font-mono text-sm text-color">{{ data.sku || '—' }}</span>
                            </template>
                        </Column>
                        <Column field="product_title" header="Product" style="min-width: 14rem" />
                        <Column field="variant_title" header="Variant" style="min-width: 10rem">
                            <template #body="{ data }">
                                <span class="text-sm text-muted-color">{{ data.variant_title || '—' }}</span>
                            </template>
                        </Column>
                        <Column field="available_quantity" header="Available" headerClass="text-right" bodyClass="text-right">
                            <template #body="{ data }">
                                <Tag
                                    :value="String(data.available_quantity)"
                                    :severity="data.available_quantity <= 0 ? 'danger' : 'warn'"
                                />
                            </template>
                        </Column>
                    </DataTable>
                </template>
            </Card>
        </section>
    </div>
</template>
