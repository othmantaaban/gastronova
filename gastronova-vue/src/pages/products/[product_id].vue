<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { useCloned, useDateFormat, useMagicKeys, whenever } from '@vueuse/core';
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';

import Button from 'primevue/button';
import Card from 'primevue/card';
import Checkbox from 'primevue/checkbox';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import Dialog from 'primevue/dialog';
import Divider from 'primevue/divider';
import FileUpload from 'primevue/fileupload';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import MultiSelect from 'primevue/multiselect';
import Select from 'primevue/select';
import SelectButton from 'primevue/selectbutton';
import Skeleton from 'primevue/skeleton';
import Tag from 'primevue/tag';
import Textarea from 'primevue/textarea';

import Gallery from 'primevue/gallery';
import GalleryBackdrop from 'primevue/gallerybackdrop';
import GalleryContent from 'primevue/gallerycontent';
import GalleryItem from 'primevue/galleryitem';
import GalleryPrev from 'primevue/galleryprev';
import GalleryNext from 'primevue/gallerynext';

import { useProduct } from '@/composables/useProduct';
import { apiErrorMessage, isNotFound } from '@/services/api';
import type { ImageEditPayload, Product, ProductImage, Variant } from '@/types/products';
import { applyInventoryResult, emptyProduct, emptyVariant } from '@/utils/productMapper';

interface FileUploadEvent {
  files: File[];
}

interface FileUploadControl {
  choose: () => void;
  clear: () => void;
}

const route = useRoute();
const router = useRouter();
const toast = useToast();
const confirm = useConfirm();

const productId = computed(() => {
  const value = route.params.product_id;
  return Array.isArray(value) ? value[0] ?? '' : String(value ?? '');
});

const {
  source,
  categoryOptions,
  mouldOptions,
  isLoading,
  isSaving,
  error,
  fieldErrors,
  load,
  save: saveProduct,
  remove,
  uploadImage,
  updateImage,
  setPrimaryImage,
  removeImage,
  createVariant,
  updateVariant,
  removeVariant,
  adjustInventory,
  loadCompatibilityOptions,
  setCompatibility,
} = useProduct(productId);

const { cloned: form, sync: resetForm } = useCloned(source, { manual: true });

const statusOptions = [
  { label: 'Published', value: 'published' },
  { label: 'Draft', value: 'draft' },
  { label: 'Archived', value: 'archived' },
] as const;
const stockModes = [
  { label: 'Delta', value: 'delta' },
  { label: 'Set', value: 'set' },
] as const;

const isDirty = computed(() => JSON.stringify(form.value) !== JSON.stringify(source.value));
const isBusy = computed(() => isLoading.value || isSaving.value);
const created = useDateFormat(() => source.value.createdAt || new Date().toISOString(), 'DD/MM/YYYY');
const updated = useDateFormat(() => source.value.updatedAt || new Date().toISOString(), 'DD/MM/YYYY');

const totalAvailable = computed(() => form.value.variants.reduce((total, variant) => total + variant.available, 0));
const statusSeverity = computed<'success' | 'warn' | 'secondary'>(
  () => ({ published: 'success', draft: 'warn', archived: 'secondary' })[form.value.status],
);

function notifyError(caught: unknown): void {
  toast.add({ severity: 'error', summary: 'Request failed', detail: apiErrorMessage(caught), life: 4000 });
}

function syncImages(): void {
  form.value.images = source.value.images.map((image) => ({ ...image }));
}

function syncVariants(): void {
  form.value.variants = source.value.variants.map((variant) => ({ ...variant }));
  if (!form.value.variants.some((variant) => variant.id === stock.value.variantId)) {
    stock.value.variantId = form.value.variants[0]?.id ?? null;
  }
}

function syncCompatibility(): void {
  form.value.attachments = source.value.attachments.map((attachment) => ({ ...attachment }));
  form.value.moulds = source.value.moulds.map((mould) => ({ ...mould }));
}

async function loadPage(): Promise<void> {
  try {
    await load();
    resetForm();
    stock.value.variantId = form.value.variants[0]?.id ?? null;
  } catch (caught) {
    if (isNotFound(caught)) {
      toast.add({ severity: 'error', summary: 'Not found', detail: 'This product no longer exists.', life: 4000 });
      await router.replace({ name: 'products' });
      return;
    }
    notifyError(caught);
  }
}

const skipLeaveGuard = ref(false);

onBeforeRouteLeave((to) => {
  if (!isDirty.value || skipLeaveGuard.value) {
    skipLeaveGuard.value = false;
    return true;
  }
  confirm.require({
    header: 'Unsaved changes',
    message: 'Discard your unsaved changes and leave this page?',
    icon: 'pi pi-exclamation-triangle',
    rejectProps: { label: 'Stay', severity: 'secondary', outlined: true },
    acceptProps: { label: 'Leave', severity: 'danger' },
    accept: () => {
      skipLeaveGuard.value = true;
      void router.push(to.fullPath);
    },
  });
  return false;
});

async function save(): Promise<void> {
  if (isBusy.value || !isDirty.value) return;
  try {
    await saveProduct(form.value);
    resetForm();
    toast.add({ severity: 'success', summary: 'Saved', detail: 'Product updated', life: 2500 });
  } catch (caught) {
    notifyError(caught);
  }
}

function discard(): void {
  resetForm();
}

function deleteProduct(): void {
  confirm.require({
    header: 'Delete product',
    message: `Delete "${form.value.title}"? This cannot be undone.`,
    icon: 'pi pi-exclamation-triangle',
    rejectProps: { label: 'Cancel', severity: 'secondary', outlined: true },
    acceptProps: { label: 'Delete', severity: 'danger' },
    accept: async () => {
      try {
        skipLeaveGuard.value = true;
        await remove();
        await router.push({ name: 'products' });
      } catch (caught) {
        skipLeaveGuard.value = false;
        notifyError(caught);
      }
    },
  });
}

// Ctrl/Cmd + S
const keys = useMagicKeys({
  passive: false,
  onEventFired: (event) => event.key === 's' && (event.ctrlKey || event.metaKey) && event.preventDefault(),
});
whenever(
  () => keys['Ctrl+S']?.value || keys['Meta+S']?.value,
  () => {
    if (isDirty.value && !isBusy.value) void save();
  },
);

/* ------------------------------------------------------------------ */
/* Specs                                                               */
/* ------------------------------------------------------------------ */
function addSpec(): void {
  form.value.specs.push({ key: `spec_${form.value.specs.length + 1}`, label: 'New spec', value: null, unit: '', type: 'text' });
}
function removeSpec(index: number): void {
  form.value.specs.splice(index, 1);
}

/* ------------------------------------------------------------------ */
/* Media: grid + Gallery lightbox + upload / edit / delete              */
/* ------------------------------------------------------------------ */
const newImage = ref({ alt: '', thumbnail: false });
const addUpload = ref<FileUploadControl | null>(null);
const editUpload = ref<FileUploadControl | null>(null);
const galleryOpen = ref(false);
const galleryIndex = ref(0);

function openPicker(control: FileUploadControl | null): void {
  control?.choose();
}

function openGallery(index: number): void {
  galleryIndex.value = index;
  galleryOpen.value = true;
}
function closeGallery(): void {
  galleryOpen.value = false;
}

async function uploadHandler(event: FileUploadEvent): Promise<void> {
  const file = event.files[0];
  if (!file) return;
  if (!newImage.value.alt.trim()) {
    addUpload.value?.clear();
    toast.add({ severity: 'warn', summary: 'Alt text required', detail: 'Enter alt text before uploading.', life: 3000 });
    return;
  }
  try {
    await uploadImage(file, newImage.value.alt, newImage.value.thumbnail);
    syncImages();
    newImage.value = { alt: '', thumbnail: false };
    toast.add({ severity: 'success', summary: 'Image uploaded', life: 2500 });
  } catch (caught) {
    notifyError(caught);
  } finally {
    addUpload.value?.clear();
  }
}

async function editUploadHandler(event: FileUploadEvent): Promise<void> {
  const file = event.files[0];
  if (!file || !editing.value) return;
  if (!editing.value.alt.trim()) {
    editUpload.value?.clear();
    toast.add({ severity: 'warn', summary: 'Alt text required', detail: 'Enter alt text before uploading.', life: 3000 });
    return;
  }
  try {
    await uploadImage(file, editing.value.alt, editing.value.thumbnail);
    syncImages();
    editVisible.value = false;
    toast.add({ severity: 'success', summary: 'Image uploaded', life: 2500 });
  } catch (caught) {
    notifyError(caught);
  } finally {
    editUpload.value?.clear();
  }
}

async function setPrimary(id: string): Promise<void> {
  if (isBusy.value) return;
  const previous = form.value.images.map((image) => ({ ...image }));
  form.value.images.forEach((image) => {
    image.primary = image.id === id;
    image.thumbnail = image.id === id;
  });
  try {
    await setPrimaryImage(id);
    syncImages();
    toast.add({ severity: 'success', summary: 'Primary image updated', life: 2500 });
  } catch (caught) {
    form.value.images = previous;
    notifyError(caught);
  }
}

const editVisible = ref(false);
const editing = ref<ProductImage | null>(null);

function editImage(image: ProductImage): void {
  editing.value = { ...image };
  editVisible.value = true;
}

async function applyImageEdit(): Promise<void> {
  if (!editing.value || !editing.value.alt.trim()) {
    toast.add({ severity: 'warn', summary: 'Alt text required', detail: 'Enter alt text for this image.', life: 3000 });
    return;
  }
  const image = editing.value;
  const patch: ImageEditPayload = {
    alt: image.alt.trim(),
    caption: image.caption.trim() || null,
    make_thumbnail: image.thumbnail,
  };
  try {
    await updateImage(image.id, patch);
    syncImages();
    editVisible.value = false;
    toast.add({ severity: 'success', summary: 'Image updated', life: 2500 });
  } catch (caught) {
    notifyError(caught);
  }
}

function deleteImage(image: ProductImage): void {
  confirm.require({
    header: 'Delete image',
    message: `Remove "${image.alt || 'this image'}" from the product?`,
    icon: 'pi pi-trash',
    rejectProps: { label: 'Cancel', severity: 'secondary', outlined: true },
    acceptProps: { label: 'Delete', severity: 'danger' },
    accept: async () => {
      try {
        await removeImage(image.id);
        syncImages();
      } catch (caught) {
        notifyError(caught);
      }
    },
  });
}

/* ------------------------------------------------------------------ */
/* Compatibility                                                       */
/* ------------------------------------------------------------------ */
const compatibilityVisible = ref(false);
const compatibilitySelection = ref<string[]>([]);

async function openCompatibility(): Promise<void> {
  try {
    await loadCompatibilityOptions();
    compatibilitySelection.value = form.value.moulds.map((mould) => mould.id);
    compatibilityVisible.value = true;
  } catch (caught) {
    notifyError(caught);
  }
}

async function applyCompatibility(): Promise<void> {
  try {
    await setCompatibility(compatibilitySelection.value);
    syncCompatibility();
    compatibilityVisible.value = false;
    toast.add({ severity: 'success', summary: 'Compatibility updated', life: 2500 });
  } catch (caught) {
    notifyError(caught);
  }
}

/* ------------------------------------------------------------------ */
/* Variants + inventory                                                */
/* ------------------------------------------------------------------ */
const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2 });

const variantVisible = ref(false);
const editingVariantId = ref<string | null>(null);
const variantForm = ref({ title: '', sku: '', price: 0 as number | null });

function openVariant(variant?: Variant): void {
  editingVariantId.value = variant?.id ?? null;
  variantForm.value = {
    title: variant?.title ?? '',
    sku: variant?.sku ?? '',
    price: variant?.price ?? 0,
  };
  variantVisible.value = true;
}

async function saveVariant(): Promise<void> {
  if (!variantForm.value.title.trim() || !variantForm.value.sku.trim()) {
    toast.add({ severity: 'warn', summary: 'Variant needs a title and SKU', life: 3000 });
    return;
  }
  const editingId = editingVariantId.value;
  const variant: Variant = {
    ...(editingId ? form.value.variants.find((item) => item.id === editingId) ?? emptyVariant() : emptyVariant()),
    title: variantForm.value.title.trim(),
    sku: variantForm.value.sku.trim(),
    price: Number(variantForm.value.price ?? 0),
    currencyCode: 'mad',
  };
  try {
    if (editingId) await updateVariant(editingId, variant);
    else await createVariant(variant);
    syncVariants();
    variantVisible.value = false;
    toast.add({ severity: 'success', summary: editingId ? 'Variant updated' : 'Variant added', life: 2500 });
  } catch (caught) {
    notifyError(caught);
  }
}

function removeVariantById(id: string): void {
  const variant = form.value.variants.find((item) => item.id === id);
  confirm.require({
    header: 'Delete variant',
    message: `Delete "${variant?.title ?? 'this variant'}"? This cannot be undone.`,
    icon: 'pi pi-trash',
    rejectProps: { label: 'Cancel', severity: 'secondary', outlined: true },
    acceptProps: { label: 'Delete', severity: 'danger' },
    accept: async () => {
      try {
        await removeVariant(id);
        syncVariants();
      } catch (caught) {
        notifyError(caught);
      }
    },
  });
}

const stock = ref<{
  variantId: string | null;
  mode: 'delta' | 'set';
  value: number | null;
  reason: string;
}>({ variantId: null, mode: 'delta', value: 0, reason: '' });

const selectedVariant = computed(() => form.value.variants.find((variant) => variant.id === stock.value.variantId));
const canApplyStock = computed(
  () => !!selectedVariant.value?.sku && stock.value.reason.trim().length > 0 && !isBusy.value,
);

watch(
  () => form.value.variants,
  (variants) => {
    if (!variants.some((variant) => variant.id === stock.value.variantId)) {
      stock.value.variantId = variants[0]?.id ?? null;
    }
  },
  { deep: true },
);

async function applyStock(): Promise<void> {
  const variant = selectedVariant.value;
  if (!variant) return;
  try {
    const result = await adjustInventory({
      sku: variant.sku,
      mode: stock.value.mode,
      value: Number(stock.value.value ?? 0),
      reason: stock.value.reason.trim(),
    });
    form.value.variants = applyInventoryResult(form.value.variants, result);
    source.value.variants = applyInventoryResult(source.value.variants, result);
    stock.value.value = 0;
    stock.value.reason = '';
    toast.add({
      severity: 'info',
      summary: 'Stock updated',
      detail: `${variant.sku}: ${result.stocked_quantity} in stock`,
      life: 2500,
    });
  } catch (caught) {
    notifyError(caught);
  }
}

watch(productId, (nextId, previousId) => {
  if (!nextId || nextId === previousId) return;
  source.value = emptyProduct();
  resetForm();
  void loadPage();
});

onMounted(() => {
  void loadPage();
});
</script>

<route lang="yaml">
meta:
  layout: default
</route>
<template>
  <div class="product-page flex flex-col gap-6 ">
    <div v-if="isLoading && !source.id" class="flex flex-col gap-6">
      <Skeleton height="3rem" />
      <Skeleton height="5rem" />
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Skeleton class="lg:col-span-3" height="22rem" />
        <Skeleton class="lg:col-span-2" height="22rem" />
      </div>
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Skeleton class="lg:col-span-3" height="18rem" />
        <Skeleton class="lg:col-span-2" height="18rem" />
      </div>
      <Skeleton height="16rem" />
    </div>

    <div v-if="!isLoading" class="flex flex-col gap-6">
      <Message v-if="error" severity="error" size="small" variant="simple">{{ error }}</Message>

      <!-- ============================ Header ============================ -->
    <header class="flex flex-col gap-3">
      <Button
        label="Back to products"
        icon="pi pi-arrow-left"
        variant="text"
        size="small"
        class="self-start !px-0"
        :disabled="isBusy"
        @click="router.push({ name: 'products' })"
      />

      <div class="flex flex-wrap items-center gap-3">
        <h1 class="m-0 text-3xl font-semibold">{{ form.title }}</h1>
        <Tag :value="form.type" severity="warn" />
        <Tag :value="statusOptions.find((s) => s.value === form.status)?.label" :severity="statusSeverity" />
        <Tag :value="`In stock (${totalAvailable})`" :severity="totalAvailable > 0 ? 'success' : 'danger'" />
      </div>
      <p class="m-0 text-muted-color">{{ form.subtitle }}</p>

      <div class="flex flex-wrap gap-2">
        <Button
          label="Delete product"
          icon="pi pi-trash"
          severity="danger"
          outlined
          :disabled="isBusy"
          @click="deleteProduct"
        />
        <Button
          label="Discard"
          severity="secondary"
          outlined
          :disabled="!isDirty || isBusy"
          @click="discard"
        />
        <Button
          label="Save changes"
          icon="pi pi-check"
          :loading="isSaving"
          :disabled="!isDirty || isBusy"
          @click="save"
        />
      </div>
    </header>

    <!-- ============================ Meta strip ======================== -->
    <Card>
      <template #content>
        <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div class="meta-item">
            <span class="meta-label">Handle</span>
            <span class="meta-mono break-all">{{ form.handle }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Created</span>
            <span class="meta-mono">{{ created }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Last updated</span>
            <span class="meta-mono">{{ updated }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Category</span>
            <span class="font-semibold">{{ form.categories.join(', ') || '—' }}</span>
          </div>
        </div>
      </template>
    </Card>

    <!-- ================= General information + Specifications ======== -->
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <!-- General -->
      <Card class="lg:col-span-3">
        <template #title>
          <div class="flex items-start justify-between gap-2">
            <span>General information</span>
            <span class="font-normal text-sm text-muted-color">Required fields *</span>
          </div>
        </template>
        <template #subtitle>Core product details and physical envelope</template>
        <template #content>
          <Divider />

          <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div class="field">
              <label for="title">Title *</label>
              <InputText id="title" v-model="form.title" :invalid="!!fieldErrors.title" fluid />
              <Message v-if="fieldErrors.title" severity="error" size="small" variant="simple">{{ fieldErrors.title }}</Message>
            </div>
            <div class="field">
              <label for="handle">Handle *</label>
              <InputText id="handle" v-model="form.handle" class="font-mono" :invalid="!!fieldErrors.handle" fluid />
              <Message v-if="fieldErrors.handle" severity="error" size="small" variant="simple">{{ fieldErrors.handle }}</Message>
            </div>
            <div class="field">
              <label for="status">Status</label>
              <Select id="status" v-model="form.status" :options="statusOptions" option-label="label" option-value="value" fluid />
              <Message v-if="fieldErrors.status" severity="error" size="small" variant="simple">{{ fieldErrors.status }}</Message>
            </div>
            <div class="field">
              <label for="categories">Categories</label>
              <MultiSelect
                id="categories"
                v-model="form.categories"
                :options="categoryOptions"
                display="chip"
                placeholder="Select categories"
                :invalid="!!fieldErrors.category_ids"
                fluid
              />
              <Message v-if="fieldErrors.category_ids" severity="error" size="small" variant="simple">
                {{ fieldErrors.category_ids }}
              </Message>
            </div>
          </div>

          <div class="field mt-4">
            <label for="description">Description</label>
            <Textarea id="description" v-model="form.description" rows="3" auto-resize :invalid="!!fieldErrors.description" fluid />
            <Message v-if="fieldErrors.description" severity="error" size="small" variant="simple">
              {{ fieldErrors.description }}
            </Message>
          </div>

          <Divider />
          <div class="mb-3 flex items-center justify-between">
            <h3 class="m-0 text-base font-semibold">Physical dimensions &amp; chassis</h3>
            <span class="text-sm text-muted-color">Millimeter &amp; gram units</span>
          </div>
          <div class="grid grid-cols-2 gap-4 md:grid-cols-5">
            <div class="field">
              <label for="material">Material</label>
              <InputText id="material" v-model="form.material" :invalid="!!fieldErrors.material" fluid />
              <Message v-if="fieldErrors.material" severity="error" size="small" variant="simple">{{ fieldErrors.material }}</Message>
            </div>
            <div class="field">
              <label for="weight">Weight (g)</label>
              <InputNumber id="weight" v-model="form.weight" :use-grouping="true" input-class="font-mono" :invalid="!!fieldErrors.weight" fluid />
              <Message v-if="fieldErrors.weight" severity="error" size="small" variant="simple">{{ fieldErrors.weight }}</Message>
            </div>
            <div class="field">
              <label for="length">Length (mm)</label>
              <InputNumber id="length" v-model="form.length" :use-grouping="false" input-class="font-mono" :invalid="!!fieldErrors.length" fluid />
              <Message v-if="fieldErrors.length" severity="error" size="small" variant="simple">{{ fieldErrors.length }}</Message>
            </div>
            <div class="field">
              <label for="width">Width (mm)</label>
              <InputNumber id="width" v-model="form.width" :use-grouping="false" input-class="font-mono" :invalid="!!fieldErrors.width" fluid />
              <Message v-if="fieldErrors.width" severity="error" size="small" variant="simple">{{ fieldErrors.width }}</Message>
            </div>
            <div class="field">
              <label for="height">Height (mm)</label>
              <InputNumber id="height" v-model="form.height" :use-grouping="false" input-class="font-mono" :invalid="!!fieldErrors.height" fluid />
              <Message v-if="fieldErrors.height" severity="error" size="small" variant="simple">{{ fieldErrors.height }}</Message>
            </div>
          </div>
        </template>
      </Card>

      <!-- Specifications -->
      <Card class="lg:col-span-2" pt:body:class="flex-1">
        <template #title>
          <div class="flex items-start justify-between gap-2">
            <span>Specifications</span>
            <Button label="Add spec" icon="pi pi-plus" size="small" severity="secondary" outlined :disabled="isBusy" @click="addSpec" />
          </div>
        </template>
        <template #subtitle>Electrical &amp; operational parameters</template>
        <template #content>
          <Divider />

          <ul class="m-0 flex list-none flex-col gap-2 p-0">
            <li v-for="(spec, i) in form.specs" :key="spec.key + i" class="spec-row flex flex-wrap items-center gap-3 rounded-lg p-3">
              <div class="min-w-0 flex-1">
                <div class="font-semibold">{{ spec.label }}</div>
                <code class="text-xs text-muted-color">{{ spec.key }}</code>
              </div>
              <InputNumber
                v-if="spec.type === 'number'"
                v-model="spec.value"
                :use-grouping="false"
                input-class="w-24 text-right font-mono"
                :invalid="!!fieldErrors[`specs.${spec.key}`]"
              />
              <InputText v-else v-model="spec.value" class="w-24 text-right font-mono" :invalid="!!fieldErrors[`specs.${spec.key}`]" />
              <span class="w-8 text-sm text-muted-color">{{ spec.unit }}</span>
              <Button
                icon="pi pi-trash"
                severity="secondary"
                variant="text"
                rounded
                size="small"
                aria-label="Remove spec"
                :disabled="isBusy"
                @click="removeSpec(i)"
              />
              <Message
                v-if="fieldErrors[`specs.${spec.key}`]"
                severity="error"
                size="small"
                variant="simple"
                class="w-full"
              >
                {{ fieldErrors[`specs.${spec.key}`] }}
              </Message>
            </li>
          </ul>
          <p v-if="!form.specs.length" class="m-0 text-sm text-muted-color">No custom specifications yet.</p>
        </template>
        <template #footer>
          <div class="flex items-center justify-between text-sm text-muted-color">
            <span>{{ form.specs.length }} active specifications</span>
            <span class="font-mono">IEC / CE Ready</span>
          </div>
        </template>
      </Card>
    </div>

    <!-- ===================== Media + Compatibility ==================== -->
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
      <!-- Product media: Gallery grid -->
      <Card class="lg:col-span-3">
        <template #title>
          <div class="flex items-start justify-between gap-2">
            <span>Product media</span>
            <span class="font-normal font-mono text-sm text-muted-color">{{ form.images.length }} images</span>
          </div>
        </template>
        <template #subtitle>Verified studio photography for catalog and B2B spec sheets</template>
        <template #content>
          <Divider />

          <!-- Grid (PrimeVue Gallery "Grid" pattern) -->
          <div class="grid grid-cols-2 gap-4 md:grid-cols-3">
            <article
              v-for="(img, i) in form.images"
              :key="img.id"
              class="media-tile flex flex-col overflow-hidden rounded-xl border border-surface"
              :class="{ 'media-tile--primary': img.primary }"
            >
              <button type="button" class="media-thumb relative block aspect-[4/3] w-full overflow-hidden" @click="openGallery(i)">
                <img :src="img.url" :alt="img.alt" class="h-full w-full object-cover" loading="lazy" />
                <Tag v-if="img.primary" value="Primary" severity="warn" class="absolute left-2 top-2" />
                <span class="media-zoom"><i class="pi pi-search-plus" /></span>
              </button>

              <div class="flex flex-1 flex-col gap-2 p-3">
                <div class="min-w-0">
                  <p class="m-0 truncate text-sm font-semibold" :title="img.alt">{{ img.alt || 'No alt text' }}</p>
                  <p v-if="img.caption" class="m-0 truncate text-xs text-muted-color">{{ img.caption }}</p>
                </div>
                <div class="mt-auto flex items-center justify-between gap-1">
                  <Button
                    v-if="!img.primary"
                    label="Set primary"
                    size="small"
                    severity="secondary"
                    outlined
                    :disabled="isBusy"
                    @click="setPrimary(img.id)"
                  />
                  <span v-else class="text-xs text-muted-color">Catalog thumbnail</span>
                  <div class="flex gap-1">
                    <Button
                      icon="pi pi-pencil"
                      size="small"
                      severity="secondary"
                      variant="text"
                      rounded
                      aria-label="Edit image"
                      :disabled="isBusy"
                      @click="editImage(img)"
                    />
                    <Button
                      icon="pi pi-trash"
                      size="small"
                      severity="danger"
                      variant="text"
                      rounded
                      aria-label="Delete image"
                      :disabled="isBusy"
                      @click="deleteImage(img)"
                    />
                  </div>
                </div>
              </div>
            </article>
          </div>
          <p v-if="!form.images.length" class="m-0 text-sm text-muted-color">No images uploaded yet.</p>

          <!-- Add image -->
          <div class="mt-4 flex flex-col gap-3">
            <div class="field">
              <label for="img-file">Image file *</label>
              <FileUpload
                ref="addUpload"
                name="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                class="image-upload w-full"
                :multiple="false"
                :auto="true"
                :custom-upload="true"
                :show-upload-button="false"
                :show-cancel-button="false"
                :disabled="isBusy"
                :pt="{ header: { style: { display: 'none' } } }"
                @uploader="uploadHandler"
              >
                <template #content>
                  <div class="image-dropzone" role="button" tabindex="0" @click="openPicker(addUpload)" @keydown.enter.prevent="openPicker(addUpload)" @keydown.space.prevent="openPicker(addUpload)">
                    <i class="pi pi-cloud-upload image-dropzone__icon" aria-hidden="true" />
                    <span class="image-dropzone__title">Drop image here or click to browse</span>
                    <span class="image-dropzone__hint">PNG, JPG, WEBP or GIF · max 10 MB</span>
                  </div>
                </template>
              </FileUpload>
              <Message v-if="fieldErrors.file" severity="error" size="small" variant="simple">{{ fieldErrors.file }}</Message>
            </div>
            <div class="grid grid-cols-1 items-end gap-3 md:grid-cols-[1.5fr_auto]">
              <div class="field">
                <label for="img-alt">Alt text *</label>
                <InputText id="img-alt" v-model="newImage.alt" placeholder="Product photo" :invalid="!!fieldErrors.alt" fluid />
                <Message v-if="fieldErrors.alt" severity="error" size="small" variant="simple">{{ fieldErrors.alt }}</Message>
              </div>
              <label class="flex items-center gap-2 pb-2 text-sm">
                <Checkbox v-model="newImage.thumbnail" binary input-id="img-thumb" :disabled="isBusy" />
                Make thumbnail
              </label>
            </div>
          </div>
        </template>
      </Card>

      <!-- Compatibility -->
      <Card class="lg:col-span-2" pt:body:class="flex-1">
        <template #title>
          <div class="flex items-start justify-between gap-2">
            <span>Compatibility</span>
            <Button
              label="Link tooling"
              icon="pi pi-link"
              size="small"
              severity="secondary"
              outlined
              :disabled="isBusy"
              @click="openCompatibility"
            />
          </div>
        </template>
        <template #subtitle>Linked moulds &amp; base attachments</template>
        <template #content>
          <Divider />

          <h3 class="meta-label mb-2">Compatible attachments</h3>
          <ul class="m-0 mb-4 flex list-none flex-col gap-2 p-0">
            <li v-for="a in form.attachments" :key="a.id" class="flex items-center gap-3 rounded-lg border border-surface p-3">
              <img :src="a.thumb" :alt="a.title" class="size-12 rounded-md object-cover" />
              <div class="min-w-0 flex-1">
                <div class="truncate font-semibold">{{ a.title }}</div>
                <div class="font-mono text-xs text-muted-color">{{ a.meta }}</div>
              </div>
              <Button icon="pi pi-arrow-right" severity="secondary" variant="text" rounded size="small" aria-label="Open attachment" />
            </li>
          </ul>
          <p v-if="!form.attachments.length" class="m-0 text-sm text-muted-color">No compatible attachments linked yet.</p>

          <h3 class="meta-label mb-2">Compatible moulds</h3>
          <div v-if="!form.moulds.length" class="spec-row rounded-lg p-3 text-sm text-muted-color">
            No cavity moulds linked yet. Use "+ Link tooling" to pair compatible plates.
          </div>
          <ul v-else class="m-0 list-none p-0">
            <li v-for="m in form.moulds" :key="m.id">{{ m.title }}</li>
          </ul>
        </template>
        <template #footer>
          <div class="flex items-center justify-between text-sm text-muted-color">
            <span>Machine class: {{ form.machineClass }}</span>
            <span class="font-mono">{{ form.series }}</span>
          </div>
        </template>
      </Card>
    </div>

    <!-- ===================== Variants + Inventory ===================== -->
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <template #title>
          <div class="flex items-start justify-between gap-2">
            <span>Variants</span>
            <Button label="Add variant" icon="pi pi-plus" :disabled="isBusy" @click="openVariant()" />
          </div>
        </template>
        <template #subtitle>Manage SKUs and prices (MAD)</template>
        <template #content>
          <DataTable :value="form.variants" data-key="id" class="mt-4" size="small">
            <Column field="title" header="Title" />
            <Column field="sku" header="SKU">
              <template #body="{ data }">
                <span class="font-mono">{{ data.sku }}</span>
              </template>
            </Column>
            <Column field="price" header="Price (MAD)" body-class="text-right" header-class="justify-end">
              <template #body="{ data }">
                <span class="font-mono">{{ money.format(data.price) }}</span>
              </template>
            </Column>
            <Column field="available" header="Avail.">
              <template #body="{ data }">
                <Tag :value="String(data.available)" :severity="data.available > 0 ? 'success' : 'danger'" />
              </template>
            </Column>
            <Column header="Actions" body-class="text-right">
              <template #body="{ data }">
                <div class="flex justify-end gap-1">
                  <Button
                    icon="pi pi-pencil"
                    severity="secondary"
                    variant="text"
                    rounded
                    size="small"
                    aria-label="Edit variant"
                    :disabled="isBusy"
                    @click="openVariant(data)"
                  />
                  <Button
                    icon="pi pi-trash"
                    severity="danger"
                    variant="text"
                    rounded
                    size="small"
                    aria-label="Delete variant"
                    :disabled="isBusy"
                    @click="removeVariantById(data.id)"
                  />
                </div>
              </template>
            </Column>
            <template #empty><span class="text-muted-color">No variants yet.</span></template>
          </DataTable>
        </template>
      </Card>

      <Card>
        <template #title>Inventory</template>
        <template #subtitle>Adjust stock by delta or set an absolute quantity</template>
        <template #content>
          <div class="spec-row mt-4 grid grid-cols-4 gap-2 rounded-lg p-3 text-sm">
            <div>
              <span class="meta-label">SKU</span>
              <div class="font-mono">{{ selectedVariant?.sku ?? '—' }}</div>
            </div>
            <div class="text-right">
              <span class="meta-label">Stocked</span>
              <div class="font-mono">{{ selectedVariant?.stocked ?? 0 }}</div>
            </div>
            <div class="text-right">
              <span class="meta-label">Reserved</span>
              <div class="font-mono">{{ selectedVariant?.reserved ?? 0 }}</div>
            </div>
            <div class="text-right">
              <span class="meta-label">Available</span>
              <div class="font-mono">{{ selectedVariant?.available ?? 0 }}</div>
            </div>
          </div>

          <div class="mt-4 grid grid-cols-1 items-end gap-3 md:grid-cols-[2fr_1fr_1fr_auto]">
            <div class="field">
              <label for="stock-variant">Variant *</label>
              <Select
                id="stock-variant"
                v-model="stock.variantId"
                :options="form.variants"
                option-label="title"
                option-value="id"
                :invalid="!!fieldErrors.sku || !!fieldErrors.variant_id"
                fluid
              >
                <template #option="{ option }">{{ option.title }} ({{ option.sku }})</template>
              </Select>
              <Message v-if="fieldErrors.sku || fieldErrors.variant_id" severity="error" size="small" variant="simple">
                {{ fieldErrors.sku || fieldErrors.variant_id }}
              </Message>
            </div>
            <div class="field">
              <label>Mode</label>
              <SelectButton v-model="stock.mode" :options="stockModes" option-label="label" option-value="value" :allow-empty="false" />
            </div>
            <div class="field">
              <label for="stock-value">Value *</label>
              <InputNumber id="stock-value" v-model="stock.value" show-buttons :invalid="!!fieldErrors.value" fluid />
              <Message v-if="fieldErrors.value" severity="error" size="small" variant="simple">{{ fieldErrors.value }}</Message>
            </div>
            <Button
              label="Apply"
              icon="pi pi-check"
              :loading="isSaving"
              :disabled="!canApplyStock"
              @click="applyStock"
            />
          </div>

          <div class="field mt-3">
            <label for="stock-reason">Reason *</label>
            <InputText
              id="stock-reason"
              v-model="stock.reason"
              placeholder="Stock count / delivery..."
              :invalid="!!fieldErrors.reason"
              fluid
            />
            <Message v-if="fieldErrors.reason" severity="error" size="small" variant="simple">{{ fieldErrors.reason }}</Message>
          </div>
        </template>
      </Card>
    </div>

    <!-- ===================== Edit image dialog ======================== -->
    <Dialog v-model:visible="editVisible" modal header="Edit image" :style="{ width: '28rem' }">
      <div v-if="editing" class="flex flex-col gap-4">
        <FileUpload
          v-if="!editing.url"
          ref="editUpload"
          name="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          class="image-upload w-full"
          :multiple="false"
          :auto="true"
          :custom-upload="true"
          :show-upload-button="false"
          :show-cancel-button="false"
          :disabled="isBusy"
          :pt="{ header: { style: { display: 'none' } } }"
          @uploader="editUploadHandler"
        >
          <template #content>
            <div class="image-dropzone" role="button" tabindex="0" @click="openPicker(editUpload)" @keydown.enter.prevent="openPicker(editUpload)" @keydown.space.prevent="openPicker(editUpload)">
              <i class="pi pi-cloud-upload image-dropzone__icon" aria-hidden="true" />
              <span class="image-dropzone__title">Drop image here or click to browse</span>
              <span class="image-dropzone__hint">PNG, JPG, WEBP or GIF · max 10 MB</span>
            </div>
          </template>
        </FileUpload>
        <div v-else class="image-dropzone image-dropzone--preview">
          <img :src="editing.url" :alt="editing.alt" class="image-dropzone__preview" />
        </div>
        <div class="field">
          <label for="edit-alt">Alt text *</label>
          <InputText id="edit-alt" v-model="editing.alt" :invalid="!!fieldErrors.alt" fluid />
          <Message v-if="fieldErrors.alt" severity="error" size="small" variant="simple">{{ fieldErrors.alt }}</Message>
        </div>
        <div class="field">
          <label for="edit-caption">Caption</label>
          <InputText id="edit-caption" v-model="editing.caption" :invalid="!!fieldErrors.caption" fluid />
          <Message v-if="fieldErrors.caption" severity="error" size="small" variant="simple">{{ fieldErrors.caption }}</Message>
        </div>
        <label class="flex items-center gap-2 text-sm">
          <Checkbox v-model="editing.thumbnail" binary :disabled="isBusy" />
          Use as thumbnail
        </label>
      </div>
      <template #footer>
        <Button label="Cancel" severity="secondary" outlined :disabled="isBusy" @click="editVisible = false" />
        <Button
          label="Apply"
          icon="pi pi-check"
          :loading="isSaving"
          :disabled="!editing?.alt.trim() || isBusy"
          @click="applyImageEdit"
        />
      </template>
    </Dialog>

    <!-- ===================== Variant dialog =========================== -->
    <Dialog
      v-model:visible="variantVisible"
      modal
      :header="editingVariantId ? 'Edit variant' : 'Add variant'"
      :style="{ width: '28rem' }"
    >
      <div class="flex flex-col gap-4">
        <div class="field">
          <label for="variant-title">Title *</label>
          <InputText id="variant-title" v-model="variantForm.title" :invalid="!!fieldErrors.title" fluid />
          <Message v-if="fieldErrors.title" severity="error" size="small" variant="simple">{{ fieldErrors.title }}</Message>
        </div>
        <div class="field">
          <label for="variant-sku">SKU *</label>
          <InputText id="variant-sku" v-model="variantForm.sku" :invalid="!!fieldErrors.sku" fluid />
          <Message v-if="fieldErrors.sku" severity="error" size="small" variant="simple">{{ fieldErrors.sku }}</Message>
        </div>
        <div class="field">
          <label for="variant-price">Price (MAD) *</label>
          <InputNumber id="variant-price" v-model="variantForm.price" :min="0" :invalid="!!fieldErrors.prices" fluid />
          <Message v-if="fieldErrors.prices" severity="error" size="small" variant="simple">{{ fieldErrors.prices }}</Message>
        </div>
      </div>
      <template #footer>
        <Button label="Cancel" severity="secondary" outlined :disabled="isBusy" @click="variantVisible = false" />
        <Button
          :label="editingVariantId ? 'Save variant' : 'Add variant'"
          icon="pi pi-check"
          :loading="isSaving"
          :disabled="isBusy"
          @click="saveVariant"
        />
      </template>
    </Dialog>

    <!-- ===================== Compatibility dialog ===================== -->
    <Dialog v-model:visible="compatibilityVisible" modal header="Link tooling" :style="{ width: '28rem' }">
      <div class="field">
        <label for="compatibility-moulds">Compatible moulds</label>
        <MultiSelect
          id="compatibility-moulds"
          v-model="compatibilitySelection"
          :options="mouldOptions"
          option-label="name"
          option-value="id"
          display="chip"
          placeholder="Select moulds"
          :disabled="isBusy"
          fluid
        />
      </div>
      <template #footer>
        <Button label="Cancel" severity="secondary" outlined :disabled="isBusy" @click="compatibilityVisible = false" />
        <Button label="Apply" icon="pi pi-check" :loading="isSaving" :disabled="isBusy" @click="applyCompatibility" />
      </template>
    </Dialog>

    <!-- ===================== Gallery lightbox ========================= -->
    <Teleport to="body">
      <Transition name="gallery-fade">
        <Gallery v-if="galleryOpen" v-model:active-index="galleryIndex" fullscreen @keydown.esc="closeGallery">
          <GalleryBackdrop />
          <Button icon="pi pi-times" rounded severity="secondary" aria-label="Close gallery" class="gallery-close" @click="closeGallery" />
          <GalleryPrev><i class="pi pi-arrow-left" /></GalleryPrev>
          <GalleryNext><i class="pi pi-arrow-right" /></GalleryNext>
          <GalleryContent>
            <GalleryItem v-for="img in form.images" :key="img.id">
              <img :src="img.url" :alt="img.alt" />
            </GalleryItem>
          </GalleryContent>
        </Gallery>
      </Transition>
    </Teleport>
    </div>
  </div>
</template>

<style scoped lang="scss">
/* Tailwind covers layout; SCSS only for what utilities can't express. */
.product-page {
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;

    > label {
      font-size: 0.8125rem;
      font-weight: 600;
    }
  }

  .meta-item {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .meta-label {
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--p-text-muted-color);
  }

  .meta-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.875rem;
  }

  .spec-row {
    background: light-dark(var(--p-surface-100), var(--p-surface-800));
  }

  /* ---- Media grid tiles ---- */
  .media-tile {
    transition:
      border-color 0.15s ease,
      box-shadow 0.15s ease;

    &:hover {
      box-shadow: 0 4px 14px rgb(0 0 0 / 0.08);
    }

    &--primary {
      border-color: var(--p-primary-color);
    }
  }

  .media-thumb {
    cursor: zoom-in;

    img {
      transition: transform 0.25s ease;
    }

    .media-zoom {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: #fff;
      font-size: 1.5rem;
      background: rgb(0 0 0 / 0.35);
      opacity: 0;
      transition: opacity 0.2s ease;
    }

    &:hover {
      img {
        transform: scale(1.04);
      }
      .media-zoom {
        opacity: 1;
      }
    }
  }
}

/* Full-width, buttonless upload drop zones (also used inside teleported dialogs). */
.image-upload {
  width: 100%;
  --p-fileupload-content-padding: 0;

  :deep(.p-fileupload-content) {
    padding: 0;
    border: 0;
    background: transparent;
  }

  :deep(.p-fileupload-content[data-p-highlight='true']) .image-dropzone {
    border-color: var(--p-primary-color);
    background: color-mix(in srgb, var(--p-primary-color) 8%, transparent);
  }
}

.image-dropzone {
  display: flex;
  width: 100%;
  min-height: 10rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  padding: 1.5rem;
  border: 1px dashed var(--p-primary-color);
  border-radius: 0.75rem;
  background: light-dark(var(--p-surface-50), var(--p-surface-900));
  color: var(--p-text-muted-color);
  cursor: pointer;
  text-align: center;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;

  &:hover,
  &:focus-visible {
    border-color: var(--p-primary-color);
    background: color-mix(in srgb, var(--p-primary-color) 8%, transparent);
    outline: none;
  }

  &__icon {
    color: var(--p-primary-color);
    font-size: 2rem;
  }

  &__title {
    color: var(--p-text-color);
    font-size: 0.9375rem;
    font-weight: 600;
  }

  &__hint {
    font-size: 0.75rem;
  }

  &--preview {
    overflow: hidden;
    padding: 0;
    cursor: default;
  }

  &__preview {
    display: block;
    width: 100%;
    max-height: 18rem;
    object-fit: contain;
  }
}

/* Teleported to <body>, so these must not be scoped under .product-page */
.gallery-close {
  position: fixed;
  top: 1rem;
  right: 1rem;
  z-index: 10;
}

.gallery-fade-enter-active,
.gallery-fade-leave-active {
  transition:
    opacity 0.25s ease,
    backdrop-filter 0.25s ease;
}

.gallery-fade-enter-from,
.gallery-fade-leave-to {
  opacity: 0;
  backdrop-filter: blur(0);
}
</style>