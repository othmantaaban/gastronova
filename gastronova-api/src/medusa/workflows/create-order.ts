import { ContainerRegistrationKeys, MedusaError, Modules, QueryContext } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { adjustInventoryLevelsStep, createOrderWorkflow, emitEventStep } from "@medusajs/medusa/core-flows"
import { calculateShipping } from "../../config/commerce"
import { round2 } from "../../utils/money"
import { GASTRONOVA_MODULE } from "../modules/gastronova"
import type GastronovaModuleService from "../modules/gastronova/service"

export interface OrderAddress {
  first_name: string
  last_name: string
  company?: string
  phone?: string
  address_1: string
  address_2?: string
  city: string
  province?: string
  postal_code: string
  country_code: string
}

export interface CreateGastronovaOrderInput {
  customer_id: string
  email: string
  currency_code: string
  items: { variant_id: string; quantity: number }[]
  shipping_address: OrderAddress
  billing_address: OrderAddress
  customer_note?: string
  actor_id: string
  actor_role: string
}

export interface StockAllocation {
  inventory_item_id: string
  location_id: string
  quantity: number
}

export interface PricedLine {
  variant_id: string
  product_id: string
  product_title: string
  variant_title: string
  sku: string | null
  thumbnail: string | null
  quantity: number
  unit_price: number
  total: number
  allocations: StockAllocation[]
}

interface VariantRow {
  id: string
  title: string
  sku: string | null
  manage_inventory: boolean
  allow_backorder: boolean
  product: { id: string; title: string; status: string; thumbnail: string | null }
  calculated_price?: { calculated_amount: number | null } | null
  inventory_items?: {
    required_quantity: number
    inventory_item_id: string
    inventory?: { location_levels?: { location_id: string; stocked_quantity: number; reserved_quantity: number }[] }
  }[]
}

/** Validates the cart, prices every line from the pricing module and plans stock allocation. */
const priceAndAllocateStep = createStep(
  "gn-price-and-allocate",
  async (input: CreateGastronovaOrderInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    // Merge duplicate variant lines.
    const wanted = new Map<string, number>()
    for (const i of input.items) wanted.set(i.variant_id, (wanted.get(i.variant_id) ?? 0) + i.quantity)

    const { data } = await query.graph({
      entity: "product_variant",
      fields: [
        "id", "title", "sku", "manage_inventory", "allow_backorder",
        "product.id", "product.title", "product.status", "product.thumbnail",
        "calculated_price.calculated_amount",
        "inventory_items.required_quantity", "inventory_items.inventory_item_id",
        "inventory_items.inventory.location_levels.location_id",
        "inventory_items.inventory.location_levels.stocked_quantity",
        "inventory_items.inventory.location_levels.reserved_quantity",
      ],
      filters: { id: [...wanted.keys()] },
      context: { calculated_price: QueryContext({ currency_code: input.currency_code }) },
    })
    const variants = new Map((data as unknown as VariantRow[]).map((v) => [v.id, v]))

    const problems: string[] = []
    const lines: PricedLine[] = []
    for (const [variantId, quantity] of wanted) {
      const v = variants.get(variantId)
      if (!v) {
        problems.push(`Variant ${variantId} does not exist`)
        continue
      }
      const label = `${v.product.title} (${v.sku ?? v.id})`
      if (v.product.status !== "published") {
        problems.push(`${label} is not available for purchase`)
        continue
      }
      const unit = v.calculated_price?.calculated_amount
      if (unit === null || unit === undefined) {
        problems.push(`${label} has no price in ${input.currency_code.toUpperCase()}`)
        continue
      }

      const allocations: StockAllocation[] = []
      if (v.manage_inventory) {
        for (const link of v.inventory_items ?? []) {
          let remaining = quantity * (link.required_quantity ?? 1)
          for (const lvl of link.inventory?.location_levels ?? []) {
            if (remaining <= 0) break
            const free = Number(lvl.stocked_quantity) - Number(lvl.reserved_quantity)
            const take = Math.min(free, remaining)
            if (take > 0) {
              allocations.push({ inventory_item_id: link.inventory_item_id, location_id: lvl.location_id, quantity: take })
              remaining -= take
            }
          }
          if (remaining > 0 && !v.allow_backorder) {
            problems.push(`Insufficient stock for ${label}: requested ${quantity}`)
          }
        }
      }
      lines.push({
        variant_id: v.id,
        product_id: v.product.id,
        product_title: v.product.title,
        variant_title: v.title,
        sku: v.sku,
        thumbnail: v.product.thumbnail,
        quantity,
        unit_price: Number(unit),
        total: round2(Number(unit) * quantity),
        allocations,
      })
    }
    if (problems.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, problems.join("; "))

    const regions = await container.resolve(Modules.REGION).listRegions({ currency_code: input.currency_code }, { take: 1 })
    if (!regions.length) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `No region is configured for currency ${input.currency_code}`)
    }
    const channels = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({}, { take: 1 })

    const subtotal = round2(lines.reduce((n, l) => n + l.total, 0))
    const shipping_total = calculateShipping(input.currency_code, subtotal)
    return new StepResponse({
      lines,
      subtotal,
      shipping_total,
      total: round2(subtotal + shipping_total),
      region_id: regions[0].id,
      sales_channel_id: channels[0]?.id as string | undefined,
    })
  }
)

const createOrderRecordStep = createStep(
  "gn-create-order-record",
  async (
    input: {
      order: { id: string; display_id?: number | null }
      source: CreateGastronovaOrderInput
      priced: { lines: PricedLine[]; subtotal: number; shipping_total: number; total: number }
    },
    { container }
  ) => {
    const gn: GastronovaModuleService = container.resolve(GASTRONOVA_MODULE)
    const plainLines = JSON.parse(JSON.stringify(input.priced.lines))
    const plainShipping = input.source.shipping_address
      ? JSON.parse(JSON.stringify(input.source.shipping_address))
      : null
    const plainBilling = input.source.billing_address
      ? JSON.parse(JSON.stringify(input.source.billing_address))
      : null

    const record = await gn.createOrderRecords({
      order_id: input.order.id,
      display_id: input.order.display_id ?? null,
      customer_id: input.source.customer_id,
      email: input.source.email,
      status: "pending",
      currency_code: input.source.currency_code,
      subtotal: input.priced.subtotal,
      shipping_total: input.priced.shipping_total,
      total: input.priced.total,
      items: plainLines as unknown as Record<string, unknown>,
      shipping_address: plainShipping as Record<string, unknown> | null,
      billing_address: plainBilling as Record<string, unknown> | null,
      customer_note: input.source.customer_note ?? null,
      placed_at: new Date(),
    })
    const event = await gn.createOrderStatusEvents({
      order_id: input.order.id,
      from_status: null,
      to_status: "pending",
      note: "Order placed",
      actor_id: input.source.actor_id,
      actor_role: input.source.actor_role,
    })
    return new StepResponse(record, { recordId: record.id, eventId: event.id })
  },
  async (ids, { container }) => {
    if (!ids) return
    const gn: GastronovaModuleService = container.resolve(GASTRONOVA_MODULE)
    await gn.deleteOrderStatusEvents(ids.eventId)
    await gn.deleteOrderRecords(ids.recordId)
  }
)

/**
 * Checkout: validate + price → create the Medusa order → deduct stock → persist the GastroNova
 * order record & first history entry → emit `gastronova.order.placed`. Any failure rolls back
 * the preceding steps (order creation and stock movements are compensated).
 */
export const createGastronovaOrderWorkflow = createWorkflow(
  "gn-create-order",
  (input: CreateGastronovaOrderInput) => {
    const priced = priceAndAllocateStep(input)

    const medusaOrderInput = transform({ input, priced }, ({ input, priced }) => ({
      region_id: priced.region_id,
      sales_channel_id: priced.sales_channel_id,
      customer_id: input.customer_id,
      email: input.email,
      currency_code: input.currency_code,
      status: "pending",
      shipping_address: input.shipping_address,
      billing_address: input.billing_address,
      items: priced.lines.map((l) => ({
        variant_id: l.variant_id,
        quantity: l.quantity,
        title: l.variant_title === l.product_title ? l.product_title : `${l.product_title} — ${l.variant_title}`,
        unit_price: l.unit_price,
        is_tax_inclusive: true,
      })),
      shipping_methods: [{ name: "Standard freight", amount: priced.shipping_total, is_tax_inclusive: true }],
      metadata: { source: "gastronova-api", customer_note: input.customer_note ?? null },
    }))
    const order = createOrderWorkflow.runAsStep({ input: medusaOrderInput })

    const adjustments = transform({ priced }, ({ priced }) =>
      priced.lines.flatMap((l) =>
        l.allocations.map((a) => ({
          inventory_item_id: a.inventory_item_id,
          location_id: a.location_id,
          adjustment: -a.quantity,
        }))
      )
    )
    adjustInventoryLevelsStep(adjustments)

    const recordInput = transform({ order, input, priced }, ({ order, input, priced }) => ({
      order: { id: order.id, display_id: (order as { display_id?: number | null }).display_id ?? null },
      source: input,
      priced,
    }))
    const record = createOrderRecordStep(recordInput)

    emitEventStep({
      eventName: "gastronova.order.placed",
      data: transform({ order, input }, ({ order, input }) => ({
        order_id: order.id,
        customer_id: input.customer_id,
        email: input.email,
      })),
    })

    return new WorkflowResponse({ order_id: transform({ order }, (d) => d.order.id), record })
  }
)
