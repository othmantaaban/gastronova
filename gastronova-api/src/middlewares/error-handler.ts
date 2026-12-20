import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import type { ErrorRequestHandler, RequestHandler } from "express"
import { ZodError } from "zod"
import { env } from "../config/env"
import { fromMedusaError, HttpError } from "../utils/errors"

interface ErrorLike {
  type?: string
  message?: string
  code?: string
  __isMedusaError?: boolean
}

/** Errors crossing a workflow boundary can lose their prototype; recognise them structurally too. */
const isMedusaErrorLike = (e: unknown): e is MedusaError =>
  e instanceof MedusaError ||
  (!!e && typeof e === "object" && (e as ErrorLike).__isMedusaError === true && typeof (e as ErrorLike).type === "string")

function logError(req: Parameters<ErrorRequestHandler>[1], err: unknown) {
  const detail = err instanceof Error ? err.stack ?? err.message : JSON.stringify(err)
  try {
    const logger = (req as unknown as { scope?: { resolve: (k: string) => { error: (m: string) => void } } }).scope?.resolve(
      ContainerRegistrationKeys.LOGGER
    )
    if (logger) return logger.error(`[api] ${req.method} ${req.originalUrl}: ${detail}`)
  } catch {
    /* fall through */
  }
  console.error(`[api] ${req.method} ${req.originalUrl}: ${detail}`)
}

export const apiNotFound: RequestHandler = (req, res) => {
  res.status(404).json({
    error: { code: "ROUTE_NOT_FOUND", message: `Route ${req.method} ${req.originalUrl} not found` },
  })
}

/** Single place where every error (Zod, HttpError, MedusaError, unknown) becomes JSON. */
export const apiErrorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err)

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
    })
    return
  }

  let http: HttpError | null = null
  if (err instanceof HttpError) http = err
  else if (isMedusaErrorLike(err)) http = fromMedusaError(err)
  else if (
    err &&
    typeof err === "object" &&
    ((err as ErrorLike).code === "23505" || (err as { name?: string }).name === "UniqueConstraintViolationException")
  )
    http = new HttpError(409, "CONFLICT", "Resource already exists")
  else if (err && typeof err === "object" && (err as { type?: string }).type === "entity.parse.failed")
    http = new HttpError(400, "INVALID_JSON", "Malformed JSON body")
  else if (err && typeof err === "object" && (err as { type?: string }).type === "entity.too.large")
    http = new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body too large")

  if (http) {
    if (http.status >= 500) logError(req, err)
    res.status(http.status).json({
      error: { code: http.code, message: http.message, ...(http.details ? { details: http.details } : {}) },
    })
    return
  }

  logError(req, err)
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: env.isProd ? "Internal server error" : err instanceof Error ? err.message : "Internal server error",
    },
  })
}
