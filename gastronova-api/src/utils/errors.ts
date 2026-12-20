import { MedusaError } from "@medusajs/framework/utils"

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message)
    this.name = "HttpError"
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new HttpError(400, "BAD_REQUEST", message, details)
export const unauthorized = (message = "Authentication required") =>
  new HttpError(401, "UNAUTHORIZED", message)
export const forbidden = (message = "You do not have permission to perform this action") =>
  new HttpError(403, "FORBIDDEN", message)
export const notFound = (what: string) => new HttpError(404, "NOT_FOUND", `${what} not found`)
export const conflict = (message: string, details?: unknown) =>
  new HttpError(409, "CONFLICT", message, details)
export const unprocessable = (message: string, details?: unknown) =>
  new HttpError(422, "UNPROCESSABLE", message, details)

/** Map Medusa's own error types onto HTTP statuses (errors bubbling up from workflows/modules). */
export function fromMedusaError(err: MedusaError): HttpError {
  switch (err.type) {
    case MedusaError.Types.NOT_FOUND:
      return new HttpError(404, "NOT_FOUND", err.message)
    case MedusaError.Types.INVALID_DATA:
      return new HttpError(400, "BAD_REQUEST", err.message)
    case MedusaError.Types.UNAUTHORIZED:
      return new HttpError(401, "UNAUTHORIZED", err.message)
    case MedusaError.Types.CONFLICT:
    case MedusaError.Types.DUPLICATE_ERROR:
      return new HttpError(409, "CONFLICT", err.message)
    case MedusaError.Types.NOT_ALLOWED:
      return new HttpError(422, "NOT_ALLOWED", err.message)
    default:
      return new HttpError(500, "INTERNAL_ERROR", err.message)
  }
}
