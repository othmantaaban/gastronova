import { ContainerRegistrationKeys, Modules, QueryContext } from "@medusajs/framework/utils"
import {
  createProductCategoriesWorkflow,
  createProductVariantsWorkflow,
  createProductsWorkflow,
  deleteProductCategoriesWorkflow,
  deleteProductVariantsWorkflow,
  deleteProductsWorkflow,
  updateProductCategoriesWorkflow,
  updateProductVariantsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { env } from "../config/env"
import { GASTRONOVA_MODULE } from "../medusa/modules/gastronova"
import type GastronovaModuleService from "../medusa/modules/gastronova/service"
import type { AuthContext, Container } from "../types"
import type { MulterFile } from "../types/multer"
import { STAFF_ROLES } from "../types"
import { db } from "../utils/db"
import { badRequest, conflict, notFound } from "../utils/errors"
import type {
  AddImageBody,
  AdjustInventoryBody,
  AdjustInventoryBySkuBody,
  CategoryBody,
  CreateProductBody,
  CreateVariantBody,
  ListProductsQuery,
  UpdateCategoryBody,
  UpdateImageBody,
  UpdateProductBody,
  UpdateVariantBody,
  UploadImageBody,
} from "../validators/products.validators"

export const MOULDS_CATEGORY_HANDLE = "moulds"

/** Internal "staff" viewer used to read back drafts after admin writes. */
const SYSTEM_STAFF: AuthContext = {
  actorId: "system",
  actorType: "user",
  role: "admin",
  authIdentityId: "system",
  email: "system@gastronova.local",
}

interface CategoryNode {
  id: string
  name: string
  handle: string
  parent_category_id: string | null
}

interface RawVariant {
  id: string
  title: string
  sku: string | null
  barcode: string | null
  manage_inventory: boolean
  allow_backorder: boolean
  metadata: Record<string, unknown> | null
  options?: { value: string; option?: { title: string } }[]
  calculated_price?: { calculated_amount: number | null; currency_code: string | null } | null
  inventory_items?: {
    required_quantity: number
    inventory?: {
      id: string
      location_levels?: { location_id: string; stocked_quantity: number; reserved_quantity: number }[]
    }
  }[]
}

interface RawProduct {
  id: string
  title: string
  subtitle: string | null
  handle: string
  description: string | null
  status: string
  thumbnail: string | null
  weight: number | null
  length: number | null
  width: number | null
  height: number | null
  material: string | null
  metadata: Record<string, unknown> | null
  created_at: string
  updated_at: string
  images?: { id: string; url: string; metadata: Record<string, unknown> | null }[]
  categories?: { id: string; name: string; handle: string }[]
  variants?: RawVariant[]
}

interface ImageRecord {
  id?: string
  url: string
  metadata: Record<string, unknown>
}

const PRODUCT_FIELDS = [
  "id", "title", "subtitle", "handle", "description", "status", "thumbnail",
  "weight", "length", "width", "height", "material", "metadata", "created_at", "updated_at",
  "images.id", "images.url", "images.metadata",
  "categories.id", "categories.name", "categories.handle",
  "variants.id", "variants.title", "variants.sku", "variants.barcode",
  "variants.manage_inventory", "variants.allow_backorder", "variants.metadata",
  "variants.options.value", "variants.options.option.title",
  "variants.calculated_price.calculated_amount", "variants.calculated_price.currency_code",
  "variants.inventory_items.required_quantity",
  "variants.inventory_items.inventory.id",
  "variants.inventory_items.inventory.location_levels.location_id",
  "variants.inventory_items.inventory.location_levels.stocked_quantity",
  "variants.inventory_items.inventory.location_levels.reserved_quantity",
]

export class ProductService {
  private readonly gn: GastronovaModuleService

  constructor(private readonly container: Container) {
    this.gn = container.resolve(GASTRONOVA_MODULE)
  }

  private get products() {
    return this.container.resolve(Modules.PRODUCT)
  }
  private get inventory() {
    return this.container.resolve(Modules.INVENTORY)
  }
  private get query() {
    return this.container.resolve(ContainerRegistrationKeys.QUERY)
  }

  // ───────────────────────── categories ─────────────────────────

  private async categoryTree(): Promise<CategoryNode[]> {
    const cats = await this.products.listProductCategories(
      {},
      { select: ["id", "name", "handle", "parent_category_id"], take: 1000 }
    )
    return cats.map((c) => ({
      id: c.id,
      name: c.name,
      handle: c.handle,
      parent_category_id: c.parent_category_id ?? null,
    }))
  }

  private descendants(tree: CategoryNode[], rootId: string): string[] {
    const out = new Set([rootId])
    let grew = true
    while (grew) {
      grew = false
      for (const c of tree) {
        if (c.parent_category_id && out.has(c.parent_category_id) && !out.has(c.id)) {
          out.add(c.id)
          grew = true
        }
      }
    }
    return [...out]
  }

  private mouldCategoryIds(tree: CategoryNode[]): string[] {
    const root = tree.find((c) => c.handle === MOULDS_CATEGORY_HANDLE)
    return root ? this.descendants(tree, root.id) : []
  }

  async listCategories(auth?: AuthContext) {
    const isStaff = !!auth && STAFF_ROLES.includes(auth.role)
    const filters = isStaff ? {} : { is_active: true, is_internal: false }
    const cats = await this.products.listProductCategories(
      filters,
      {
        select: ["id", "name", "handle", "description", "parent_category_id", "rank", "is_active", "is_internal"],
        order: { rank: "ASC" },
        take: 1000,
      }
    )
    const byId = new Map(cats.map((c) => [c.id, c]))
    return cats.map((c) => {
      const parent = c.parent_category_id ? byId.get(c.parent_category_id) : undefined
      return {
        ...c,
        parent_category: parent ? { id: parent.id, name: parent.name, handle: parent.handle } : null,
      }
    })
  }

  async createCategory(input: CategoryBody) {
    const { result } = await createProductCategoriesWorkflow(this.container).run({
      // @ts-ignore
      input: { product_categories: [{ ...input, handle: input.handle }] },
    })
    return result[0]
  }

  async updateCategory(id: string, patch: UpdateCategoryBody) {
    const exists = await this.products.listProductCategories({ id }, { select: ["id"] })
    if (!exists.length) throw notFound("Category")
    const { result } = await updateProductCategoriesWorkflow(this.container).run({
      input: { selector: { id }, update: patch },
    })
    return result[0]
  }

  async deleteCategory(id: string) {
    const tree = await this.categoryTree()
    if (!tree.some((c) => c.id === id)) throw notFound("Category")
    if (tree.some((c) => c.parent_category_id === id)) throw conflict("Category has sub-categories; move or delete them first")
    const [, count] = await this.products.listAndCountProducts({ categories: { id: [id] } }, { select: ["id"], take: 1 })
    if (count > 0) throw conflict("Category still contains products; re-assign them first")
    await deleteProductCategoriesWorkflow(this.container).run({ input: [id] })
  }

  // ───────────────────────── read ─────────────────────────

  async list(q: ListProductsQuery, viewer: AuthContext | undefined, forceKind?: "mould") {
    const isStaff = !!viewer && STAFF_ROLES.includes(viewer.role)
    const currency = q.currency ?? env.DEFAULT_CURRENCY_CODE
    const tree = await this.categoryTree()
    const mouldIds = this.mouldCategoryIds(tree)
    const kind = forceKind ?? q.kind

    const filters: Record<string, unknown> = {}
    if (q.q) filters.q = q.q
    if (!isStaff) filters.status = "published"
    else if (q.status) filters.status = q.status

    // Category constraints → one allowed-category-id set.
    let categoryIds: string[] | undefined
    if (q.category) {
      const node = tree.find((c) => c.id === q.category || c.handle === q.category)
      if (!node) return { items: [], total: 0, currency }
      categoryIds = this.descendants(tree, node.id)
    }
    if (kind === "mould") {
      const mouldSet = new Set(mouldIds)
      categoryIds = categoryIds ? categoryIds.filter((c) => mouldSet.has(c)) : mouldIds
    }
    if (kind === "machine") {
      const mouldSet = new Set(mouldIds)
      const machineCats = tree.map((c) => c.id).filter((c) => !mouldSet.has(c))
      const machineSet = new Set(machineCats)
      categoryIds = categoryIds ? categoryIds.filter((c) => machineSet.has(c)) : machineCats
    }
    if (categoryIds) {
      if (!categoryIds.length) return { items: [], total: 0, currency }
      filters.categories = { id: categoryIds }
    }

    // ID-set constraints (compatibility, stock) are intersected.
    const idSets: Set<string>[] = []
    if (q.compatible_with) {
      const links = await this.gn.listMouldCompatibilities({ machine_product_id: q.compatible_with }, { take: 5000 })
      idSets.push(new Set(links.map((l) => l.mould_product_id)))
    }
    if (q.in_stock) idSets.push(new Set(await this.inStockProductIds()))
    if (idSets.length) {
      const [first, ...rest] = idSets
      const ids = [...first].filter((id) => rest.every((s) => s.has(id)))
      if (!ids.length) return { items: [], total: 0, currency }
      filters.id = ids
    }

    const [rows, total] = await this.products.listAndCountProducts(filters, {
      select: ["id"],
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      order: { [q.sort]: q.order.toUpperCase() },
    })
    const items = await this.hydrate(
      rows.map((r) => r.id),
      currency,
      tree
    )
    return { items, total, currency }
  }

  async get(idOrHandle: string, viewer: AuthContext | undefined, currency = env.DEFAULT_CURRENCY_CODE, forceKind?: "mould") {
    const isStaff = !!viewer && STAFF_ROLES.includes(viewer.role)
    const [found] = await this.products.listProducts(
      idOrHandle.startsWith("prod_") ? { id: idOrHandle } : { handle: idOrHandle },
      { select: ["id", "status"], take: 1 }
    )
    if (!found || (!isStaff && found.status !== "published")) throw notFound("Product")

    const tree = await this.categoryTree()
    const [view] = await this.hydrate([found.id], currency, tree)
    if (forceKind === "mould" && view.kind !== "mould") throw notFound("Mould")

    const links =
      view.kind === "mould"
        ? await this.gn.listMouldCompatibilities({ mould_product_id: view.id }, { take: 1000 })
        : await this.gn.listMouldCompatibilities({ machine_product_id: view.id }, { take: 1000 })
    const relatedIds = links.map((l) => (view.kind === "mould" ? l.machine_product_id : l.mould_product_id))
    const related = relatedIds.length
      ? await this.products.listProducts(
          { id: relatedIds, ...(isStaff ? {} : { status: "published" }) },
          { select: ["id", "title", "handle", "thumbnail"] }
        )
      : []
    return {
      ...view,
      ...(view.kind === "mould" ? { compatible_machines: related } : { compatible_moulds: related }),
    }
  }

  private async hydrate(ids: string[], currency: string, tree: CategoryNode[]) {
    if (!ids.length) return []
    const mouldIds = new Set(this.mouldCategoryIds(tree))
    const { data } = await this.query.graph({
      entity: "product",
      fields: PRODUCT_FIELDS,
      filters: { id: ids },
      context: { variants: { calculated_price: QueryContext({ currency_code: currency }) } },
    })
    const byId = new Map((data as unknown as RawProduct[]).map((p) => [p.id, p]))
    return ids.flatMap((id) => {
      const p = byId.get(id)
      return p ? [this.toView(p, mouldIds)] : []
    })
  }

  private toView(p: RawProduct, mouldCategoryIds: Set<string>) {
    const meta = p.metadata ?? {}
    const variants = (p.variants ?? []).map((v) => {
      const levels = (v.inventory_items ?? []).flatMap((ii) => ii.inventory?.location_levels ?? [])
      const available = levels.reduce((n, l) => n + (l.stocked_quantity - l.reserved_quantity), 0)
      const managed = v.manage_inventory
      return {
        id: v.id,
        title: v.title,
        sku: v.sku,
        barcode: v.barcode,
        options: Object.fromEntries((v.options ?? []).map((o) => [o.option?.title ?? "option", o.value])),
        price:
          v.calculated_price?.calculated_amount != null
            ? { amount: Number(v.calculated_price.calculated_amount), currency_code: v.calculated_price.currency_code }
            : null,
        inventory: {
          managed,
          available_quantity: managed ? Math.max(0, available) : null,
          in_stock: !managed || v.allow_backorder || available > 0,
          allow_backorder: v.allow_backorder,
        },
        metadata: v.metadata,
      }
    })
    const prices = variants.flatMap((v) => (v.price ? [v.price.amount] : []))
    return {
      id: p.id,
      title: p.title,
      subtitle: p.subtitle,
      handle: p.handle,
      description: p.description,
      status: p.status,
      kind: (p.categories ?? []).some((c) => mouldCategoryIds.has(c.id)) ? ("mould" as const) : ("machine" as const),
      thumbnail: p.thumbnail,
      images: (p.images ?? []).map((i) => {
        const meta = (i.metadata ?? {}) as { alt?: string; caption?: string; file_id?: string }
        return {
          id: i.id,
          url: i.url,
          alt: meta.alt ?? null,
          caption: meta.caption ?? null,
          primary: p.thumbnail === i.url,
          file_id: meta.file_id ?? null,
        }
      }),
      categories: p.categories ?? [],
      specs: {
        weight_g: p.weight,
        length_mm: p.length,
        width_mm: p.width,
        height_mm: p.height,
        material: p.material,
        ...((meta.specs as Record<string, unknown> | undefined) ?? {}),
      },
      price_from: prices.length ? Math.min(...prices) : null,
      in_stock: variants.some((v) => v.inventory.in_stock),
      variants,
      created_at: p.created_at,
      updated_at: p.updated_at,
    }
  }

  private async inStockProductIds(): Promise<string[]> {
    const rows = await db(this.container).rows<{ product_id: string }>(
      `SELECT v.product_id
         FROM product_variant v
         LEFT JOIN product_variant_inventory_item l ON l.variant_id = v.id AND l.deleted_at IS NULL
         LEFT JOIN inventory_level il ON il.inventory_item_id = l.inventory_item_id AND il.deleted_at IS NULL
        WHERE v.deleted_at IS NULL
        GROUP BY v.id, v.product_id, v.manage_inventory, v.allow_backorder
       HAVING v.manage_inventory = false OR v.allow_backorder = true
           OR COALESCE(SUM(il.stocked_quantity - il.reserved_quantity), 0) > 0`
    )
    return [...new Set(rows.map((r) => r.product_id))]
  }

  // ───────────────────────── write: products ─────────────────────────

  private async defaults() {
    const channels = await this.container.resolve(Modules.SALES_CHANNEL).listSalesChannels({}, { take: 1 })
    const locations = await this.container.resolve(Modules.STOCK_LOCATION).listStockLocations({}, { take: 1 })
    return { salesChannelId: channels[0]?.id, stockLocationId: locations[0]?.id }
  }

  private async assertMachines(machineIds: string[]) {
    if (!machineIds.length) return
    const tree = await this.categoryTree()
    const mouldIds = new Set(this.mouldCategoryIds(tree))
    const found = await this.products.listProducts({ id: machineIds }, { relations: ["categories"], take: machineIds.length })
    const missing = machineIds.filter((id) => !found.some((p) => p.id === id))
    if (missing.length) throw badRequest("Unknown machine product id(s)", { ids: missing })
    const notMachines = found.filter((p) => (p.categories ?? []).some((c) => mouldIds.has(c.id))).map((p) => p.id)
    if (notMachines.length) throw badRequest("Compatibility targets must be machines, not moulds", { ids: notMachines })
  }

  async create(input: CreateProductBody) {
    const tree = await this.categoryTree()
    const mouldIds = new Set(this.mouldCategoryIds(tree))
    const isMould = input.category_ids.some((c) => mouldIds.has(c))
    if (input.compatible_machine_ids?.length && !isMould) {
      throw badRequest("`compatible_machine_ids` can only be set for products in the Moulds category")
    }
    await this.assertMachines(input.compatible_machine_ids ?? [])

    const { salesChannelId, stockLocationId } = await this.defaults()
    const optionTitle = "Configuration"
    const options = input.options ?? [{ title: optionTitle, values: [...new Set(input.variants.map((v) => v.title))] }]

    const { result } = await createProductsWorkflow(this.container).run({
      input: {
        products: [
          {
            title: input.title,
            subtitle: input.subtitle,
            handle: input.handle,
            description: input.description,
            status: input.status,
            thumbnail: input.thumbnail ?? input.images?.[0]?.url,
            category_ids: input.category_ids,
            weight: input.weight,
            length: input.length,
            width: input.width,
            height: input.height,
            material: input.material,
            metadata: { specs: input.specs ?? {} },
            images: input.images?.map((i) => ({ url: i.url, metadata: { alt: i.alt ?? null } })),
            // @ts-ignore
            options,
            // @ts-ignore
            variants: input.variants.map((v) => ({
              title: v.title,
              sku: v.sku,
              barcode: v.barcode,
              manage_inventory: v.manage_inventory,
              allow_backorder: v.allow_backorder,
              metadata: v.metadata,
              options: v.options ?? { [optionTitle]: v.title },
              prices: v.prices,
            })),
            sales_channels: salesChannelId ? [{ id: salesChannelId }] : undefined,
          },
        ],
      },
    })
    const product = result[0]

    for (const v of input.variants) {
      if (v.initial_stock === undefined || !v.manage_inventory) continue
      const created = product.variants?.find((pv) => pv.sku === v.sku)
      if (created) await this.setStock(created.id, { set_to: v.initial_stock }, stockLocationId)
    }
    if (input.compatible_machine_ids?.length) await this.replaceCompatibility(product.id, input.compatible_machine_ids)
    return this.get(product.id, SYSTEM_STAFF)
  }

  async update(id: string, patch: UpdateProductBody) {
    const [existing] = await this.products.listProducts({ id }, { select: ["id", "metadata"], take: 1 })
    if (!existing) throw notFound("Product")

    const { specs, compatible_machine_ids, metadata, images, ...rest } = patch
    if (compatible_machine_ids) {
      const tree = await this.categoryTree()
      const view = await this.hydrate([id], env.DEFAULT_CURRENCY_CODE, tree)
      const nextCats = patch.category_ids
      const isMould = nextCats
        ? nextCats.some((c) => this.mouldCategoryIds(tree).includes(c))
        : view[0]?.kind === "mould"
      if (!isMould) throw badRequest("`compatible_machine_ids` can only be set for moulds")
      await this.assertMachines(compatible_machine_ids)
    }

    const update: Record<string, unknown> = { ...rest }
    if (specs || metadata) {
      const current = (existing.metadata ?? {}) as Record<string, unknown>
      update.metadata = {
        ...current,
        ...(metadata ?? {}),
        ...(specs ? { specs: { ...((current.specs as Record<string, unknown>) ?? {}), ...specs } } : {}),
      }
    }
    if (images) update.images = images.map((i) => ({ url: i.url, metadata: { alt: i.alt ?? null } }))

    if (Object.keys(update).length) {
      await updateProductsWorkflow(this.container).run({ input: { selector: { id }, update } })
    }
    if (compatible_machine_ids) await this.replaceCompatibility(id, compatible_machine_ids)
    return this.get(id, SYSTEM_STAFF)
  }

  async remove(id: string) {
    const [existing] = await this.products.listProducts({ id }, { select: ["id"], take: 1 })
    if (!existing) throw notFound("Product")
    const inUse = await db(this.container).one<{ n: string }>(
      `SELECT COUNT(*) AS n FROM order_record WHERE deleted_at IS NULL AND items @> CAST(:probe AS jsonb)`,
      { probe: JSON.stringify([{ product_id: id }]) }
    )
    if (Number(inUse?.n ?? 0) > 0) {
      throw conflict("Product appears in existing orders; set its status to draft instead of deleting it")
    }
    await deleteProductsWorkflow(this.container).run({ input: { ids: [id] } })
    const links = await this.gn.listMouldCompatibilities(
      { $or: [{ mould_product_id: id }, { machine_product_id: id }] },
      { take: 5000 }
    )
    if (links.length) await this.gn.deleteMouldCompatibilities(links.map((l) => l.id))
  }

  // ───────────────────────── write: variants ─────────────────────────

  private async assertVariantOf(productId: string, variantId: string) {
    const [v] = await this.products.listProductVariants({ id: variantId, product_id: productId }, { select: ["id"], take: 1 })
    if (!v) throw notFound("Variant")
  }

  async addVariant(productId: string, input: CreateVariantBody) {
    const { stockLocationId } = await this.defaults()
    const [product] = await this.products.listProducts({ id: productId }, { relations: ["options", "options.values"], take: 1 })
    if (!product) throw notFound("Product")

    let options = input.options
    if (!options) {
      const firstOption = product.options?.[0]
      if (!firstOption) throw badRequest("Product has no options; pass `options` for the variant")
      options = { [firstOption.title]: input.title }
    }
    // Medusa rejects variants whose option value isn't registered on the product option yet.
    for (const [title, value] of Object.entries(options)) {
      const opt = product.options?.find((o) => o.title === title)
      if (!opt) throw badRequest(`Product has no option "${title}"`)
      const values = (opt.values ?? []).map((v) => v.value)
      if (!values.includes(value)) {
        // Per-product allowed-value subset: create the value on the option and link it to this product.
        await this.products.updateProductOptionValuesOnProduct({
          product_option_id: opt.id,
          product_id: productId,
          add: [{ value }],
        })
      }
    }

    const { result } = await createProductVariantsWorkflow(this.container).run({
      input: {
        product_variants: [
          {
            product_id: productId,
            title: input.title,
            sku: input.sku,
            barcode: input.barcode,
            manage_inventory: input.manage_inventory,
            allow_backorder: input.allow_backorder,
            metadata: input.metadata,
            options,
            // @ts-ignore
            prices: input.prices,
          },
        ],
      },
    })
    const variant = result[0]
    if (input.initial_stock !== undefined && input.manage_inventory) {
      await this.setStock(variant.id, { set_to: input.initial_stock }, stockLocationId)
    }
    return this.get(productId, SYSTEM_STAFF)
  }

  async updateVariant(productId: string, variantId: string, patch: UpdateVariantBody) {
    await this.assertVariantOf(productId, variantId)
    await updateProductVariantsWorkflow(this.container).run({
      input: { selector: { id: variantId }, update: patch },
    })
    return this.get(productId, SYSTEM_STAFF)
  }

  async removeVariant(productId: string, variantId: string) {
    await this.assertVariantOf(productId, variantId)
    const remaining = await this.products.listProductVariants({ product_id: productId }, { select: ["id"], take: 2 })
    if (remaining.length <= 1) throw conflict("A product must keep at least one variant")
    await deleteProductVariantsWorkflow(this.container).run({ input: { ids: [variantId] } })
  }

  // ───────────────────────── write: media metadata ─────────────────────────

  private async productWithImages(productId: string) {
    const [product] = await this.products.listProducts({ id: productId }, { relations: ["images"], take: 1 })
    if (!product) throw notFound("Product")
    return product
  }

  private imageRecords(product: { images?: { id: string; url: string; metadata?: Record<string, unknown> | null }[] }): ImageRecord[] {
    return (product.images ?? []).map((image) => ({
      id: image.id,
      url: image.url,
      metadata: image.metadata ?? {},
    }))
  }

  private async writeImages(productId: string, images: ImageRecord[], thumbnail?: string | null) {
    const update: Record<string, unknown> = {
      images: images.map((image) => ({ url: image.url, metadata: image.metadata })),
      ...(thumbnail !== undefined ? { thumbnail } : {}),
    }
    await updateProductsWorkflow(this.container).run({
      input: { selector: { id: productId }, update },
    })
    return (await this.get(productId, SYSTEM_STAFF)).images
  }

  async addImage(productId: string, input: AddImageBody) {
    const product = await this.productWithImages(productId)
    const images = this.imageRecords(product)
    images.push({ url: input.url, metadata: { alt: input.alt ?? null } })
    return this.writeImages(productId, images, input.make_thumbnail || !product.thumbnail ? input.url : undefined)
  }

  /** Stores the uploaded file with Medusa's file module, then links it to the product. */
  async uploadImage(productId: string, file: MulterFile, input: UploadImageBody) {
    const fileModule = this.container.resolve(Modules.FILE)
    const filename = file.originalname.replace(/^.*[\\/]/, "").replace(/[^a-zA-Z0-9._-]/g, "_") || "image"
    const created = await fileModule.createFiles({
      filename,
      mimeType: file.mimetype,
      content: file.buffer.toString("base64"),
      access: "public",
    })
    const stored = Array.isArray(created) ? created[0] : created

    const product = await this.productWithImages(productId)
    const images = this.imageRecords(product)
    images.push({ url: stored.url, metadata: { alt: input.alt, file_id: stored.id } })
    return this.writeImages(productId, images, input.make_thumbnail || !product.thumbnail ? stored.url : undefined)
  }

  async updateImage(productId: string, imageId: string, input: UpdateImageBody) {
    const product = await this.productWithImages(productId)
    const target = product.images?.find((image) => image.id === imageId)
    if (!target) throw notFound("Image")

    const metadata = { ...(target.metadata ?? {}) }
    if (input.alt !== undefined) metadata.alt = input.alt
    if (input.caption !== undefined) metadata.caption = input.caption

    const images = this.imageRecords(product).map((image) =>
      image.id === imageId ? { ...image, metadata } : image
    )
    return this.writeImages(productId, images, input.make_thumbnail ? target.url : undefined)
  }

  async setPrimaryImage(productId: string, imageId: string) {
    const product = await this.productWithImages(productId)
    const target = product.images?.find((image) => image.id === imageId)
    if (!target) throw notFound("Image")
    return this.writeImages(productId, this.imageRecords(product), target.url)
  }

  async removeImage(productId: string, imageId: string) {
    const product = await this.productWithImages(productId)
    const target = product.images?.find((image) => image.id === imageId)
    if (!target) throw notFound("Image")

    const fileId = (target.metadata as { file_id?: unknown } | null)?.file_id
    if (typeof fileId === "string") {
      try {
        await this.container.resolve(Modules.FILE).deleteFiles(fileId)
      } catch {
        // The product image is removed even if the underlying file is already gone.
      }
    }

    const images = this.imageRecords(product).filter((image) => image.id !== imageId)
    return this.writeImages(
      productId,
      images,
      product.thumbnail === target.url ? images[0]?.url ?? null : undefined
    )
  }

  // ───────────────────────── inventory ─────────────────────────

  async getInventory(productId: string) {
    const { data } = await this.query.graph({
      entity: "product",
      fields: [
        "id", "variants.id", "variants.sku", "variants.title", "variants.manage_inventory",
        "variants.inventory_items.inventory.id",
        "variants.inventory_items.inventory.location_levels.location_id",
        "variants.inventory_items.inventory.location_levels.stocked_quantity",
        "variants.inventory_items.inventory.location_levels.reserved_quantity",
      ],
      filters: { id: productId },
    })
    const product = (data as unknown as RawProduct[])[0]
    if (!product) throw notFound("Product")
    return (product.variants ?? []).map((v) => ({
      variant_id: v.id,
      sku: v.sku,
      title: v.title,
      manage_inventory: v.manage_inventory,
      inventory_item_id: v.inventory_items?.[0]?.inventory?.id ?? null,
      levels: (v.inventory_items ?? [])
        .flatMap((ii) => ii.inventory?.location_levels ?? [])
        .map((l) => ({
          location_id: l.location_id,
          stocked_quantity: l.stocked_quantity,
          reserved_quantity: l.reserved_quantity,
          available_quantity: l.stocked_quantity - l.reserved_quantity,
        })),
    }))
  }

  async adjustStock(variantId: string, body: AdjustInventoryBody, actor: AuthContext) {
    const result = await this.setStock(variantId, body, body.location_id)
    // Lightweight audit trail via the event bus (subscribers may persist/notify).
    await this.container.resolve(Modules.EVENT_BUS).emit({
      name: "gastronova.inventory.adjusted",
      data: { variant_id: variantId, ...body, actor_id: actor.actorId, result },
    })
    return result
  }

  /** Delta (`adjustment`) or absolute (`set_to`) stock change on a variant's inventory item. */
  private async setStock(variantId: string, body: Pick<AdjustInventoryBody, "adjustment" | "set_to">, locationId?: string) {
    const { data } = await this.query.graph({
      entity: "product_variant",
      fields: ["id", "manage_inventory", "inventory_items.inventory_item_id"],
      filters: { id: variantId },
    })
    const variant = (data as unknown as { id: string; manage_inventory: boolean; inventory_items?: { inventory_item_id: string }[] }[])[0]
    if (!variant) throw notFound("Variant")
    const itemId = variant.inventory_items?.[0]?.inventory_item_id
    if (!variant.manage_inventory || !itemId) throw badRequest("This variant does not manage inventory")

    const levels = await this.inventory.listInventoryLevels({ inventory_item_id: itemId })
    const level = locationId ? levels.find((l) => l.location_id === locationId) : levels[0]

    if (!level) {
      const loc = locationId ?? (await this.defaults()).stockLocationId
      if (!loc) throw badRequest("No stock location configured")
      const qty = body.set_to ?? Math.max(0, body.adjustment ?? 0)
      if ((body.adjustment ?? 0) < 0) throw badRequest("Cannot reduce stock that was never stocked at this location")
      const created = await this.inventory.createInventoryLevels([
        { inventory_item_id: itemId, location_id: loc, stocked_quantity: qty },
      ])
      return { variant_id: variantId, location_id: loc, stocked_quantity: created[0].stocked_quantity, reserved_quantity: 0, available_quantity: qty }
    }

    const stocked = Number(level.stocked_quantity)
    const reserved = Number(level.reserved_quantity)
    const delta = body.set_to !== undefined ? body.set_to - stocked : (body.adjustment ?? 0)
    if (stocked + delta < reserved) {
      throw conflict(`Stock cannot drop below reserved quantity (${reserved})`)
    }
    if (delta !== 0) await this.inventory.adjustInventory(itemId, level.location_id, delta)
    return {
      variant_id: variantId,
      location_id: level.location_id,
      stocked_quantity: stocked + delta,
      reserved_quantity: reserved,
      available_quantity: stocked + delta - reserved,
    }
  }

  /** Staff UI wrapper around the variant inventory workflow, keyed by SKU. */
  async adjustStockBySku(input: AdjustInventoryBySkuBody, actor: AuthContext) {
    const variants = await this.products.listProductVariants(
      { sku: input.sku },
      { select: ["id", "product_id", "sku"], take: 2 }
    )
    if (!variants.length) throw notFound(`Variant with SKU ${input.sku}`)
    if (variants.length > 1) throw conflict("SKU is not unique", { sku: input.sku })

    const result = await this.adjustStock(
      variants[0].id,
      {
        ...(input.mode === "delta" ? { adjustment: input.value } : { set_to: input.value }),
        reason: input.reason,
      },
      actor
    )
    return {
      ...result,
      sku: input.sku,
      product_id: (variants[0] as { product_id?: string }).product_id ?? null,
    }
  }

  // ───────────────────────── mould compatibility ─────────────────────────

  async replaceCompatibility(mouldId: string, machineIds: string[]) {
    const unique = [...new Set(machineIds)]
    const existing = await this.gn.listMouldCompatibilities({ mould_product_id: mouldId }, { take: 5000 })
    const toRemove = existing.filter((e) => !unique.includes(e.machine_product_id))
    const toAdd = unique.filter((m) => !existing.some((e) => e.machine_product_id === m))
    if (toRemove.length) await this.gn.deleteMouldCompatibilities(toRemove.map((r) => r.id))
    if (toAdd.length) {
      await this.gn.createMouldCompatibilities(toAdd.map((m) => ({ mould_product_id: mouldId, machine_product_id: m })))
    }
  }

  async setMouldCompatibility(mouldId: string, machineIds: string[]) {
    const tree = await this.categoryTree()
    const [view] = await this.hydrate([mouldId], env.DEFAULT_CURRENCY_CODE, tree)
    if (!view || view.kind !== "mould") throw notFound("Mould")
    await this.assertMachines(machineIds)
    await this.replaceCompatibility(mouldId, machineIds)
    return this.get(mouldId, SYSTEM_STAFF, env.DEFAULT_CURRENCY_CODE, "mould")
  }

  private async assertMoulds(mouldIds: string[]) {
    if (!mouldIds.length) return
    const tree = await this.categoryTree()
    const mouldIdsSet = new Set(this.mouldCategoryIds(tree))
    const found = await this.products.listProducts(
      { id: mouldIds },
      { relations: ["categories"], take: mouldIds.length }
    )
    const missing = mouldIds.filter((id) => !found.some((product) => product.id === id))
    if (missing.length) throw badRequest("Unknown mould product id(s)", { ids: missing })
    const notMoulds = found
      .filter((product) => !(product.categories ?? []).some((category) => mouldIdsSet.has(category.id)))
      .map((product) => product.id)
    if (notMoulds.length) throw badRequest("Compatibility targets must be moulds, not machines", { ids: notMoulds })
  }

  /** Mould-to-machine links are stored on the mould; edit them from the machine side too. */
  private async replaceMachineCompatibility(machineId: string, mouldIds: string[]) {
    const unique = [...new Set(mouldIds)]
    const links = await this.gn.listMouldCompatibilities({ machine_product_id: machineId }, { take: 5000 })
    const current = links.map((link) => link.mould_product_id)
    const toRemove = links.filter((link) => !unique.includes(link.mould_product_id))
    const toAdd = unique.filter((id) => !current.includes(id))
    if (toRemove.length) await this.gn.deleteMouldCompatibilities(toRemove.map((link) => link.id))
    if (toAdd.length) {
      await this.gn.createMouldCompatibilities(
        toAdd.map((id) => ({ mould_product_id: id, machine_product_id: machineId }))
      )
    }
  }

  async setProductCompatibility(productId: string, relatedIds: string[]) {
    const tree = await this.categoryTree()
    const [view] = await this.hydrate([productId], env.DEFAULT_CURRENCY_CODE, tree)
    if (!view) throw notFound("Product")
    if (view.kind === "mould") {
      await this.assertMachines(relatedIds)
      await this.replaceCompatibility(productId, relatedIds)
    } else {
      await this.assertMoulds(relatedIds)
      await this.replaceMachineCompatibility(productId, relatedIds)
    }
    return this.get(productId, SYSTEM_STAFF)
  }

  async mouldsCategoryId(): Promise<string> {
    const tree = await this.categoryTree()
    const root = tree.find((c) => c.handle === MOULDS_CATEGORY_HANDLE)
    if (!root) throw badRequest(`Category with handle "${MOULDS_CATEGORY_HANDLE}" does not exist; run the seed or create it`)
    return root.id
  }
}
