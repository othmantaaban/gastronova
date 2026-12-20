import type { Response } from "express"
import { OrderService } from "../services/order.service"
import type { AppRequest } from "../types"
import {
  pageMeta,
  requireAuth,
  sendData,
  sendList,
  sendNoContent,
  validatedBody,
  validatedParams,
  validatedQuery,
} from "../utils/http"
import type {
  CancelOrderBody,
  CreateOrderBody,
  ListOrdersQuery,
  TransitionStatusBody,
  UpdateOrderBody,
  UpdatePaymentBody,
} from "../validators/orders.validators"

const svc = (req: AppRequest) => new OrderService(req.scope)
const idOf = (req: AppRequest) => validatedParams<{ id: string }>(req).id

export const ordersController = {
  async create(req: AppRequest, res: Response) {
    sendData(res, await svc(req).create(requireAuth(req), validatedBody<CreateOrderBody>(req)), 201)
  },

  /** Role aware: clients get their own orders, staff/admin get everything (filterable). */
  async list(req: AppRequest, res: Response) {
    const q = validatedQuery<ListOrdersQuery>(req)
    const { items, total } = await svc(req).list(q, requireAuth(req))
    sendList(res, items, pageMeta(q.page, q.limit, total))
  },

  async get(req: AppRequest, res: Response) {
    sendData(res, await svc(req).get(idOf(req), requireAuth(req)))
  },

  async history(req: AppRequest, res: Response) {
    sendData(res, await svc(req).history(idOf(req), requireAuth(req)))
  },

  async transition(req: AppRequest, res: Response) {
    sendData(res, await svc(req).transition(idOf(req), requireAuth(req), validatedBody<TransitionStatusBody>(req)))
  },

  async cancel(req: AppRequest, res: Response) {
    sendData(res, await svc(req).cancelOwn(idOf(req), requireAuth(req), validatedBody<CancelOrderBody>(req).reason))
  },

  async update(req: AppRequest, res: Response) {
    sendData(res, await svc(req).update(idOf(req), requireAuth(req), validatedBody<UpdateOrderBody>(req)))
  },

  async setPayment(req: AppRequest, res: Response) {
    sendData(res, await svc(req).setPayment(idOf(req), requireAuth(req), validatedBody<UpdatePaymentBody>(req)))
  },

  async remove(req: AppRequest, res: Response) {
    await svc(req).remove(idOf(req), requireAuth(req))
    sendNoContent(res)
  },
}
