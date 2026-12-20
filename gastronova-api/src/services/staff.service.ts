import { Modules } from "@medusajs/framework/utils"
import type { UserDTO } from "@medusajs/framework/types"
import type { AuthContext, Container, Role } from "../types"
import { STAFF_ROLES } from "../types"
import { isAccountActive, statusFromMetadata, type AccountStatus } from "../utils/account-status"
import { conflict, forbidden, notFound } from "../utils/errors"
import type { CreateStaffBody } from "../validators/auth.validators"
import type { ListStaffQuery, UpdateStaffBody } from "../validators/staff.validators"
import { AuthService } from "./auth.service"

type UserModule = {
  listUsers(filters?: Record<string, unknown>, config?: Record<string, unknown>): Promise<UserDTO[]>
  retrieveUser(id: string): Promise<UserDTO>
  updateUsers(data: Record<string, unknown>): Promise<UserDTO>
}

type AuthModule = {
  listAuthIdentities(filters: Record<string, unknown>): Promise<{ id: string }[]>
}

export interface StaffUser {
  id: string
  email: string
  first_name: string | null
  last_name: string | null
  role: Role
  status: AccountStatus
  created_at: string
  updated_at: string
}

export class StaffService {
  private readonly users: UserModule
  private readonly auth: AuthModule

  constructor(private readonly container: Container) {
    this.users = container.resolve(Modules.USER) as unknown as UserModule
    this.auth = container.resolve(Modules.AUTH) as unknown as AuthModule
  }

  async list(q: ListStaffQuery) {
    const all = await this.users.listUsers({}, { order: { created_at: "DESC" } })
    const needle = q.q?.toLowerCase()

    let items = all
      .filter((user) => STAFF_ROLES.includes(this.roleOf(user)))
      .map((user) => this.present(user))
      .filter((user) => (q.role ? user.role === q.role : true))
      .filter((user) => (q.status ? user.status === q.status : true))
      .filter((user) => {
        if (!needle) return true
        return `${user.first_name ?? ""} ${user.last_name ?? ""} ${user.email}`.toLowerCase().includes(needle)
      })

    const dir = q.order === "asc" ? 1 : -1
    items = [...items].sort((a, b) => {
      const left = this.sortValue(a, q.sort)
      const right = this.sortValue(b, q.sort)
      return left < right ? -dir : left > right ? dir : 0
    })

    const total = items.length
    return {
      items: items.slice((q.page - 1) * q.limit, q.page * q.limit),
      total,
    }
  }

  async get(id: string) {
    return this.present(await this.find(id))
  }

  async create(input: CreateStaffBody) {
    const created = await new AuthService(this.container).createStaff(input)
    return this.get(created.id)
  }

  async update(id: string, patch: UpdateStaffBody, auth: AuthContext) {
    const user = await this.find(id)
    const nextRole = patch.role ?? this.roleOf(user)
    await this.guardAdminChange(user, nextRole, statusFromMetadata(user.metadata), auth)

    const data: Record<string, unknown> = {}
    if (patch.first_name !== undefined) data.first_name = patch.first_name
    if (patch.last_name !== undefined) data.last_name = patch.last_name
    if (patch.role !== undefined) data.metadata = { ...(user.metadata ?? {}), role: patch.role }
    if (Object.keys(data).length) await this.users.updateUsers({ id: user.id, ...data })
    return this.get(id)
  }

  async setStatus(id: string, status: AccountStatus, auth: AuthContext) {
    const user = await this.find(id)
    const current = statusFromMetadata(user.metadata)
    if (current === status) return this.get(id)

    await this.guardAdminChange(user, this.roleOf(user), status, auth)
    await this.users.updateUsers({
      id: user.id,
      metadata: { ...(user.metadata ?? {}), status },
    })

    if (status === "inactive") {
      const [identity] = await this.auth.listAuthIdentities({
        provider_identities: { entity_id: user.email, provider: "emailpass" },
      })
      if (identity) await new AuthService(this.container).revokeAllSessionsFor(identity.id)
    }
    return this.get(id)
  }

  private async find(id: string): Promise<UserDTO> {
    const user = await this.users.retrieveUser(id).catch(() => null)
    if (!user || !STAFF_ROLES.includes(this.roleOf(user))) throw notFound("Staff member")
    return user
  }

  private async guardAdminChange(
    user: UserDTO,
    nextRole: Role,
    nextStatus: AccountStatus,
    auth: AuthContext
  ) {
    const currentRole = this.roleOf(user)
    const currentStatus = statusFromMetadata(user.metadata)
    const losesAdmin = currentRole === "admin" && (nextRole !== "admin" || nextStatus === "inactive")
    if (!losesAdmin || currentStatus !== "active") return

    if (user.id === auth.actorId) throw forbidden("You cannot change your own admin role or deactivate yourself")
    const activeAdmins = (await this.users.listUsers({}, { take: 1000 })).filter(
      (candidate) => this.roleOf(candidate) === "admin" && isAccountActive(candidate.metadata)
    )
    if (activeAdmins.length <= 1) throw conflict("At least one active admin must remain")
  }

  private roleOf(user: UserDTO): Role {
    const role = (user.metadata as { role?: unknown } | null)?.role
    return role === "admin" || role === "staff" ? role : "staff"
  }

  private sortValue(user: StaffUser, sort: ListStaffQuery["sort"]): string {
    if (sort === "email") return user.email.toLowerCase()
    if (sort === "name") return `${user.last_name ?? ""} ${user.first_name ?? ""}`.toLowerCase()
    return user.created_at
  }

  private present(user: UserDTO): StaffUser {
    return {
      id: user.id,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      role: this.roleOf(user),
      status: statusFromMetadata(user.metadata),
      created_at: new Date(user.created_at).toISOString(),
      updated_at: new Date(user.updated_at).toISOString(),
    }
  }
}
