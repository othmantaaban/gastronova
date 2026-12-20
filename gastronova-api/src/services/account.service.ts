import { Modules } from "@medusajs/framework/utils"
import type { CustomerAddressDTO } from "@medusajs/framework/types"
import { GASTRONOVA_MODULE } from "../medusa/modules/gastronova"
import type GastronovaModuleService from "../medusa/modules/gastronova/service"
import type { AuthContext, Container } from "../types"
import { notFound } from "../utils/errors"
import type {
  CreateAddressBody,
  SetDefaultAddressBody,
  UpdateAddressBody,
  UpdateMeBody,
  UpdatePreferencesBody,
  UpdateProfileBody,
} from "../validators/account.validators"
import { AuthService } from "./auth.service"
import { ClientService } from "./client.service"

type Prefs = { order_updates: boolean; promotions: boolean; product_news: boolean }

export class AccountService {
  private readonly gn: GastronovaModuleService

  constructor(private readonly container: Container) {
    this.gn = container.resolve(GASTRONOVA_MODULE)
  }

  private get customers() {
    return this.container.resolve(Modules.CUSTOMER)
  }

  // ───────────── profile ─────────────

  async getProfile(auth: AuthContext) {
    return new AuthService(this.container).me(auth)
  }

  async updateProfile(auth: AuthContext, patch: UpdateProfileBody) {
    await new ClientService(this.container).updateProfile(auth.actorId, patch)
    return this.getProfile(auth)
  }

  /** Role-agnostic self-service profile update used by the account settings page. */
  async updateMe(auth: AuthContext, patch: UpdateMeBody) {
    if (auth.actorType === "customer") {
      await new ClientService(this.container).updateProfile(auth.actorId, patch)
    } else {
      const data: Record<string, unknown> = {}
      if (patch.first_name !== undefined) data.first_name = patch.first_name
      if (patch.last_name !== undefined) data.last_name = patch.last_name
      if (Object.keys(data).length) {
        await this.container.resolve(Modules.USER).updateUsers({ id: auth.actorId, ...data })
      }
    }
    return new AuthService(this.container).me(auth)
  }

  // ───────────── addresses ─────────────

  async listAddresses(auth: AuthContext) {
    return this.customers.listCustomerAddresses(
      { customer_id: auth.actorId },
      { order: { created_at: "ASC" } }
    )
  }

  private async clearDefaultAddresses(customerId: string, kinds: ("shipping" | "billing")[], excludeId?: string) {
    for (const kind of kinds) {
      const field = kind === "shipping" ? "is_default_shipping" : "is_default_billing"
      const current = await this.customers.listCustomerAddresses({ customer_id: customerId, [field]: true })
      for (const a of current) {
        if (a.id !== excludeId) await this.customers.updateCustomerAddresses(a.id, { [field]: false })
      }
    }
  }

  async createAddress(auth: AuthContext, input: CreateAddressBody) {
    const existing = await this.customers.listCustomerAddresses({ customer_id: auth.actorId }, { take: 1 })
    const first = existing.length === 0 // the first saved address becomes the default automatically
    const isDefaultShipping = input.is_default_shipping ?? first
    const isDefaultBilling = input.is_default_billing ?? first
    const kinds: ("shipping" | "billing")[] = []
    if (isDefaultShipping) kinds.push("shipping")
    if (isDefaultBilling) kinds.push("billing")
    if (kinds.length) await this.clearDefaultAddresses(auth.actorId, kinds)

    return this.customers.createCustomerAddresses({
      customer_id: auth.actorId,
      ...input,
      is_default_shipping: isDefaultShipping,
      is_default_billing: isDefaultBilling,
    })
  }

  async updateAddress(auth: AuthContext, addressId: string, patch: UpdateAddressBody) {
    await this.ownedAddress(auth, addressId)
    return this.customers.updateCustomerAddresses(addressId, patch)
  }

  async deleteAddress(auth: AuthContext, addressId: string) {
    await this.ownedAddress(auth, addressId)
    await this.customers.deleteCustomerAddresses(addressId)
  }

  async setDefaultAddress(auth: AuthContext, addressId: string, body: SetDefaultAddressBody) {
    await this.ownedAddress(auth, addressId)
    // Medusa enforces one default per type with a unique index, so clear the previous default first.
    const kinds: ("shipping" | "billing")[] = body.type === "both" ? ["shipping", "billing"] : [body.type]
    await this.clearDefaultAddresses(auth.actorId, kinds, addressId)
    const patch: Record<string, boolean> = {}
    for (const kind of kinds) patch[kind === "shipping" ? "is_default_shipping" : "is_default_billing"] = true
    return this.customers.updateCustomerAddresses(addressId, patch)
  }

  private async ownedAddress(auth: AuthContext, addressId: string): Promise<CustomerAddressDTO> {
    const [address] = await this.customers.listCustomerAddresses({ id: addressId, customer_id: auth.actorId })
    if (!address) throw notFound("Address")
    return address
  }

  // ───────────── password ─────────────

  async changePassword(auth: AuthContext, current: string, next: string) {
    await new AuthService(this.container).changePassword(auth, current, next)
  }

  // ───────────── preferences / notifications ─────────────

  async getPreferences(auth: AuthContext) {
    const [profile] = await this.gn.listClientProfiles({ customer_id: auth.actorId })
    if (!profile) throw notFound("Client profile")
    return this.shape(profile)
  }

  async updatePreferences(auth: AuthContext, patch: UpdatePreferencesBody) {
    const [profile] = await this.gn.listClientProfiles({ customer_id: auth.actorId })
    if (!profile) throw notFound("Client profile")
    const { preferred_language, preferred_currency, ...notif } = patch
    const current = profile.notification_preferences as Prefs
    await this.gn.updateClientProfiles({
      id: profile.id,
      ...(preferred_language ? { preferred_language } : {}),
      ...(preferred_currency ? { preferred_currency } : {}),
      notification_preferences: { ...current, ...notif },
    })
    return this.getPreferences(auth)
  }

  private shape(p: { preferred_language: string; preferred_currency: string; notification_preferences: unknown }) {
    return {
      preferred_language: p.preferred_language,
      preferred_currency: p.preferred_currency,
      notifications: p.notification_preferences as Prefs,
    }
  }
}
