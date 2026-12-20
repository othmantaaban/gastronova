import { z } from "zod"
import { ORDER_STATUSES } from "../medusa/modules/gastronova/order-status"
import { addressInput, currencyCode, isoDate, pagination, sortOrder } from "./common.validators"

const orderStatus = z.enum(ORDER_STATUSES)
const paymentStatus = z.enum(["unpaid", "paid"])

const statusList = z
  .string()
  .transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean))
  .pipe(z.array(orderStatus).min(1))

export const listOrdersQuery = z.object({
  ...pagination,
  status: statusList.optional().describe("Comma separated statuses"),
  payment_status: paymentStatus.optional(),
  date_from: isoDate.optional(),
  date_to: isoDate.optional(),
  customer_id: z.string().optional().describe("Staff only; clients are always scoped to themselves"),
  q: z.string().trim().max(100).optional().describe("Email or order number"),
  min_total: z.coerce.number().nonnegative().optional(),
  sort: z.enum(["placed_at", "total"]).default("placed_at"),
  order: sortOrder,
})
export type ListOrdersQuery = z.infer<typeof listOrdersQuery>

const lineItem = z.object({
  variant_id: z.string().min(1),
  quantity: z.number().int().min(1).max(1000),
})

export const createOrderBody = z
  .object({
    items: z.array(lineItem).min(1).max(50),
    shipping_address: addressInput.optional(),
    shipping_address_id: z.string().optional().describe("Id of a saved account address"),
    billing_address: addressInput.optional(),
    billing_address_id: z.string().optional(),
    currency: currencyCode.optional(),
    customer_note: z.string().trim().max(1000).optional(),
    customer_id: z.string().optional().describe("Staff only: place the order on behalf of this client"),
  })
  .refine((b) => !!b.shipping_address !== !!b.shipping_address_id, {
    message: "Provide exactly one of `shipping_address` or `shipping_address_id`",
    path: ["shipping_address"],
  })
  .refine((b) => !(b.billing_address && b.billing_address_id), {
    message: "Provide at most one of `billing_address` or `billing_address_id`",
    path: ["billing_address"],
  })
export type CreateOrderBody = z.infer<typeof createOrderBody>

export const transitionStatusBody = z.object({
  status: orderStatus,
  note: z.string().trim().max(1000).optional(),
  tracking_number: z.string().trim().min(3).max(100).optional(),
  carrier: z.string().trim().max(100).optional(),
})
export type TransitionStatusBody = z.infer<typeof transitionStatusBody>

export const cancelOrderBody = z.object({ reason: z.string().trim().max(1000).optional() })
export type CancelOrderBody = z.infer<typeof cancelOrderBody>

export const updateOrderBody = z
  .object({
    customer_note: z.string().trim().max(1000).nullable().optional(),
    shipping_address: addressInput.optional(),
    billing_address: addressInput.optional(),
    tracking_number: z.string().trim().min(3).max(100).nullable().optional(),
    carrier: z.string().trim().max(100).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Provide at least one field to update" })
export type UpdateOrderBody = z.infer<typeof updateOrderBody>

export const updatePaymentBody = z.object({
  payment_status: paymentStatus,
})
export type UpdatePaymentBody = z.infer<typeof updatePaymentBody>

export const orderIdParam = z.object({ id: z.string().min(1).max(100) })
