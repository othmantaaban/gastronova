import jwt, { type SignOptions } from "jsonwebtoken"
import { env } from "../config/env"
import type { ActorType, AuthContext, Role } from "../types"
import { unauthorized } from "../utils/errors"

interface AccessClaims extends jwt.JwtPayload {
  typ: "access"
  role: Role
  at: ActorType
  aid: string
  email: string
}

export interface RefreshClaims extends jwt.JwtPayload {
  typ: "refresh"
  jti: string
  fam: string
}

const ROLES: readonly string[] = ["admin", "staff", "client"]

export const TokenService = {
  signAccess(ctx: AuthContext): { token: string; expiresIn: number } {
    const token = jwt.sign(
      { typ: "access", role: ctx.role, at: ctx.actorType, aid: ctx.authIdentityId, email: ctx.email },
      env.JWT_ACCESS_SECRET,
      { subject: ctx.actorId, expiresIn: env.ACCESS_TOKEN_TTL as SignOptions["expiresIn"], issuer: "gastronova" }
    )
    const { exp, iat } = jwt.decode(token) as jwt.JwtPayload
    return { token, expiresIn: (exp ?? 0) - (iat ?? 0) }
  },

  signRefresh(jti: string, familyId: string, actorId: string): { token: string; expiresAt: Date } {
    const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000)
    const token = jwt.sign({ typ: "refresh", jti, fam: familyId }, env.JWT_REFRESH_SECRET, {
      subject: actorId,
      expiresIn: `${env.REFRESH_TOKEN_TTL_DAYS}d`,
      issuer: "gastronova",
    })
    return { token, expiresAt }
  },

  verifyAccess(token: string): AuthContext {
    try {
      const c = jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: "gastronova" }) as AccessClaims
      if (c.typ !== "access" || !c.sub || !ROLES.includes(c.role)) throw new Error("bad claims")
      return { actorId: c.sub, actorType: c.at, role: c.role, authIdentityId: c.aid, email: c.email }
    } catch {
      throw unauthorized("Invalid or expired access token")
    }
  },

  verifyRefresh(token: string): RefreshClaims {
    try {
      const c = jwt.verify(token, env.JWT_REFRESH_SECRET, { issuer: "gastronova" }) as RefreshClaims
      if (c.typ !== "refresh" || !c.jti || !c.sub) throw new Error("bad claims")
      return c
    } catch {
      throw unauthorized("Invalid or expired refresh token")
    }
  },
}
