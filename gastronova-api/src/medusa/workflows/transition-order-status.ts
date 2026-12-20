import { MedusaError, Modules } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { cancelOrderWorkflow, emitEventStep } from "@medusajs/medusa/core-flows"
import { GASTRONOVA_MODULE } from "../modules/gastronova"
import { canTransition, ORDER_TRANSITIONS, type OrderStatus } from "../modules/gastronova/order-status"
import type GastronovaModuleService from "../modules/gastronova/service"
import type { PricedLine } from "./create-order"

export interface TransitionOrderStatusInput {
  order_id: string
  to_status: OrderStatus
  note?: string
  tracking_number?: string
  carrier?: string
  actor_id: string
  actor_role: string
}

interface RecordSnapshot {
  id: string
  from_status: OrderStatus
  tracking_number: string | null
  carrier: string | null
  items: PricedLine[]
  stock_restored: boolean
}

const validateTransitionStep = createStep("gn-validate-transition", async (input: TransitionOrderStatusInput, { container }) => {
  const gn: GastronovaModuleService = container.resolve(GASTRONOVA_MODULE)
  const [record] = await gn.listOrderRecords({ order_id: input.order_id })
  if (!record) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")

  const from = record.status as OrderStatus
  if (!canTransition(from, input.to_status)) {
    const allowed = ORDER_TRANSITIONS[from]
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `Cannot move order from "${from}" to "${input.to_status}". Allowed next statuses: ${allowed.length ? allowed.join(", ") : "none (terminal state)"}`
    )
  }
  if (input.to_status === "shipped" && !(input.tracking_number ?? record.tracking_number)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "A tracking_number is required to mark an order as shipped")
  }
  const snapshot: RecordSnapshot = {
    id: record.id,
    from_status: from,
    tracking_number: record.tracking_number ?? null,
    carrier: record.carrier ?? null,
    items: record.items as unknown as PricedLine[],
    stock_restored: record.stock_restored,
  }
  return new StepResponse(snapshot)
})

const applyTransitionStep = createStep(
  "gn-apply-transition",
  async (input: { data: TransitionOrderStatusInput; record: RecordSnapshot }, { container }) => {
    const gn: GastronovaModuleService = container.resolve(GASTRONOVA_MODULE)
    await gn.updateOrderRecords({
      id: input.record.id,
      status: input.data.to_status,
      ...(input.data.tracking_number ? { tracking_number: input.data.tracking_number } : {}),
      ...(input.data.carrier ? { carrier: input.data.carrier } : {}),
    })
    const event = await gn.createOrderStatusEvents({
      order_id: input.data.order_id,
      from_status: input.record.from_status,
      to_status: input.data.to_status,
      note: input.data.note ?? null,
      actor_id: input.data.actor_id,
      actor_role: input.data.actor_role,
    })
    return new StepResponse({ event_id: event.id }, { before: input.record, eventId: event.id })
  },
  async (comp, { container }) => {
    if (!comp) return
    const gn: GastronovaModuleService = container.resolve(GASTRONOVA_MODULE)
    await gn.deleteOrderStatusEvents(comp.eventId)
    await gn.updateOrderRecords({
      id: comp.before.id,
      status: comp.before.from_status,
      tracking_number: comp.before.tracking_number,
      carrier: comp.before.carrier,
    })
  }
)

/** Returns reserved stock to the shelves exactly where it was taken from. Idempotent per order. */
const restoreStockStep = createStep(
  "gn-restore-stock",
  async (input: { record: RecordSnapshot }, { container }) => {
    if (input.record.stock_restored) return new StepResponse({ restored: false }, { moves: [], recordId: input.record.id, skipped: true })
    const inventory = container.resolve(Modules.INVENTORY)
    const gn: GastronovaModuleService = container.resolve(GASTRONOVA_MODULE)
    const moves = input.record.items.flatMap((l) => l.allocations ?? [])
    for (const m of moves) await inventory.adjustInventory(m.inventory_item_id, m.location_id, m.quantity)
    await gn.updateOrderRecords({ id: input.record.id, stock_restored: true })
    return new StepResponse({ restored: true }, { moves, recordId: input.record.id, skipped: false })
  },
  async (comp, { container }) => {
    if (!comp || comp.skipped) return
    const inventory = container.resolve(Modules.INVENTORY)
    const gn: GastronovaModuleService = container.resolve(GASTRONOVA_MODULE)
    for (const m of comp.moves) await inventory.adjustInventory(m.inventory_item_id, m.location_id, -m.quantity)
    await gn.updateOrderRecords({ id: comp.recordId, stock_restored: false })
  }
)

/**
 * Validates and applies an order lifecycle transition with full history + side effects:
 * cancelling returns stock and cancels the underlying Medusa order.
 */
export const transitionOrderStatusWorkflow = createWorkflow(
  "gn-transition-order-status",
  (input: TransitionOrderStatusInput) => {
    const record = validateTransitionStep(input)
    const applyInput = transform({ input, record }, (d) => ({ data: d.input, record: d.record }))
    applyTransitionStep(applyInput)

    when({ input }, (d) => d.input.to_status === "cancelled").then(() => {
      restoreStockStep({ record })
      cancelOrderWorkflow.runAsStep({
        input: transform({ input }, (d) => ({ order_id: d.input.order_id, canceled_by: d.input.actor_id })),
      })
    })

    emitEventStep({
      eventName: "gastronova.order.status_changed",
      data: transform({ input, record }, (d) => ({
        order_id: d.input.order_id,
        from: d.record.from_status,
        to: d.input.to_status,
        actor_id: d.input.actor_id,
      })),
    })

    return new WorkflowResponse({ order_id: input.order_id, status: input.to_status })
  }
)
