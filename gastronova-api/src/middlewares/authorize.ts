import type { RequestHandler } from "express"
import type { AppRequest, Role } from "../types"
import { forbidden, unauthorized } from "../utils/errors"

/** RBAC guard. Must run after `authenticate`. */
export const authorize =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    const auth = (req as unknown as AppRequest).auth
    if (!auth) return next(unauthorized())
    if (!roles.includes(auth.role)) return next(forbidden())
    next()
  }

export const adminOnly = authorize("admin")
export const staffOrAdmin = authorize("admin", "staff")
export const clientOnly = authorize("client")
