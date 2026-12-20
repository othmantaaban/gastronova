import { model } from "@medusajs/framework/utils"

/**
 * Business profile attached 1:1 to a Medusa `customer` (the "client").
 * Medusa's customer already holds name / phone / company_name / addresses;
 * this model adds B2B + account-management data.
 */
const ClientProfile = model
  .define("client_profile", {
    id: model.id({ prefix: "cprof" }).primaryKey(),
    customer_id: model.text(),
    auth_identity_id: model.text().nullable(),
    tax_id: model.text().nullable(),
    preferred_language: model.text().default("en"),
    preferred_currency: model.text().default("eur"),
    status: model.enum(["active", "archived"]).default("active"),
    tags: model.array().default([]),
    notes: model.text().nullable(),
    notification_preferences: model.json().default({
      order_updates: true,
      promotions: false,
      product_news: false,
    }),
  })
  .indexes([
    { on: ["customer_id"], unique: true, where: "deleted_at IS NULL" },
    { on: ["status"] },
  ])

export default ClientProfile
