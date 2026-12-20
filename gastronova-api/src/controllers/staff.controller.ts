import type { Response } from "express"
import { StaffService } from "../services/staff.service"
import type { AppRequest } from "../types"
import {
  pageMeta,
  requireAuth,
  sendData,
  sendList,
  validatedBody,
  validatedParams,
  validatedQuery,
} from "../utils/http"
import type { CreateStaffBody } from "../validators/auth.validators"
import type { ListStaffQuery, UpdateStaffBody } from "../validators/staff.validators"
import type { AccountStatus } from "../utils/account-status"

const svc = (req: AppRequest) => new StaffService(req.scope)
const idOf = (req: AppRequest) => validatedParams<{ id: string }>(req).id

export const staffController = {
  async list(req: AppRequest, res: Response) {
    const q = validatedQuery<ListStaffQuery>(req)
    const { items, total } = await svc(req).list(q)
    sendList(res, items, pageMeta(q.page, q.limit, total))
  },

  async get(req: AppRequest, res: Response) {
    sendData(res, await svc(req).get(idOf(req)))
  },

  async create(req: AppRequest, res: Response) {
    sendData(res, await svc(req).create(validatedBody<CreateStaffBody>(req)), 201)
  },

  async update(req: AppRequest, res: Response) {
    sendData(res, await svc(req).update(idOf(req), validatedBody<UpdateStaffBody>(req), requireAuth(req)))
  },

  async deactivate(req: AppRequest, res: Response) {
    sendData(res, await svc(req).setStatus(idOf(req), "inactive" as AccountStatus, requireAuth(req)))
  },

  async reactivate(req: AppRequest, res: Response) {
    sendData(res, await svc(req).setStatus(idOf(req), "active" as AccountStatus, requireAuth(req)))
  },
}
