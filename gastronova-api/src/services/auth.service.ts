import { Modules } from "@medusajs/framework/utils"
import type { AuthIdentityDTO } from "@medusajs/framework/types"
import { env } from "../config/env"
import { GASTRONOVA_MODULE } from "../medusa/modules/gastronova"
import type GastronovaModuleService from "../medusa/modules/gastronova/service"
import { registerClientWorkflow } from "../medusa/workflows/register-client"
import type { AuthContext, Container, Role, TokenPair } from "../types"
import { conflict, forbidden, notFound, unauthorized } from "../utils/errors"
import { randomToken, sha256, uuid } from "../utils/crypto"
import { isAccountActive } from "../utils/account-status"
import type { CreateStaffBody, RegisterBody } from "../validators/auth.validators"
import { TokenService } from "./token.service"

export interface SessionMeta {
  ip?: string
  userAgent?: string
}

export const PASSWORD_RESET_EVENT = "gastronova.password_reset.requested"

export class AuthService {
  private readonly gn: GastronovaModuleService

  constructor(private readonly container: Container) {
    this.gn = container.resolve(GASTRONOVA_MODULE)
  }

  private get authModule() {
    return this.container.resolve(Modules.AUTH)
  }

  // ───────────────────────── registration ─────────────────────────

  async registerClient(input: RegisterBody, meta: SessionMeta) {
    // @ts-ignore
    const { result } = await registerClientWorkflow(this.container).run({ input })
    const ctx: AuthContext = {
      actorId: result.customer.id,
      actorType: "customer",
      role: "client",
      authIdentityId: result.authIdentityId,
      email: result.customer.email,
    }
    const tokens = await this.issueTokens(ctx, meta)
    return { user: await this.me(ctx), tokens }
  }

  /** Admin-only: provision a staff/admin back-office account. */
  async createStaff(input: CreateStaffBody) {
    const userModule = this.container.resolve(Modules.USER)
    const existing = await this.authModule.listAuthIdentities({
      provider_identities: { entity_id: input.email, provider: "emailpass" },
    })
    if (existing.length) throw conflict("An account with this email already exists")

    const reg = await this.authModule.register("emailpass", {
      body: { email: input.email, password: input.password },
    })
    if (!reg.success || !reg.authIdentity) throw conflict(reg.error ?? "Could not create credentials")
    const identityId = reg.authIdentity.id
    try {
      const user = await userModule.createUsers({
        email: input.email,
        first_name: input.first_name,
        last_name: input.last_name,
        metadata: { role: input.role, status: "active" },
      })
      await this.authModule.updateAuthIdentities({ id: identityId, app_metadata: { user_id: user.id } })
      return { id: user.id, email: user.email, first_name: user.first_name, last_name: user.last_name, role: input.role }
    } catch (err) {
      await this.authModule.deleteAuthIdentities([identityId])
      throw err
    }
  }

  // ───────────────────────── login / refresh / logout ─────────────────────────

  async login(email: string, password: string, meta: SessionMeta) {
    const res = await this.authModule.authenticate("emailpass", { body: { email, password } })
    if (!res.success || !res.authIdentity) throw unauthorized("Invalid email or password")
    const ctx = await this.resolveActor(res.authIdentity)
    const tokens = await this.issueTokens(ctx, meta)
    return { user: await this.me(ctx), tokens }
  }

  async refresh(refreshToken: string, meta: SessionMeta): Promise<TokenPair> {
    const claims = TokenService.verifyRefresh(refreshToken)
    const [session] = await this.gn.listAuthSessions({ jti: claims.jti })
    if (!session) throw unauthorized("Invalid refresh token")

    if (session.revoked_at) {
      // A rotated/revoked token was replayed: assume theft and kill the whole family.
      await this.revokeFamily(session.family_id)
      throw unauthorized("Refresh token reuse detected; please log in again")
    }
    if (new Date(session.expires_at).getTime() < Date.now()) throw unauthorized("Refresh token expired")

    const identity = await this.authModule.retrieveAuthIdentity(session.auth_identity_id).catch(() => null)
    if (!identity) throw unauthorized("Account no longer exists")
    const ctx = await this.resolveActor(identity)

    await this.gn.updateAuthSessions({ id: session.id, revoked_at: new Date() })
    return this.issueTokens(ctx, meta, session.family_id)
  }

  async logout(refreshToken: string): Promise<void> {
    let jti: string
    try {
      jti = TokenService.verifyRefresh(refreshToken).jti
    } catch {
      return // logout is idempotent: an invalid/expired token is already unusable
    }
    const [session] = await this.gn.listAuthSessions({ jti })
    if (session && !session.revoked_at) await this.revokeFamily(session.family_id)
  }

  async revokeAllSessionsFor(authIdentityId: string): Promise<void> {
    const sessions = await this.gn.listAuthSessions({ auth_identity_id: authIdentityId, revoked_at: null })
    if (!sessions.length) return
    await this.gn.updateAuthSessions(sessions.map((s) => ({ id: s.id, revoked_at: new Date() })))
  }

  private async revokeFamily(familyId: string): Promise<void> {
    const sessions = await this.gn.listAuthSessions({ family_id: familyId, revoked_at: null })
    if (!sessions.length) return
    await this.gn.updateAuthSessions(sessions.map((s) => ({ id: s.id, revoked_at: new Date() })))
  }

  // ───────────────────────── password flows ─────────────────────────

  /** Always resolves; never reveals whether the email exists. */
  async forgotPassword(email: string): Promise<{ dev_token?: string }> {
    const identities = await this.authModule.listAuthIdentities({
      provider_identities: { entity_id: email, provider: "emailpass" },
    })
    if (!identities.length) return {}

    const token = randomToken(32)
    const ttlMs = env.PASSWORD_RESET_TTL_MINUTES * 60_000
    await this.gn.createPasswordResetTokens({
      token_hash: sha256(token),
      email,
      expires_at: new Date(Date.now() + ttlMs),
    })
    await this.container.resolve(Modules.EVENT_BUS).emit({
      name: PASSWORD_RESET_EVENT,
      data: { email, token, expires_in_minutes: env.PASSWORD_RESET_TTL_MINUTES },
    })
    // Dev convenience so the flow can be exercised locally without an email provider.
    return env.NODE_ENV === "development" ? { dev_token: token } : {}
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const [record] = await this.gn.listPasswordResetTokens({ token_hash: sha256(token) })
    if (!record || record.used_at || new Date(record.expires_at).getTime() < Date.now()) {
      throw unauthorized("Reset token is invalid or has expired")
    }
    // Mark token used before updating password to narrow concurrent reuse windows.
    await this.gn.updatePasswordResetTokens({ id: record.id, used_at: new Date() })
    await this.setPassword(record.email, newPassword)

    const [identity] = await this.authModule.listAuthIdentities({
      provider_identities: { entity_id: record.email, provider: "emailpass" },
    })
    if (identity) await this.revokeAllSessionsFor(identity.id)
  }

  async changePassword(auth: AuthContext, currentPassword: string, newPassword: string): Promise<void> {
    const res = await this.authModule.authenticate("emailpass", {
      body: { email: auth.email, password: currentPassword },
    })
    if (!res.success) throw forbidden("Current password is incorrect")
    await this.setPassword(auth.email, newPassword)
    await this.revokeAllSessionsFor(auth.authIdentityId)
  }

  private async setPassword(email: string, password: string): Promise<void> {
    const res = await this.authModule.updateProvider("emailpass", { entity_id: email, password })
    if (!res.success) throw conflict(res.error ?? "Could not update password")
  }

  // ───────────────────────── identity helpers ─────────────────────────

  async me(auth: AuthContext) {
    if (auth.actorType === "customer") {
      const customer = await this.container.resolve(Modules.CUSTOMER).retrieveCustomer(auth.actorId).catch(() => null)
      if (!customer) throw notFound("Account")
      const [profile] = await this.gn.listClientProfiles({ customer_id: customer.id })
      return {
        id: customer.id,
        role: auth.role,
        email: customer.email,
        first_name: customer.first_name,
        last_name: customer.last_name,
        phone: customer.phone,
        company_name: customer.company_name,
        profile: profile
          ? {
              id: profile.id,
              customer_id: profile.customer_id,
              tax_id: profile.tax_id,
              preferred_language: profile.preferred_language,
              preferred_currency: profile.preferred_currency,
              status: profile.status,
            }
          : null,
      }
    }
    const user = await this.container.resolve(Modules.USER).retrieveUser(auth.actorId).catch(() => null)
    if (!user) throw notFound("Account")
    if (!isAccountActive(user.metadata)) throw forbidden("This account has been deactivated")
    return {
      id: user.id,
      role: auth.role,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      phone: null,
      company_name: null,
    }
  }

  /** Turns a verified credential into an actor (admin/staff user or client customer), enforcing account state. */
  private async resolveActor(identity: AuthIdentityDTO): Promise<AuthContext> {
    const meta = (identity.app_metadata ?? {}) as { user_id?: string; customer_id?: string }
    const email = this.emailOf(identity)

    if (meta.user_id) {
      const user = await this.container.resolve(Modules.USER).retrieveUser(meta.user_id).catch(() => null)
      if (!user) throw unauthorized("Invalid email or password")
      const role = (user.metadata as { role?: string } | null)?.role
      if (role !== "admin" && role !== "staff") throw forbidden("This account has no back-office role")
      if (!isAccountActive(user.metadata)) throw forbidden("This account has been deactivated")
      return { actorId: user.id, actorType: "user", role: role as Role, authIdentityId: identity.id, email: user.email }
    }

    if (meta.customer_id) {
      const customer = await this.container
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(meta.customer_id)
        .catch(() => null)
      if (!customer) throw unauthorized("Invalid email or password")
      const [profile] = await this.gn.listClientProfiles({ customer_id: customer.id })
      if (profile?.status === "archived") throw forbidden("This account has been deactivated")
      return {
        actorId: customer.id,
        actorType: "customer",
        role: "client",
        authIdentityId: identity.id,
        email: customer.email,
      }
    }
    throw unauthorized(`No account is linked to ${email}`)
  }

  private emailOf(identity: AuthIdentityDTO): string {
    return identity.provider_identities?.find((p) => p.provider === "emailpass")?.entity_id ?? "this login"
  }

  private async issueTokens(ctx: AuthContext, meta: SessionMeta, familyId = uuid()): Promise<TokenPair> {
    const jti = uuid()
    const refresh = TokenService.signRefresh(jti, familyId, ctx.actorId)
    await this.gn.createAuthSessions({
      jti,
      family_id: familyId,
      actor_id: ctx.actorId,
      actor_type: ctx.actorType,
      role: ctx.role,
      auth_identity_id: ctx.authIdentityId,
      expires_at: refresh.expiresAt,
      ip: meta.ip ?? null,
      user_agent: meta.userAgent?.slice(0, 255) ?? null,
    })
    const access = TokenService.signAccess(ctx)
    return {
      access_token: access.token,
      refresh_token: refresh.token,
      token_type: "Bearer",
      expires_in: access.expiresIn,
    }
  }
}
