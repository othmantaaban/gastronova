import type { Response } from "express"
import { ClientService } from "../services/client.service"
import { OrderService } from "../services/order.service"
import type { AppRequest } from "../types"
import { pageMeta, sendData, sendList, validatedBody, validatedParams, validatedQuery } from "../utils/http"
import type { CreateClientBody, ListClientsQuery, UpdateClientBody } from "../validators/clients.validators"
import type { ListOrdersQuery } from "../validators/orders.validators"

const svc = (req: AppRequest) => new ClientService(req.scope)
const idOf = (req: AppRequest) => validatedParams<{ id: string }>(req).id

export const clientsController = {
  async list(req: AppRequest, res: Response) {
    const q = validatedQuery<ListClientsQuery>(req)
    const { items, total, currency } = await svc(req).list(q)
    res.status(200).json({ data: items, meta: { ...pageMeta(q.page, q.limit, total), spend_currency: currency } })
  },

  async get(req: AppRequest, res: Response) {
    sendData(res, await svc(req).detail(idOf(req)))
  },

  async create(req: AppRequest, res: Response) {
    sendData(res, await svc(req).create(validatedBody<CreateClientBody>(req)), 201)
  },

  async update(req: AppRequest, res: Response) {
    sendData(res, await svc(req).update(idOf(req), validatedBody<UpdateClientBody>(req)))
  },

  async deactivate(req: AppRequest, res: Response) {
    sendData(res, await svc(req).setStatus(idOf(req), "archived"))
  },

  async reactivate(req: AppRequest, res: Response) {
    sendData(res, await svc(req).setStatus(idOf(req), "active"))
  },

  async orders(req: AppRequest, res: Response) {
    const q = validatedQuery<ListOrdersQuery>(req)
    const { items, total } = await new OrderService(req.scope).list({ ...q, customer_id: idOf(req) })
    sendList(res, items, pageMeta(q.page, q.limit, total))
  },
}
