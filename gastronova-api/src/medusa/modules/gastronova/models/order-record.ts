import { model } from "@medusajs/framework/utils"

/**
 * GastroNova's view of an order: lifecycle status, tracking info and an immutable
 * snapshot of the line items. `order_id` references Medusa's `order`.
 * Denormalised on purpose: powers filtering, client spend and dashboard SQL.
 */

const OrderRecord = model
  .define("order_record", {
    id: model.id({ prefix: "ordrec" }).primaryKey(),
    order_id: model.text(),
    display_id: model.number().nullable(),
    customer_id: model.text(),
    email: model.text(),
    status: model
      .enum(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "refunded"])
      .default("pending"),
    payment_status: model.enum(["unpaid", "paid"]).default("unpaid"),
    paid_at: model.dateTime().nullable(),
    currency_code: model.text(),
    subtotal: model.float(),
    shipping_total: model.float().default(0),
    total: model.float(),
    items: model.json(),
    shipping_address: model.json().nullable(),
    billing_address: model.json().nullable(),
    customer_note: model.text().nullable(),
    tracking_number: model.text().nullable(),
    carrier: model.text().nullable(),
    stock_restored: model.boolean().default(false),
    placed_at: model.dateTime(),
  })
  .indexes([
    { on: ["order_id"], unique: true, where: "deleted_at IS NULL" },
    { on: ["customer_id"] },
    { on: ["status"] },
    { on: ["payment_status"] },
    { on: ["placed_at"] },
  ])

export default OrderRecord
