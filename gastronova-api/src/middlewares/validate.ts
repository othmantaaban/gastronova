import type { RequestHandler } from "express"
import type { ZodTypeAny } from "zod"
import type { AppRequest } from "../types"

interface Schemas {
  body?: ZodTypeAny
  query?: ZodTypeAny
  params?: ZodTypeAny
}

/** Zod request validation. Parsed (coerced/defaulted) values land in `req.validated.*`. */
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, _res, next) => {
    try {
      const r = req as unknown as AppRequest
      r.validated ??= {}
      if (schemas.params) r.validated.params = schemas.params.parse(req.params)
      if (schemas.query) r.validated.query = schemas.query.parse(req.query)
      if (schemas.body) r.validated.body = schemas.body.parse(req.body ?? {})
      next()
    } catch (err) {
      next(err)
    }
  }
