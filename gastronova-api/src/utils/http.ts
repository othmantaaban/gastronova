import type { NextFunction, RequestHandler, Response } from "express"
import type { AppRequest, AuthContext, PageMeta } from "../types"
import { unauthorized } from "./errors"

type Handler = (req: AppRequest, res: Response) => Promise<unknown> | unknown

/**
 * Express 4 doesn't catch rejected promises. Every controller is wrapped so errors reach
 * the central error handler (src/middlewares/error-handler.ts).
 */
export function handler(fn: Handler): RequestHandler {
  return (req, res, next: NextFunction) => {
    Promise.resolve(fn(req as unknown as AppRequest, res)).catch(next)
  }
}

export function requireAuth(req: AppRequest): AuthContext {
  if (!req.auth) throw unauthorized()
  return req.auth
}

/** Typed accessors for data parsed by the `validate()` middleware. */
export function validatedBody<T>(req: AppRequest): T {
  return req.validated.body as T
}
export function validatedQuery<T>(req: AppRequest): T {
  return req.validated.query as T
}
export function validatedParams<T>(req: AppRequest): T {
  return req.validated.params as T
}

export function sendData<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ data })
}

export function sendList<T>(res: Response, items: T[], meta: PageMeta): void {
  res.status(200).json({ data: items, meta })
}

export function sendNoContent(res: Response): void {
  res.status(204).end()
}

export function pageMeta(page: number, limit: number, total: number): PageMeta {
  return { page, limit, total, total_pages: Math.max(1, Math.ceil(total / limit)) }
}
