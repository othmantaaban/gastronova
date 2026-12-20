export type ProductStatus = 'published' | 'draft' | 'archived'
export type ApiProductStatus = 'draft' | 'proposed' | 'published' | 'rejected'
export type SpecValue = string | number | boolean | null

export interface ProductImage {
  id: string
  url: string
  alt: string
  caption: string
  primary: boolean
  thumbnail: boolean
}

export interface Spec {
  key: string
  label: string
  value: SpecValue
  unit: string
  type: 'number' | 'text'
}

export interface Variant {
  id: string
  title: string
  sku: string
  price: number
  currencyCode: string
  available: number
  reserved: number
  stocked: number
}

export interface Attachment {
  id: string
  title: string
  meta: string
  thumb: string
}

export interface RelatedProduct {
  id: string
  title: string
  handle: string
  thumbnail: string | null
}

export interface Product {
  id: string
  title: string
  handle: string
  subtitle: string
  status: ProductStatus
  type: string
  categories: string[]
  description: string
  createdAt: string
  updatedAt: string
  material: string
  weight: number | null
  length: number | null
  width: number | null
  height: number | null
  specs: Spec[]
  images: ProductImage[]
  variants: Variant[]
  attachments: Attachment[]
  moulds: { id: string; title: string }[]
  machineClass: string
  series: string
}

export interface CategoryOption {
  id: string
  name: string
  handle: string
}

export interface ApiProductImage {
  id: string
  url: string
  alt: string | null
  caption?: string | null
  primary?: boolean
  file_id?: string | null
}

export interface ApiVariant {
  id: string
  title: string
  sku: string | null
  barcode?: string | null
  options?: Record<string, unknown>
  price: { amount: number; currency_code: string | null } | null
  inventory?: {
    managed: boolean
    available_quantity: number | null
    in_stock: boolean
    allow_backorder: boolean
  }
  metadata?: unknown
}

export type ApiSpecs = Record<string, unknown>

export interface ApiProduct {
  id: string
  title: string
  subtitle: string | null
  handle: string
  description: string | null
  status: string
  kind: string
  thumbnail: string | null
  images: ApiProductImage[]
  categories: CategoryOption[]
  specs: ApiSpecs
  price_from: number | null
  in_stock: boolean
  variants: ApiVariant[]
  created_at: string
  updated_at: string
  compatible_moulds?: RelatedProduct[]
  compatible_machines?: RelatedProduct[]
}

export interface InventoryLevel {
  location_id: string
  stocked_quantity: number
  reserved_quantity: number
  available_quantity: number
}

export interface InventoryRow {
  variant_id: string
  sku: string | null
  title: string
  manage_inventory: boolean
  inventory_item_id: string | null
  levels: InventoryLevel[]
}

export interface InventoryAdjustResult {
  variant_id: string
  sku?: string
  product_id?: string | null
  location_id: string
  stocked_quantity: number
  reserved_quantity: number
  available_quantity: number
}

export interface ProductPatch {
  title?: string
  handle?: string
  status?: 'draft' | 'published'
  description?: string
  category_ids?: string[]
  material?: string
  weight?: number
  length?: number
  width?: number
  height?: number
  specs?: Record<string, string | number | boolean>
  compatible_machine_ids?: string[]
}

export interface VariantWritePayload {
  title: string
  sku: string
  prices: { currency_code: string; amount: number }[]
  initial_stock?: number
}

export interface InventoryAdjustPayload {
  sku: string
  mode: 'delta' | 'set'
  value: number
  reason: string
}

export interface ImageEditPayload {
  alt?: string
  caption?: string | null
  make_thumbnail?: boolean
}
