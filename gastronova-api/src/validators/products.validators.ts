import { z } from "zod"
import { boolString, currencyCode, pagination, sortOrder } from "./common.validators"

const specValue = z.union([z.string().max(300), z.number(), z.boolean()])

/** Accept both JSON booleans and multipart strings ("true"/"false"). */
const booleanLike = z.preprocess(
  (value) => value === true || value === "true" || value === 1 || value === "1",
  z.boolean()
)
/**
 * Free-form technical specifications. Recommended keys (not enforced so new machine types
 * don't need a deploy): voltage_v, power_w, frequency_hz, cavity_count, capacity_kg,
 * temperature_range_c, mould_size_mm, plate_diameter_mm, ...
 */
export const specsSchema = z.record(z.string().min(1).max(60), specValue)

export const listProductsQuery = z.object({
  ...pagination,
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional().describe("Category id or handle (includes sub-categories)"),
  kind: z.enum(["machine", "mould"]).optional(),
  status: z.enum(["draft", "proposed", "published", "rejected"]).optional(),
  compatible_with: z.string().trim().max(100).optional().describe("Machine product id: only compatible moulds"),
  in_stock: boolString.optional(),
  currency: currencyCode.optional(),
  sort: z.enum(["created_at", "updated_at", "title"]).default("created_at"),
  order: sortOrder,
})
export type ListProductsQuery = z.infer<typeof listProductsQuery>

export const listMouldsQuery = listProductsQuery.omit({ kind: true })
export type ListMouldsQuery = z.infer<typeof listMouldsQuery>

export const productDetailQuery = z.object({ currency: currencyCode.optional() })
export type ProductDetailQuery = z.infer<typeof productDetailQuery>

const price = z.object({ currency_code: currencyCode, amount: z.number().nonnegative().max(10_000_000) })

const variantCore = {
  title: z.string().trim().min(1).max(150),
  sku: z.string().trim().min(1).max(64),
  barcode: z.string().trim().max(64).optional(),
  options: z.record(z.string(), z.string()).optional(),
  prices: z.array(price).min(1),
  manage_inventory: z.boolean().default(true),
  allow_backorder: z.boolean().default(false),
  initial_stock: z.number().int().nonnegative().max(1_000_000).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
}

export const createVariantBody = z.object(variantCore)
export type CreateVariantBody = z.infer<typeof createVariantBody>

export const updateVariantBody = z
  .object({
    title: variantCore.title,
    sku: variantCore.sku,
    barcode: variantCore.barcode,
    prices: variantCore.prices,
    allow_backorder: z.boolean(),
    manage_inventory: z.boolean(),
    metadata: variantCore.metadata,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Provide at least one field to update" })
export type UpdateVariantBody = z.infer<typeof updateVariantBody>

const productCore = {
  title: z.string().trim().min(2).max(200),
  subtitle: z.string().trim().max(200).optional(),
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Handle must be kebab-case")
    .max(120)
    .optional(),
  description: z.string().max(10_000).optional(),
  status: z.enum(["draft", "published"]).default("draft"),
  thumbnail: z.string().url().optional(),
  category_ids: z.array(z.string()).max(10).default([]),
  weight: z.number().positive().optional().describe("grams"),
  length: z.number().positive().optional().describe("mm"),
  width: z.number().positive().optional().describe("mm"),
  height: z.number().positive().optional().describe("mm"),
  material: z.string().trim().max(100).optional(),
  specs: specsSchema.optional(),
  images: z
    .array(z.object({ url: z.string().url(), alt: z.string().trim().max(200).optional() }))
    .max(20)
    .optional(),
}

export const createProductBody = z.object({
  ...productCore,
  options: z
    .array(z.object({ title: z.string().trim().min(1).max(60), values: z.array(z.string().min(1)).min(1) }))
    .max(3)
    .optional(),
  variants: z.array(createVariantBody).min(1).max(100),
  compatible_machine_ids: z.array(z.string()).max(100).optional().describe("Only for moulds"),
})
export type CreateProductBody = z.infer<typeof createProductBody>

export const updateProductBody = z
  .object({
    ...productCore,
    status: z.enum(["draft", "published"]),
    category_ids: productCore.category_ids,
    compatible_machine_ids: z.array(z.string()).max(100),
    metadata: z.record(z.string(), z.unknown()),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Provide at least one field to update" })
export type UpdateProductBody = z.infer<typeof updateProductBody>

export const productIdParam = z.object({ id: z.string().min(1).max(120) })
export const variantParams = z.object({ id: z.string().min(1).max(120), variantId: z.string().min(1).max(120) })
export const imageParams = z.object({ id: z.string().min(1).max(120), imageId: z.string().min(1).max(120) })
export const variantIdParam = z.object({ variantId: z.string().min(1).max(120) })

export const addImageBody = z.object({
  url: z.string().url(),
  alt: z.string().trim().max(200).optional(),
  make_thumbnail: booleanLike.default(false),
})
export type AddImageBody = z.infer<typeof addImageBody>

export const uploadImageBody = z.object({
  alt: z.string().trim().min(1, "Alt text is required").max(200),
  make_thumbnail: booleanLike.default(false),
})
export type UploadImageBody = z.infer<typeof uploadImageBody>

export const updateImageBody = z
  .object({
    alt: z.string().trim().min(1).max(200),
    caption: z.string().trim().max(300).nullable(),
    make_thumbnail: z.boolean().default(false),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "Provide at least one field to update" })
export type UpdateImageBody = z.infer<typeof updateImageBody>

export const categoryBody = z.object({
  name: z.string().trim().min(2).max(100),
  handle: productCore.handle,
  description: z.string().max(2000).optional(),
  parent_category_id: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
  is_internal: z.boolean().default(false),
  rank: z.number().int().min(0).optional(),
})
export type CategoryBody = z.infer<typeof categoryBody>

export const updateCategoryBody = categoryBody
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Provide at least one field to update" })
export type UpdateCategoryBody = z.infer<typeof updateCategoryBody>

export const adjustInventoryBody = z
  .object({
    adjustment: z.number().int().min(-1_000_000).max(1_000_000).optional(),
    set_to: z.number().int().min(0).max(1_000_000).optional(),
    location_id: z.string().optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .refine((v) => (v.adjustment === undefined) !== (v.set_to === undefined), {
    message: "Provide exactly one of `adjustment` (delta) or `set_to` (absolute quantity)",
  })
export type AdjustInventoryBody = z.infer<typeof adjustInventoryBody>

export const compatibilityBody = z.object({ machine_ids: z.array(z.string().min(1)).max(100) })
export type CompatibilityBody = z.infer<typeof compatibilityBody>

export const productCompatibilityBody = z.object({
  product_ids: z.array(z.string().min(1)).max(100),
})
export type ProductCompatibilityBody = z.infer<typeof productCompatibilityBody>

/** Staff UI shape: adjust by SKU rather than by internal variant id. */
export const adjustInventoryBySkuBody = z
  .object({
    sku: z.string().trim().min(1).max(64),
    mode: z.enum(["delta", "set"]),
    value: z.number().int().min(-1_000_000).max(1_000_000),
    reason: z.string().trim().min(1, "Reason is required").max(300),
  })
  .refine((value) => value.mode !== "set" || value.value >= 0, {
    path: ["value"],
    message: "Absolute stock cannot be negative",
  })
export type AdjustInventoryBySkuBody = z.infer<typeof adjustInventoryBySkuBody>
