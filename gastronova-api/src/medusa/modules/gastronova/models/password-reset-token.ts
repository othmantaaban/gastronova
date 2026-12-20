import { model } from "@medusajs/framework/utils"

/** One-time password reset tokens. Only a SHA-256 hash of the token is stored. */
const PasswordResetToken = model
  .define("password_reset_token", {
    id: model.id({ prefix: "prt" }).primaryKey(),
    token_hash: model.text(),
    email: model.text(),
    expires_at: model.dateTime(),
    used_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["token_hash"], unique: true, where: "deleted_at IS NULL" },
    { on: ["email"] },
  ])

export default PasswordResetToken
