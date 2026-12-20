import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { Container } from "../types"

interface RawDb {
  raw(sql: string, bindings?: Record<string, unknown> | unknown[]): Promise<{ rows: unknown[] }>
}

/** Thin typed wrapper around Medusa's shared knex connection for read-only reporting SQL. */
export function db(container: Container) {
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as unknown as RawDb
  return {
    async rows<T>(sql: string, bindings: Record<string, unknown> = {}): Promise<T[]> {
      const res = await knex.raw(sql, bindings)
      return res.rows as T[]
    },
    async one<T>(sql: string, bindings: Record<string, unknown> = {}): Promise<T | undefined> {
      const res = await knex.raw(sql, bindings)
      return (res.rows as T[])[0]
    },
  }
}
