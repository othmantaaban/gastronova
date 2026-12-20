import { Modules } from "@medusajs/framework/utils"
import { env } from "../config/env"
import { SUPPORTED_CURRENCIES } from "../config/commerce"
import { GASTRONOVA_MODULE } from "../medusa/modules/gastronova"
import type GastronovaModuleService from "../medusa/modules/gastronova/service"
import { createGastronovaOrderWorkflow, type OrderAddress } from "../medusa/workflows/create-order"
import { transitionOrderStatusWorkflow } from "../medusa/workflows/transition-order-status"
import type { AuthContext, Container } from "../types"
import { STAFF_ROLES } from "../types"
import { boundary } from "../utils/dates"
import { badRequest, forbidden, notFound } from "../utils/errors"
import type {
  CreateOrderBody,
  ListOrdersQuery,
  TransitionStatusBody,
  UpdateOrderBody,
  UpdatePaymentBody,
} from "../validators/orders.validators"

type RecordRow = Awaited<ReturnType<GastronovaModuleService["retrieveOrderRecord"]>>

interface LineSnapshot {
  variant_id: string
  product_id: string
  product_title: string
  variant_title: string
  sku: string | null
  thumbnail: string | null
  quantity: number
  unit_price: number
  total: number
}

export class OrderService {
  private readonly gn: GastronovaModuleService

  constructor(private readonly container: Container) {
    this.gn = container.resolve(GASTRONOVA_MODULE)
  }

  private get customers() {
    return this.container.resolve(Modules.CUSTOMER)
  }

  // ───────────────────────── create ─────────────────────────

  async create(auth: AuthContext, body: CreateOrderBody) {
    const isStaff = STAFF_ROLES.includes(auth.role)
    const customerId = isStaff ? body.customer_id : auth.actorId
    if (!customerId) throw badRequest("`customer_id` is required when staff place an order on behalf of a client")
    if (!isStaff && body.customer_id && body.customer_id !== auth.actorId) throw forbidden()

    const customer = await this.customers.retrieveCustomer(customerId).catch(() => null)
    if (!customer) throw notFound("Client")
    const [profile] = await this.gn.listClientProfiles({ customer_id: customerId })
    if (profile?.status === "archived") throw badRequest("This client account is deactivated and cannot place orders")

    const currency = (body.currency ?? profile?.preferred_currency ?? env.DEFAULT_CURRENCY_CODE).toLowerCase()
    if (!SUPPORTED_CURRENCIES.includes(currency)) {
      throw badRequest(`Unsupported currency "${currency}". Supported: ${SUPPORTED_CURRENCIES.join(", ")}`)
    }


    // @ts-ignore
    const shipping = await this.resolveAddress(customerId, body.shipping_address, body.shipping_address_id)
    const billing = body.billing_address || body.billing_address_id
      // @ts-ignore
      ? await this.resolveAddress(customerId, body.billing_address, body.billing_address_id)
      : shipping

    const { result } = await createGastronovaOrderWorkflow(this.container).run({
      input: {
        customer_id: customerId,
        email: customer.email,
        currency_code: currency,
        // @ts-ignore
        items: body.items,
        shipping_address: shipping,
        billing_address: billing,
        customer_note: body.customer_note,
        actor_id: auth.actorId,
        actor_role: auth.role,
      },
    })
    return this.get(result.order_id, auth)
  }

  private async resolveAddress(customerId: string, inline?: OrderAddress, savedId?: string): Promise<OrderAddress> {
    if (inline) return inline
    const [a] = await this.customers.listCustomerAddresses({ id: savedId, customer_id: customerId })
    if (!a) throw badRequest("Saved address not found for this client")
    return {
      first_name: a.first_name ?? "",
      last_name: a.last_name ?? "",
      company: a.company ?? undefined,
      phone: a.phone ?? undefined,
      address_1: a.address_1 ?? "",
      address_2: a.address_2 ?? undefined,
      city: a.city ?? "",
      province: a.province ?? undefined,
      postal_code: a.postal_code ?? "",
      country_code: a.country_code ?? "",
    }
  }

  // ───────────────────────── read ─────────────────────────

  async list(q: ListOrdersQuery & { customer_id?: string }, auth?: AuthContext) {
    const filters: Record<string, unknown> = {}
    // Clients are *always* scoped to their own orders, whatever they pass in the query string.
    if (auth && !STAFF_ROLES.includes(auth.role)) filters.customer_id = auth.actorId
    else if (q.customer_id) filters.customer_id = q.customer_id

    if (q.status?.length) filters.status = q.status
    if (q.payment_status) filters.payment_status = q.payment_status
    if (q.date_from || q.date_to) {
      filters.placed_at = {
        ...(q.date_from ? { $gte: boundary(q.date_from, "start") } : {}),
        ...(q.date_to ? { $lte: boundary(q.date_to, "end") } : {}),
      }
    }
    if (q.min_total !== undefined) filters.total = { $gte: q.min_total }
    if (q.q) {
      const like = `%${q.q.replace(/^#/, "")}%`
      const asNumber = Number(q.q.replace(/^#/, ""))
      filters.$or = [
        { email: { $ilike: like } },
        { order_id: { $ilike: like } },
        ...(Number.isInteger(asNumber) ? [{ display_id: asNumber }] : []),
      ]
    }

    const [rows, total] = await this.gn.listAndCountOrderRecords(filters, {
      order: { [q.sort]: q.order.toUpperCase() },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    })
    return { items: rows.map((r: RecordRow) => this.summary(r)), total }
  }

  async get(orderId: string, auth: AuthContext) {
    const record = await this.findAccessible(orderId, auth)
    const history = await this.history(orderId, auth, record)
    return { ...this.detail(record), history }
  }

  async history(orderId: string, auth: AuthContext, known?: RecordRow) {
    if (!known) await this.findAccessible(orderId, auth)
    const events = await this.gn.listOrderStatusEvents({ order_id: orderId }, { order: { created_at: "ASC" } })
    const isStaff = STAFF_ROLES.includes(auth.role)
    return events.map((e) => ({
      id: e.id,
      from_status: e.from_status,
      to_status: e.to_status,
      note: e.note,
      at: e.created_at,
      ...(isStaff ? { actor_id: e.actor_id, actor_role: e.actor_role } : {}),
    }))
  }

  /** Looks up by Medusa order id; clients only ever see their own (404 rather than 403 to avoid leaking ids). */
  private async findAccessible(orderId: string, auth: AuthContext): Promise<RecordRow> {
    const [record] = await this.gn.listOrderRecords({ order_id: orderId })
    if (!record) throw notFound("Order")
    if (!STAFF_ROLES.includes(auth.role) && record.customer_id !== auth.actorId) throw notFound("Order")
    return record
  }

  // ───────────────────────── transitions ─────────────────────────

  async transition(orderId: string, auth: AuthContext, body: TransitionStatusBody) {
    await this.findAccessible(orderId, auth)
    await transitionOrderStatusWorkflow(this.container).run({
      input: {
        order_id: orderId,
        to_status: body.status,
        note: body.note,
        tracking_number: body.tracking_number,
        carrier: body.carrier,
        actor_id: auth.actorId,
        actor_role: auth.role,
      },
    })
    return this.get(orderId, auth)
  }

  /** Clients may cancel their own order while it is still `pending`. */
  async cancelOwn(orderId: string, auth: AuthContext, reason?: string) {
    const record = await this.findAccessible(orderId, auth)
    if (record.status !== "pending") {
      throw badRequest(`Only pending orders can be cancelled by the client (this order is "${record.status}"). Contact support.`)
    }
    return this.transition(orderId, auth, { status: "cancelled", note: reason ?? "Cancelled by client" })
  }

  // ───────────────────────── staff edits ─────────────────────────

  /** Limited post-placement edits. Line items and totals are deliberately immutable. */
  async update(orderId: string, auth: AuthContext, body: UpdateOrderBody) {
    const record = await this.findAccessible(orderId, auth)
    if (record.status === "cancelled" || record.status === "refunded") {
      throw badRequest(`A ${record.status} order cannot be edited`)
    }

    const patch: Record<string, unknown> = {}
    if (body.customer_note !== undefined) patch.customer_note = body.customer_note
    if (body.tracking_number !== undefined) patch.tracking_number = body.tracking_number
    if (body.carrier !== undefined) patch.carrier = body.carrier

    for (const field of ["shipping_address", "billing_address"] as const) {
      const value = body[field]
      if (value === undefined) continue
      if (record.status === "shipped" || record.status === "delivered") {
        throw badRequest(`The ${field.replace("_", " ")} cannot be edited after dispatch`)
      }
      patch[field] = JSON.parse(JSON.stringify(value)) as Record<string, unknown>
    }

    if (!Object.keys(patch).length) throw badRequest("Provide at least one field to update")
    await this.gn.updateOrderRecords({ id: record.id, ...patch })
    await this.logEdit(record, auth, `Order details updated: ${Object.keys(patch).join(", ")}`)
    return this.get(orderId, auth)
  }

  async setPayment(orderId: string, auth: AuthContext, body: UpdatePaymentBody) {
    const record = await this.findAccessible(orderId, auth)
    await this.gn.updateOrderRecords({
      id: record.id,
      payment_status: body.payment_status,
      paid_at: body.payment_status === "paid" ? new Date() : null,
    })
    await this.logEdit(record, auth, `Payment marked ${body.payment_status}`)
    return this.get(orderId, auth)
  }

  /** Soft delete; history records are kept for audit but become unreachable through the API. */
  async remove(orderId: string, auth: AuthContext) {
    const record = await this.findAccessible(orderId, auth)
    if (record.status !== "cancelled" && record.status !== "refunded") {
      throw badRequest("Only cancelled or refunded orders can be deleted")
    }
    await this.gn.deleteOrderRecords(record.id)
  }

  private async logEdit(record: RecordRow, auth: AuthContext, note: string) {
    await this.gn.createOrderStatusEvents({
      order_id: record.order_id,
      from_status: record.status,
      to_status: record.status,
      note,
      actor_id: auth.actorId,
      actor_role: auth.role,
    })
  }

  // ───────────────────────── presenters ─────────────────────────

  private summary(r: RecordRow) {
    const items = r.items as unknown as LineSnapshot[]
    return {
      id: r.order_id,
      display_id: r.display_id ?? null,
      status: r.status,
      payment_status: r.payment_status,
      paid_at: r.paid_at ?? null,
      customer: { id: r.customer_id, email: r.email },
      currency_code: r.currency_code,
      total: r.total,
      item_count: items.reduce((n, i) => n + i.quantity, 0),
      tracking_number: r.tracking_number,
      placed_at: r.placed_at,
    }
  }

  private detail(r: RecordRow) {
    const items = r.items as unknown as LineSnapshot[]
    return {
      ...this.summary(r),
      subtotal: r.subtotal,
      shipping_total: r.shipping_total,
      items: items.map(({ variant_id, product_id, product_title, variant_title, sku, thumbnail, quantity, unit_price, total }) => ({
        variant_id, product_id, product_title, variant_title, sku, thumbnail, quantity, unit_price, total,
      })),
      shipping_address: r.shipping_address,
      billing_address: r.billing_address,
      customer_note: r.customer_note,
      tracking: { number: r.tracking_number, carrier: r.carrier },
    }
  }
}
