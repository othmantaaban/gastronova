import type { MedusaRequest } from "@medusajs/framework/http"
import type { MedusaContainer } from "@medusajs/framework/types"
import type { Response } from "express"
import type { MulterFile } from "./multer"

export type Role = "admin" | "staff" | "client"
export type ActorType = "user" | "customer"

export const STAFF_ROLES: readonly Role[] = ["admin", "staff"]

/** Identity extracted from a verified access token. */
export interface AuthContext {
  actorId: string
  actorType: ActorType
  role: Role
  authIdentityId: string
  email: string
}

export interface ValidatedInput {
  body?: unknown
  query?: unknown
  params?: unknown
}

/** Medusa's request (which carries the DI container as `scope`) + our auth/validation state. */
export interface AppRequest extends MedusaRequest {
  auth?: AuthContext
  validated: ValidatedInput
  file?: MulterFile
}

export type AppResponse = Response
export type Container = MedusaContainer

/** Standard paginated list envelope. */
export interface PageMeta {
  page: number
  limit: number
  total: number
  total_pages: number
}

export interface Paginated<T> {
  items: T[]
  meta: PageMeta
}

export interface TokenPair {
  access_token: string
  refresh_token: string
  token_type: "Bearer"
  expires_in: number
}
