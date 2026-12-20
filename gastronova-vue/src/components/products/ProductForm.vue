<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Card from 'primevue/card';
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Textarea from 'primevue/textarea';
import Select from 'primevue/select';
import MultiSelect from 'primevue/multiselect';
import InputNumber from 'primevue/inputnumber';
import Message from 'primevue/message';

type CurrencyCode = 'eur' | 'usd' | 'mad';

export interface SpecRow {
    key: string;
    value: string;
}

export interface ImageRow {
    url: string;
    alt: string;
}

export interface PriceRow {
    currency_code: CurrencyCode;
    amount: number | null;
}

export interface VariantRow {
    title: string;
    sku: string;
    prices: PriceRow[];
    initial_stock: number | null;
}

export interface ProductFormValue {
    title: string;
    handle: string;
    status: 'draft' | 'published';
    category_ids: string[];
    description: string;
    material: string;
    weight: number | null;
    length: number | null;
    width: number | null;
    height: number | null;
    specs: SpecRow[];
    images: ImageRow[];
    variants: VariantRow[];
}

const props = withDefaults(defineProps<{
    mode: 'create' | 'edit';
    modelValue: ProductFormValue;
    categories: { label: string; value: string }[];
    submitting?: boolean;
    serverErrors?: Record<string, string>;
    submitLabel?: string;
    globalError?: string | null;
}>(), {
    submitting: false,
    serverErrors: () => ({}),
    submitLabel: '',
    globalError: null,
});

const emit = defineEmits<{
    (e: 'update:modelValue', value: ProductFormValue): void;
    (e: 'submit', value: ProductFormValue): void;
    (e: 'cancel'): void;
}>();

const localErrors = ref<Record<string, string>>({});

const form = ref<ProductFormValue>(clone(props.modelValue));

watch(() => props.modelValue, (value) => {
    form.value = clone(value);
    localErrors.value = {};
}, { deep: true });

function clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
}

function update() {
    emit('update:modelValue', clone(form.value));
}

const statusOptions = [
    { label: 'Draft', value: 'draft' },
    { label: 'Published', value: 'published' },
];

const currencyOptions: { label: string; value: CurrencyCode }[] = [
    { label: 'EUR', value: 'eur' },
    { label: 'MAD', value: 'mad' },
    { label: 'USD', value: 'usd' },
];

function err(path: string): string | undefined {
    return localErrors.value[path] || props.serverErrors[path];
}

function clearError(path: string) {
    delete localErrors.value[path];
}

function addSpec() {
    form.value.specs.push({ key: '', value: '' });
    update();
}
function removeSpec(index: number) {
    form.value.specs.splice(index, 1);
    update();
}
function addImage() {
    form.value.images.push({ url: '', alt: '' });
    update();
}
function removeImage(index: number) {
    form.value.images.splice(index, 1);
    update();
}
function addVariant() {
    form.value.variants.push({
        title: '',
        sku: '',
        prices: [
            { currency_code: 'eur', amount: null },
            { currency_code: 'mad', amount: null },
        ],
        initial_stock: 0,
    });
    update();
}
function removeVariant(index: number) {
    form.value.variants.splice(index, 1);
    update();
}
function addPrice(variantIndex: number) {
    const used = new Set(form.value.variants[variantIndex].prices.map((p) => p.currency_code));
    const next = currencyOptions.find((option) => !used.has(option.value));
    if (next) {
        form.value.variants[variantIndex].prices.push({ currency_code: next.value, amount: null });
        update();
    }
}
function removePrice(variantIndex: number, priceIndex: number) {
    form.value.variants[variantIndex].prices.splice(priceIndex, 1);
    update();
}

function validate(): boolean {
    const errors: Record<string, string> = {};
    if (!form.value.title.trim()) errors.title = 'Title is required';
    if (!form.value.handle.trim()) errors.handle = 'Handle is required';

    if (props.mode === 'create') {
        if (!form.value.variants.length) errors.variants = 'At least one variant is required';
        form.value.variants.forEach((variant, index) => {
            if (!variant.title.trim()) errors[`variants.${index}.title`] = 'Variant title is required';
            if (!variant.sku.trim()) errors[`variants.${index}.sku`] = 'SKU is required';
            if (!variant.prices.length) errors[`variants.${index}.prices`] = 'At least one price is required';
            variant.prices.forEach((price, priceIndex) => {
                if (price.amount === null || price.amount === undefined || Number.isNaN(Number(price.amount))) {
                    errors[`variants.${index}.prices.${priceIndex}.amount`] = 'Amount is required';
                }
            });
            if (variant.initial_stock === null || variant.initial_stock === undefined || Number.isNaN(Number(variant.initial_stock))) {
                errors[`variants.${index}.initial_stock`] = 'Initial stock is required';
            }
        });
    }

    localErrors.value = errors;
    return Object.keys(errors).length === 0;
}

function submit() {
    if (!validate()) return;
    emit('submit', clone(form.value));
}

const titleText = computed(() => props.submitLabel || (props.mode === 'create' ? 'Create product' : 'Save changes'));
</script>

<template>
    <div class="product-form flex flex-col gap-4">
        <Message v-if="globalError" severity="error" :closable="false">{{ globalError }}</Message>

        <Card>
            <template #title>
                <div class="flex items-center justify-between gap-3">
                    <span class="text-lg font-semibold">General information</span>
                    <span class="text-sm text-muted-color">Core product details</span>
                </div>
            </template>
            <template #content>
                <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div class="flex flex-col gap-1">
                        <label for="pf-title" class="text-sm font-medium">Title <span class="text-red-500">*</span></label>
                        <InputText id="pf-title" v-model="form.title" fluid :invalid="!!err('title')" placeholder="Product name" @update:modelValue="() => { clearError('title'); update(); }" />
                        <small v-if="err('title')" class="text-red-500">{{ err('title') }}</small>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label for="pf-handle" class="text-sm font-medium">Handle <span class="text-red-500">*</span></label>
                        <InputText id="pf-handle" v-model="form.handle" fluid :invalid="!!err('handle')" placeholder="spiral-mixer-sm-30" @update:modelValue="() => { clearError('handle'); update(); }" />
                        <small class="text-muted-color">Used in URLs. Lowercase and hyphens.</small>
                        <small v-if="err('handle')" class="text-red-500">{{ err('handle') }}</small>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label for="pf-status" class="text-sm font-medium">Status</label>
                        <Select id="pf-status" v-model="form.status" :options="statusOptions" optionLabel="label" optionValue="value" fluid :invalid="!!err('status')" @update:modelValue="() => { clearError('status'); update(); }" />
                        <small v-if="err('status')" class="text-red-500">{{ err('status') }}</small>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label for="pf-categories" class="text-sm font-medium">Categories</label>
                        <MultiSelect id="pf-categories" v-model="form.category_ids" :options="categories" optionLabel="label" optionValue="value" display="chip" :filter="true" placeholder="Select categories" fluid :invalid="!!err('category_ids')" @update:modelValue="() => { clearError('category_ids'); update(); }" />
                        <small v-if="err('category_ids')" class="text-red-500">{{ err('category_ids') }}</small>
                    </div>
                    <div class="flex flex-col gap-1 md:col-span-2">
                        <label for="pf-description" class="text-sm font-medium">Description</label>
                        <Textarea id="pf-description" v-model="form.description" rows="4" fluid autoResize :invalid="!!err('description')" placeholder="Describe the product..." @update:modelValue="() => { clearError('description'); update(); }" />
                        <small v-if="err('description')" class="text-red-500">{{ err('description') }}</small>
                    </div>
                </div>
            </template>
        </Card>

        <Card>
            <template #title>
                <div class="flex items-center justify-between gap-3">
                    <span class="text-lg font-semibold">Physical attributes</span>
                    <span class="text-sm text-muted-color">Optional</span>
                </div>
            </template>
            <template #content>
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                    <div class="flex flex-col gap-1 sm:col-span-2 xl:col-span-1">
                        <label for="pf-material" class="text-sm font-medium">Material</label>
                        <InputText id="pf-material" v-model="form.material" fluid :invalid="!!err('material')" @update:modelValue="() => { clearError('material'); update(); }" />
                        <small v-if="err('material')" class="text-red-500">{{ err('material') }}</small>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label for="pf-weight" class="text-sm font-medium">Weight (g)</label>
                        <InputNumber id="pf-weight" v-model="form.weight" :min="0" :maxFractionDigits="2" fluid :invalid="!!err('weight')" @update:modelValue="() => { clearError('weight'); update(); }" />
                        <small v-if="err('weight')" class="text-red-500">{{ err('weight') }}</small>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label for="pf-length" class="text-sm font-medium">Length (mm)</label>
                        <InputNumber id="pf-length" v-model="form.length" :min="0" :maxFractionDigits="2" fluid :invalid="!!err('length')" @update:modelValue="() => { clearError('length'); update(); }" />
                        <small v-if="err('length')" class="text-red-500">{{ err('length') }}</small>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label for="pf-width" class="text-sm font-medium">Width (mm)</label>
                        <InputNumber id="pf-width" v-model="form.width" :min="0" :maxFractionDigits="2" fluid :invalid="!!err('width')" @update:modelValue="() => { clearError('width'); update(); }" />
                        <small v-if="err('width')" class="text-red-500">{{ err('width') }}</small>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label for="pf-height" class="text-sm font-medium">Height (mm)</label>
                        <InputNumber id="pf-height" v-model="form.height" :min="0" :maxFractionDigits="2" fluid :invalid="!!err('height')" @update:modelValue="() => { clearError('height'); update(); }" />
                        <small v-if="err('height')" class="text-red-500">{{ err('height') }}</small>
                    </div>
                </div>
            </template>
        </Card>

        <Card>
            <template #title>
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <span class="text-lg font-semibold">Specifications</span>
                        <p class="m-0 mt-1 text-sm font-normal text-muted-color">Extra key/value specs (e.g. power_w, voltage_v).</p>
                    </div>
                    <Button type="button" label="Add spec" icon="pi pi-plus" size="small" severity="secondary" outlined @click="addSpec" />
                </div>
            </template>
            <template #content>
                <div class="flex flex-col gap-3">
                    <div v-for="(spec, index) of form.specs" :key="index" class="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1fr_auto] md:items-start">
                        <div class="flex flex-col gap-1">
                            <label :for="`pf-spec-key-${index}`" class="text-sm font-medium" :class="{ 'md:hidden': index > 0 }">Key</label>
                            <InputText :id="`pf-spec-key-${index}`" v-model="spec.key" placeholder="power_w" fluid :invalid="!!err(`specs.${index}.key`)" @update:modelValue="() => { clearError(`specs.${index}.key`); update(); }" />
                            <small v-if="err(`specs.${index}.key`)" class="text-red-500">{{ err(`specs.${index}.key`) }}</small>
                        </div>
                        <div class="flex flex-col gap-1">
                            <label :for="`pf-spec-val-${index}`" class="text-sm font-medium" :class="{ 'md:hidden': index > 0 }">Value</label>
                            <InputText :id="`pf-spec-val-${index}`" v-model="spec.value" placeholder="1500" fluid :invalid="!!err(`specs.${index}.value`)" @update:modelValue="() => { clearError(`specs.${index}.value`); update(); }" />
                            <small v-if="err(`specs.${index}.value`)" class="text-red-500">{{ err(`specs.${index}.value`) }}</small>
                        </div>
                        <div class="flex items-end">
                            <Button type="button" icon="pi pi-trash" severity="danger" text aria-label="Remove spec" @click="removeSpec(index)" />
                        </div>
                    </div>
                    <p v-if="!form.specs.length" class="m-0 text-sm text-muted-color">No specs added.</p>
                </div>
            </template>
        </Card>

        <template v-if="mode === 'create'">
            <Card>
                <template #title>
                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <span class="text-lg font-semibold">Images</span>
                            <p class="m-0 mt-1 text-sm font-normal text-muted-color">Add image URLs. The first image can be used as thumbnail by the API.</p>
                        </div>
                        <Button type="button" label="Add image" icon="pi pi-plus" size="small" severity="secondary" outlined @click="addImage" />
                    </div>
                </template>
                <template #content>
                    <div class="flex flex-col gap-3">
                        <div v-for="(image, index) of form.images" :key="index" class="grid grid-cols-1 gap-2 md:grid-cols-[2fr_1fr_auto] md:items-start">
                            <div class="flex flex-col gap-1">
                                <label :for="`pf-img-url-${index}`" class="text-sm font-medium" :class="{ 'md:hidden': index > 0 }">Image URL</label>
                                <InputText :id="`pf-img-url-${index}`" v-model="image.url" placeholder="https://..." fluid :invalid="!!err(`images.${index}.url`)" @update:modelValue="() => { clearError(`images.${index}.url`); update(); }" />
                                <small v-if="err(`images.${index}.url`)" class="text-red-500">{{ err(`images.${index}.url`) }}</small>
                            </div>
                            <div class="flex flex-col gap-1">
                                <label :for="`pf-img-alt-${index}`" class="text-sm font-medium" :class="{ 'md:hidden': index > 0 }">Alt text</label>
                                <InputText :id="`pf-img-alt-${index}`" v-model="image.alt" placeholder="Product photo" fluid :invalid="!!err(`images.${index}.alt`)" @update:modelValue="() => { clearError(`images.${index}.alt`); update(); }" />
                                <small v-if="err(`images.${index}.alt`)" class="text-red-500">{{ err(`images.${index}.alt`) }}</small>
                            </div>
                            <div class="flex items-end">
                                <Button type="button" icon="pi pi-trash" severity="danger" text aria-label="Remove image" @click="removeImage(index)" />
                            </div>
                        </div>
                        <p v-if="!form.images.length" class="m-0 text-sm text-muted-color">No images added.</p>
                    </div>
                </template>
            </Card>

            <Card>
                <template #title>
                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <span class="text-lg font-semibold">Variants</span>
                            <p class="m-0 mt-1 text-sm font-normal text-muted-color">Each variant needs a SKU and at least one price.</p>
                        </div>
                        <Button type="button" label="Add variant" icon="pi pi-plus" size="small" severity="secondary" outlined @click="addVariant" />
                    </div>
                </template>
                <template #content>
                    <div class="flex flex-col gap-4">
                        <Message v-if="err('variants')" severity="error" :closable="false">{{ err('variants') }}</Message>

                        <div v-for="(variant, variantIndex) of form.variants" :key="variantIndex" class="product-variant rounded-xl border border-surface-200 dark:border-surface-900 p-4">
                            <div class="mb-4 flex items-center justify-between gap-3">
                                <div class="flex items-center gap-2">
                                    <span class="flex h-7 w-7 items-center justify-center rounded-full bg-primary-50 text-sm font-semibold text-primary">{{ variantIndex + 1 }}</span>
                                    <h3 class="m-0 text-base font-semibold">Variant</h3>
                                </div>
                                <Button type="button" icon="pi pi-trash" severity="danger" text aria-label="Remove variant" :disabled="form.variants.length === 1" @click="removeVariant(variantIndex)" />
                            </div>

                            <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
                                <div class="flex flex-col gap-1">
                                    <label :for="`pf-v-title-${variantIndex}`" class="text-sm font-medium">Title <span class="text-red-500">*</span></label>
                                    <InputText :id="`pf-v-title-${variantIndex}`" v-model="variant.title" fluid :invalid="!!err(`variants.${variantIndex}.title`)" placeholder="Standard" @update:modelValue="() => { clearError(`variants.${variantIndex}.title`); update(); }" />
                                    <small v-if="err(`variants.${variantIndex}.title`)" class="text-red-500">{{ err(`variants.${variantIndex}.title`) }}</small>
                                </div>
                                <div class="flex flex-col gap-1">
                                    <label :for="`pf-v-sku-${variantIndex}`" class="text-sm font-medium">SKU <span class="text-red-500">*</span></label>
                                    <InputText :id="`pf-v-sku-${variantIndex}`" v-model="variant.sku" fluid :invalid="!!err(`variants.${variantIndex}.sku`)" placeholder="SKU-001" @update:modelValue="() => { clearError(`variants.${variantIndex}.sku`); update(); }" />
                                    <small v-if="err(`variants.${variantIndex}.sku`)" class="text-red-500">{{ err(`variants.${variantIndex}.sku`) }}</small>
                                </div>
                                <div class="flex flex-col gap-1">
                                    <label :for="`pf-v-stock-${variantIndex}`" class="text-sm font-medium">Initial stock <span class="text-red-500">*</span></label>
                                    <InputNumber :id="`pf-v-stock-${variantIndex}`" v-model="variant.initial_stock" :min="0" fluid :invalid="!!err(`variants.${variantIndex}.initial_stock`)" @update:modelValue="() => { clearError(`variants.${variantIndex}.initial_stock`); update(); }" />
                                    <small v-if="err(`variants.${variantIndex}.initial_stock`)" class="text-red-500">{{ err(`variants.${variantIndex}.initial_stock`) }}</small>
                                </div>
                            </div>

                            <div class="mt-4">
                                <div class="mb-2 flex items-center justify-between gap-3">
                                    <h4 class="m-0 text-sm font-semibold">Prices</h4>
                                    <Button type="button" label="Add price" icon="pi pi-plus" size="small" text @click="addPrice(variantIndex)" :disabled="variant.prices.length >= currencyOptions.length" />
                                </div>
                                <div class="flex flex-col gap-2">
                                    <div v-for="(price, priceIndex) of variant.prices" :key="priceIndex" class="grid grid-cols-1 gap-2 md:grid-cols-[10rem_1fr_auto] md:items-start">
                                        <div class="flex flex-col gap-1">
                                            <label :for="`pf-v-price-cur-${variantIndex}-${priceIndex}`" class="text-sm font-medium" :class="{ 'md:hidden': priceIndex > 0 }">Currency</label>
                                            <Select :id="`pf-v-price-cur-${variantIndex}-${priceIndex}`" v-model="price.currency_code" :options="currencyOptions" optionLabel="label" optionValue="value" fluid :invalid="!!err(`variants.${variantIndex}.prices.${priceIndex}.currency_code`)" @update:modelValue="() => { clearError(`variants.${variantIndex}.prices.${priceIndex}.currency_code`); update(); }" />
                                            <small v-if="err(`variants.${variantIndex}.prices.${priceIndex}.currency_code`)" class="text-red-500">{{ err(`variants.${variantIndex}.prices.${priceIndex}.currency_code`) }}</small>
                                        </div>
                                        <div class="flex flex-col gap-1">
                                            <label :for="`pf-v-price-amt-${variantIndex}-${priceIndex}`" class="text-sm font-medium" :class="{ 'md:hidden': priceIndex > 0 }">Amount</label>
                                            <InputNumber :id="`pf-v-price-amt-${variantIndex}-${priceIndex}`" v-model="price.amount" :min="0" :maxFractionDigits="2" fluid :invalid="!!err(`variants.${variantIndex}.prices.${priceIndex}.amount`)" @update:modelValue="() => { clearError(`variants.${variantIndex}.prices.${priceIndex}.amount`); update(); }" />
                                            <small v-if="err(`variants.${variantIndex}.prices.${priceIndex}.amount`)" class="text-red-500">{{ err(`variants.${variantIndex}.prices.${priceIndex}.amount`) }}</small>
                                        </div>
                                        <div class="flex items-end">
                                            <Button type="button" icon="pi pi-trash" severity="danger" text aria-label="Remove price" :disabled="variant.prices.length === 1" @click="removePrice(variantIndex, priceIndex)" />
                                        </div>
                                    </div>
                                </div>
                                <small v-if="err(`variants.${variantIndex}.prices`)" class="mt-2 block text-red-500">{{ err(`variants.${variantIndex}.prices`) }}</small>
                            </div>
                        </div>
                    </div>
                </template>
            </Card>
        </template>

        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" label="Cancel" severity="secondary" outlined @click="emit('cancel')" />
            <Button type="button" :label="titleText" icon="pi pi-check" :loading="submitting" @click="submit" />
        </div>
    </div>
</template>

<style scoped lang="scss">
.product-form {
    .product-variant {
        background: color-mix(in srgb, light-dark(var(--p-surface-50), var(--p-surface-950)) 70%, transparent);
    }
}
</style>
