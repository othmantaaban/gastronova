import { model } from "@medusajs/framework/utils"

/** Server-side refresh-token registry (rotation + revocation on logout). */
const AuthSession = model
  .define("auth_session", {
    id: model.id({ prefix: "asess" }).primaryKey(),
    jti: model.text(),
    family_id: model.text(),
    actor_id: model.text(),
    actor_type: model.enum(["user", "customer"]),
    role: model.enum(["admin", "staff", "client"]),
    auth_identity_id: model.text(),
    expires_at: model.dateTime(),
    revoked_at: model.dateTime().nullable(),
    user_agent: model.text().nullable(),
    ip: model.text().nullable(),
  })
  .indexes([
    { on: ["jti"], unique: true, where: "deleted_at IS NULL" },
    { on: ["family_id"] },
    { on: ["actor_id"] },
  ])

export default AuthSession
