import type {
  ApiProduct,
  Attachment,
  ApiSpecs,
  CategoryOption,
  InventoryAdjustResult,
  InventoryRow,
  Product,
  ProductImage,
  ProductPatch,
  RelatedProduct,
  Spec,
  SpecValue,
  Variant,
  VariantWritePayload,
} from '@/types/products'

const CORE_SPEC_KEYS = new Set([
  'material',
  'weight_g',
  'length_mm',
  'width_mm',
  'height_mm',
  'machine_class',
  'series',
])

const SPEC_META: Record<string, { label: string; unit: string; type: 'number' | 'text' }> = {
  power_w: { label: 'Power', unit: 'W', type: 'number' },
  voltage_v: { label: 'Voltage', unit: 'V', type: 'number' },
  frequency_hz: { label: 'Frequency', unit: 'Hz', type: 'number' },
  programmes: { label: 'Programmes', unit: 'cyc', type: 'number' },
  cake_diameter_mm: { label: 'Cake diameter', unit: 'mm', type: 'text' },
  capacity_kg: { label: 'Capacity', unit: 'kg', type: 'number' },
  temperature_range_c: { label: 'Temperature range', unit: '°C', type: 'text' },
  cavity_count: { label: 'Cavities', unit: '', type: 'number' },
}

const DIMENSION_KEYS = {
  weight: 'weight_g',
  length: 'length_mm',
  width: 'width_mm',
  height: 'height_mm',
} as const

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function stringOrEmpty(value: unknown): string {
  return typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value)
}

function humanize(key: string): string {
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
    .trim()
}

function inferUnit(key: string): string {
  if (key.endsWith('_mm')) return 'mm'
  if (key.endsWith('_kg')) return 'kg'
  if (key.endsWith('_v')) return 'V'
  if (key.endsWith('_w')) return 'W'
  if (key.endsWith('_hz')) return 'Hz'
  if (key.endsWith('_c')) return '°C'
  return ''
}

function specFromEntry(key: string, rawValue: unknown): Spec {
  const meta = SPEC_META[key]
  const numeric = numberOrNull(rawValue)
  const isTextRange = typeof rawValue === 'string' && /[^\d.\s]/.test(rawValue)
  const type: Spec['type'] = meta?.type ?? (numeric !== null && !isTextRange ? 'number' : 'text')

  return {
    key,
    label: meta?.label ?? humanize(key),
    value: type === 'number' ? numeric : stringOrEmpty(rawValue),
    unit: meta?.unit ?? inferUnit(key),
    type,
  }
}

export function mapSpecsToRows(specs: ApiSpecs): Spec[] {
  return Object.entries(asRecord(specs))
    .filter(([key]) => !CORE_SPEC_KEYS.has(key))
    .map(([key, value]) => specFromEntry(key, value))
}

export function mapSpecRowsToRecord(specs: Spec[]): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {}
  for (const spec of specs) {
    const key = spec.key.trim()
    if (!key || CORE_SPEC_KEYS.has(key)) continue
    const value = spec.value
    if (value === null || value === '' || value === undefined) {
      result[key] = ''
      continue
    }
    if (spec.type === 'number') {
      const numeric = numberOrNull(value)
      result[key] = numeric ?? 0
      continue
    }
    result[key] = typeof value === 'boolean' ? value : stringOrEmpty(value)
  }
  return result
}

function mapImages(images: ApiProduct['images'], thumbnail: string | null): ProductImage[] {
  return images.map((image) => {
    const primary = image.primary ?? (thumbnail !== null && thumbnail !== '' && image.url === thumbnail)
    return {
      id: image.id,
      url: image.url,
      alt: image.alt ?? '',
      caption: image.caption ?? '',
      primary,
      thumbnail: primary,
    }
  })
}

function inventoryTotals(rows: InventoryRow[]) {
  let stocked = 0
  let reserved = 0
  let available = 0
  for (const row of rows) {
    for (const level of row.levels) {
      stocked += level.stocked_quantity
      reserved += level.reserved_quantity
      available += level.available_quantity
    }
  }
  return { stocked, reserved, available }
}

function mapVariants(api: ApiProduct, inventory: InventoryRow[]): Variant[] {
  const byVariantId = new Map(inventory.map((row) => [row.variant_id, row]))
  return api.variants.map((variant) => {
    const row = byVariantId.get(variant.id)
    const totals = row ? inventoryTotals([row]) : null
    const fallbackAvailable = variant.inventory?.available_quantity ?? 0
    return {
      id: variant.id,
      title: variant.title,
      sku: variant.sku ?? '',
      price: variant.price?.amount ?? 0,
      currencyCode: variant.price?.currency_code ?? 'mad',
      available: totals?.available ?? fallbackAvailable,
      reserved: totals?.reserved ?? 0,
      stocked: totals?.stocked ?? fallbackAvailable,
    }
  })
}

function mapRelated(products: RelatedProduct[]): Attachment[] {
  return products.map((product) => ({
    id: product.id,
    title: product.title,
    meta: product.handle,
    thumb: product.thumbnail ?? '',
  }))
}

export function mapApiProductToForm(
  api: ApiProduct,
  categories: CategoryOption[],
  inventory: InventoryRow[]
): Product {
  const specs = asRecord(api.specs)
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]))
  const related = api.compatible_moulds?.length ? api.compatible_moulds : (api.compatible_machines ?? [])
  const moulds = api.compatible_moulds ?? []

  return {
    id: api.id,
    title: api.title,
    handle: api.handle,
    subtitle: api.subtitle ?? '',
    status: api.status === 'published' ? 'published' : 'draft',
    type: api.kind === 'mould' ? 'Mould' : 'Machine',
    categories: api.categories.map((category) => categoryNames.get(category.id) ?? category.name),
    description: api.description ?? '',
    createdAt: api.created_at,
    updatedAt: api.updated_at,
    material: stringOrEmpty(specs.material),
    weight: numberOrNull(specs.weight_g),
    length: numberOrNull(specs.length_mm),
    width: numberOrNull(specs.width_mm),
    height: numberOrNull(specs.height_mm),
    specs: mapSpecsToRows(api.specs),
    images: mapImages(api.images ?? [], api.thumbnail),
    variants: mapVariants(api, inventory),
    attachments: mapRelated(related),
    moulds: moulds.map((mould) => ({ id: mould.id, title: mould.title })),
    machineClass: stringOrEmpty(specs.machine_class),
    series: stringOrEmpty(specs.series),
  }
}

function sameValues(left: unknown[], right: unknown[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index])
}

function apiStatus(status: Product['status']): 'draft' | 'published' {
  return status === 'published' ? 'published' : 'draft'
}

export function buildProductPatch(form: Product, source: Product, categories: CategoryOption[]): ProductPatch {
  const patch: ProductPatch = {}

  if (form.title !== source.title) patch.title = form.title.trim()
  if (form.handle !== source.handle) patch.handle = form.handle.trim()
  if (apiStatus(form.status) !== apiStatus(source.status)) patch.status = apiStatus(form.status)
  if (form.description !== source.description) patch.description = form.description.trim()

  const categoryIds = (names: string[]) =>
    names.map((name) => categories.find((category) => category.name === name)?.id ?? name)
  if (!sameValues(categoryIds(form.categories), categoryIds(source.categories))) {
    patch.category_ids = categoryIds(form.categories)
  }

  if (form.material !== source.material) patch.material = form.material.trim()

  for (const formKey of Object.keys(DIMENSION_KEYS) as (keyof typeof DIMENSION_KEYS)[]) {
    const next = numberOrNull(form[formKey])
    if (next !== null && next !== numberOrNull(source[formKey])) {
      patch[formKey] = next
    }
  }

  const specs = mapSpecRowsToRecord(form.specs)
  const currentSpecs = mapSpecRowsToRecord(source.specs)
  if (JSON.stringify(specs) !== JSON.stringify(currentSpecs)) patch.specs = specs

  return patch
}

export function mapVariantToPayload(variant: Variant, create: boolean): VariantWritePayload {
  const payload: VariantWritePayload = {
    title: variant.title.trim(),
    sku: variant.sku.trim(),
    prices: [{ currency_code: variant.currencyCode || 'mad', amount: Number(variant.price ?? 0) }],
  }
  if (create) payload.initial_stock = Math.max(0, Number(variant.stocked ?? 0))
  return payload
}

export function applyInventoryResult(variants: Variant[], result: InventoryAdjustResult): Variant[] {
  return variants.map((variant) => {
    const matches =
      variant.id === result.variant_id || (!!result.sku && variant.sku === result.sku)
    if (!matches) return variant
    return {
      ...variant,
      stocked: result.stocked_quantity,
      reserved: result.reserved_quantity,
      available: result.available_quantity,
    }
  })
}

export function emptyProduct(): Product {
  return {
    id: '',
    title: '',
    handle: '',
    subtitle: '',
    status: 'draft',
    type: '',
    categories: [],
    description: '',
    createdAt: '',
    updatedAt: '',
    material: '',
    weight: null,
    length: null,
    width: null,
    height: null,
    specs: [],
    images: [],
    variants: [],
    attachments: [],
    moulds: [],
    machineClass: '',
    series: '',
  }
}

export function emptyVariant(): Variant {
  return {
    id: '',
    title: 'New variant',
    sku: '',
    price: 0,
    currencyCode: 'mad',
    available: 0,
    reserved: 0,
    stocked: 0,
  }
}

export type { SpecValue }
