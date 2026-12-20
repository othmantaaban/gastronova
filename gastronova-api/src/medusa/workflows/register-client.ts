import { MedusaError, Modules } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
  transform,
} from "@medusajs/framework/workflows-sdk"
import type { CustomerDTO } from "@medusajs/framework/types"
import { GASTRONOVA_MODULE } from "../modules/gastronova"
import type GastronovaModuleService from "../modules/gastronova/service"

export interface RegisterClientInput {
  email: string
  password: string
  first_name: string
  last_name: string
  phone?: string
  company_name?: string
  tax_id?: string
  preferred_language?: string
  preferred_currency?: string
}

const createAuthIdentityStep = createStep(
  "gn-register-auth-identity",
  async (input: { email: string; password: string }, { container }) => {
    const auth = container.resolve(Modules.AUTH)
    const existing = await auth.listAuthIdentities({
      provider_identities: { entity_id: input.email, provider: "emailpass" },
    })
    if (existing.length) throw new MedusaError(MedusaError.Types.CONFLICT, "An account with this email already exists")

    const res = await auth.register("emailpass", { body: { email: input.email, password: input.password } })
    if (!res.success || !res.authIdentity) throw new MedusaError(MedusaError.Types.CONFLICT, res.error ?? "Could not create credentials")
    return new StepResponse(res.authIdentity.id, res.authIdentity.id)
  },
  async (authIdentityId, { container }) => {
    if (!authIdentityId) return
    await container.resolve(Modules.AUTH).deleteAuthIdentities([authIdentityId])
  }
)

const createCustomerStep = createStep(
  "gn-register-customer",
  async (input: RegisterClientInput, { container }) => {
    const customers = container.resolve(Modules.CUSTOMER)
    const customer = await customers.createCustomers({
      email: input.email,
      first_name: input.first_name,
      last_name: input.last_name,
      phone: input.phone,
      company_name: input.company_name,
      has_account: true,
    })
    return new StepResponse(customer, customer.id)
  },
  async (customerId, { container }) => {
    if (!customerId) return
    await container.resolve(Modules.CUSTOMER).deleteCustomers([customerId])
  }
)

const createProfileStep = createStep(
  "gn-register-client-profile",
  async (
    input: { customer: CustomerDTO; authIdentityId: string; data: RegisterClientInput },
    { container }
  ) => {
    const gn: GastronovaModuleService = container.resolve(GASTRONOVA_MODULE)
    const profile = await gn.createClientProfiles({
      customer_id: input.customer.id,
      auth_identity_id: input.authIdentityId,
      tax_id: input.data.tax_id ?? null,
      preferred_language: input.data.preferred_language ?? "en",
      preferred_currency: (input.data.preferred_currency ?? "eur").toLowerCase(),
    })
    return new StepResponse(profile, profile.id)
  },
  async (profileId, { container }) => {
    if (!profileId) return
    const gn: GastronovaModuleService = container.resolve(GASTRONOVA_MODULE)
    await gn.deleteClientProfiles(profileId)
  }
)

const linkIdentityToCustomerStep = createStep(
  "gn-register-link-identity",
  async (input: { authIdentityId: string; customerId: string }, { container }) => {
    await container
      .resolve(Modules.AUTH)
      .updateAuthIdentities({ id: input.authIdentityId, app_metadata: { customer_id: input.customerId } })
    return new StepResponse(undefined)
  }
  // No compensation needed: the identity itself is deleted by the first step's compensation.
)

/**
 * Registers a client: credentials (auth module) → customer (customer module) →
 * GastroNova client profile → link auth identity to the customer. Fully compensated on failure.
 */
export const registerClientWorkflow = createWorkflow("gn-register-client", (input: RegisterClientInput) => {
  const authIdentityId = createAuthIdentityStep({ email: input.email, password: input.password })
  const customer = createCustomerStep(input)
  const profileInput = transform({ customer, authIdentityId, input }, (d) => ({
    customer: d.customer,
    authIdentityId: d.authIdentityId,
    data: d.input,
  }))
  const profile = createProfileStep(profileInput)
  const linkInput = transform({ customer, authIdentityId }, (d) => ({
    authIdentityId: d.authIdentityId,
    customerId: d.customer.id,
  }))
  linkIdentityToCustomerStep(linkInput)
  return new WorkflowResponse({ customer, profile, authIdentityId })
})
