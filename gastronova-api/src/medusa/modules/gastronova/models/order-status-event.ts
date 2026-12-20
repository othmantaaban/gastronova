import { model } from "@medusajs/framework/utils"

/** Append-only history of every status transition of an order. */
const OrderStatusEvent = model
  .define("order_status_event", {
    id: model.id({ prefix: "ordevt" }).primaryKey(),
    order_id: model.text(),
    from_status: model.text().nullable(),
    to_status: model.text(),
    note: model.text().nullable(),
    actor_id: model.text().nullable(),
    actor_role: model.text().nullable(),
  })
  .indexes([{ on: ["order_id"] }])

export default OrderStatusEvent
