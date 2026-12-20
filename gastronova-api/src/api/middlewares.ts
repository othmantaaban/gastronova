import { defineMiddlewares } from "@medusajs/framework/http"
import type { NextFunction, Request, Response } from "express"
import { apiRouter } from "./router"

// Medusa's request/response types are structural supersets of Express's at runtime; bridge the typings once, here.
const expressBridge = (req: unknown, res: unknown, next: NextFunction) =>
  apiRouter(req as Request, res as Response, next)

/**
 * Medusa ⇄ Express bridge.
 *
 * Medusa v2's HTTP layer is an Express app. Registering `apiRouter` as a (method-less) global
 * middleware on the `/api` matcher mounts our own Express router there, giving us a classic
 * routes → controllers → services structure, independent from Medusa's file-based routing.
 * Anything not handled by the router falls through to a JSON 404 defined in the router itself.
 */
export default defineMiddlewares({
  routes: [
    {
      matcher: "/api",
      middlewares: [expressBridge],
    },
  ],
})
