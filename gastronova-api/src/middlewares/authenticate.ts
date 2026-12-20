import { Modules } from "@medusajs/framework/utils"
import type { RequestHandler } from "express"
import { GASTRONOVA_MODULE } from "../medusa/modules/gastronova"
import type GastronovaModuleService from "../medusa/modules/gastronova/service"
import { TokenService } from "../services/token.service"
import type { AppRequest } from "../types"
import { isAccountActive } from "../utils/account-status"
import { forbidden, unauthorized } from "../utils/errors"

/** Requires `Authorization: Bearer <access token>`; populates `req.auth`. */
export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.headers.authorization
    if (!header || !header.toLowerCase().startsWith("bearer ")) throw unauthorized()
    const token = header.slice(7).trim()
    const auth = TokenService.verifyAccess(token)
    const scope = (req as unknown as AppRequest).scope
    if (scope) {
      if (auth.role === "client") {
        const gn = scope.resolve<GastronovaModuleService>(GASTRONOVA_MODULE)
        const [profile] = await gn.listClientProfiles({ customer_id: auth.actorId }, { select: ["status"], take: 1 })
        if (profile && profile.status !== "active") throw forbidden("This account has been deactivated")
      } else if (auth.actorType === "user") {
        const users = scope.resolve(Modules.USER)
        const user = await users.retrieveUser(auth.actorId).catch(() => null)
        if (!user || !isAccountActive(user.metadata)) throw forbidden("This account has been deactivated")
      }
    }
    ;(req as unknown as AppRequest).auth = auth
    next()
  } catch (err) {
    next(err)
  }
}

/** Populates `req.auth` when a valid bearer token is present; anonymous requests pass through. */
export const optionalAuthenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization
  if (!header) return next()
  authenticate(req, _res, next)
}
