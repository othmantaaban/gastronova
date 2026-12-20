import type { ExecArgs } from "@medusajs/framework/types"
import { createRegionsWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { CURRENCY_RATES } from "../config/commerce"
import { round2 } from "../utils/money"
import { GASTRONOVA_MODULE } from "../medusa/modules/gastronova"
import type GastronovaModuleService from "../medusa/modules/gastronova/service"
import type { OrderStatus } from "../medusa/modules/gastronova/order-status"
import { transitionOrderStatusWorkflow } from "../medusa/workflows/transition-order-status"
import { AuthService } from "../services/auth.service"
import { ClientService } from "../services/client.service"
import { OrderService } from "../services/order.service"
import { ProductService } from "../services/product.service"
import type { AuthContext } from "../types"

/**
 * Idempotent seed: safe to run repeatedly (existing users / categories / products / clients are skipped).
 *   npm run seed
 */
const PASSWORD = process.env.SEED_PASSWORD ?? "Passw0rd!Gastro"
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@gastronova.test"
const STAFF_EMAIL = process.env.SEED_STAFF_EMAIL ?? "staff@gastronova.test"

const prices = (eur: number) =>
  Object.entries(CURRENCY_RATES).map(([currency_code, rate]) => ({
    currency_code,
    amount: round2(eur * rate),
  }))

const ADDRESSES = {
  fr: { first_name: "Camille", last_name: "Laurent", company: "Boulangerie Laurent", phone: "+33 1 42 00 11 22", address_1: "12 Rue de la Paix", city: "Paris", postal_code: "75002", country_code: "fr" },
  ma: { first_name: "Youssef", last_name: "Benali", company: "Patisserie Atlas", phone: "+212 522 00 11 22", address_1: "45 Boulevard Zerktouni", city: "Casablanca", postal_code: "20000", country_code: "ma" },
  es: { first_name: "Lucia", last_name: "Martin", company: "Dulces Martin", phone: "+34 91 000 11 22", address_1: "Calle Mayor 8", city: "Madrid", postal_code: "28013", country_code: "es" },
  us: { first_name: "Dana", last_name: "Whitfield", company: "Whitfield Sweets", phone: "+1 212 555 0100", address_1: "200 Broadway", city: "New York", province: "NY", postal_code: "10038", country_code: "us" },
}

export default async function seed({ container }: ExecArgs) {
  const log = (m: string) => console.log(`[seed] ${m}`)
  const gn: GastronovaModuleService = container.resolve(GASTRONOVA_MODULE)
  const products = new ProductService(container)
  const auth = new AuthService(container)
  const clients = new ClientService(container)
  const orders = new OrderService(container)

  // ───────────── commerce infrastructure ─────────────
  const storeModule = container.resolve(Modules.STORE)
  const [store] = await storeModule.listStores()
  if (store) {
    await storeModule.updateStores(store.id, {
      supported_currencies: Object.keys(CURRENCY_RATES).map((c, i) => ({ currency_code: c, is_default: i === 0 })),
    })
  }

  const regionModule = container.resolve(Modules.REGION)
  const existingRegions = await regionModule.listRegions({}, { select: ["id", "currency_code"] })
  const regionDefs = [
    { name: "Europe", currency_code: "eur", countries: ["fr", "de", "es", "it"] },
    { name: "United States", currency_code: "usd", countries: ["us"] },
    { name: "Morocco", currency_code: "mad", countries: ["ma"] },
  ].filter((r) => !existingRegions.some((e) => e.currency_code === r.currency_code))
  if (regionDefs.length) {
    await createRegionsWorkflow(container).run({
      input: { regions: regionDefs.map((r) => ({ ...r, payment_providers: ["pp_system_default"] })) },
    })
    log(`created regions: ${regionDefs.map((r) => r.name).join(", ")}`)
  }

  const scModule = container.resolve(Modules.SALES_CHANNEL)
  if (!(await scModule.listSalesChannels({}, { take: 1 })).length) {
    await scModule.createSalesChannels({ name: "GastroNova Web" })
    log("created sales channel")
  }
  const slModule = container.resolve(Modules.STOCK_LOCATION)
  if (!(await slModule.listStockLocations({}, { take: 1 })).length) {
    await slModule.createStockLocations({
      name: "Casablanca Warehouse",
      address: { address_1: "Zone Industrielle Ain Sebaa", city: "Casablanca", country_code: "ma" },
    })
    log("created stock location")
  }

  // Medusa's order workflow requires the sales channel to be linked to the stock location.
  {
    const [sc] = await scModule.listSalesChannels({}, { take: 1 })
    const [sl] = await slModule.listStockLocations({}, { take: 1 })
    const link = container.resolve(ContainerRegistrationKeys.LINK)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "sales_channel_location",
      fields: ["sales_channel_id", "stock_location_id"],
      filters: { sales_channel_id: sc.id, stock_location_id: sl.id },
    })
    if (!data.length) {
      await link.create({
        [Modules.SALES_CHANNEL]: { sales_channel_id: sc.id },
        [Modules.STOCK_LOCATION]: { stock_location_id: sl.id },
      })
      log("linked sales channel to stock location")
    }
  }

  // ───────────── back-office users ─────────────
  const userModule = container.resolve(Modules.USER)
  for (const [email, role, first] of [
    [ADMIN_EMAIL, "admin", "Admin"],
    [STAFF_EMAIL, "staff", "Staff"],
  ] as const) {
    if ((await userModule.listUsers({ email }, { take: 1 })).length) continue
    await auth.createStaff({ email, password: PASSWORD, first_name: first, last_name: "GastroNova", role })
    log(`created ${role}: ${email}`)
  }

  // ───────────── categories ─────────────
  const existingCats = await products.listCategories()
  const catId = new Map(existingCats.map((c) => [c.handle, c.id]))
  const ensureCat = async (name: string, handle: string, parent?: string, rank = 0) => {
    if (catId.has(handle)) return catId.get(handle) as string
    const c = await products.createCategory({
      name, handle, parent_category_id: parent ?? null, is_active: true, is_internal: false, rank,
    })
    catId.set(handle, c.id)
    return c.id
  }
  const cWaffle = await ensureCat("Waffle & Mould Machines", "waffle-mould-machines", undefined, 1)
  const cCake = await ensureCat("Cake Decorating & Smoothing", "cake-decorating-smoothing", undefined, 2)
  const cCoat = await ensureCat("Coating & Tempering", "coating-tempering", undefined, 3)
  const cMould = await ensureCat("Moulds", "moulds", undefined, 4)
  const cWaffleMould = await ensureCat("Waffle Moulds", "waffle-moulds", cMould, 1)
  const cPastryMould = await ensureCat("Pastry & Chocolate Moulds", "pastry-chocolate-moulds", cMould, 2)

  // ───────────── products ─────────────
  const byHandle = async (handle: string) => {
    const { items } = await products.list(
      { page: 1, limit: 100, sort: "created_at", order: "desc" } as never,
      { role: "admin" } as AuthContext
    )
    return items.find((p) => p.handle === handle)
  }
  const machineIds: Record<string, string> = {}
  const ensureProduct = async (handle: string, build: () => Promise<{ id: string }>) => {
    const existing = await byHandle(handle)
    if (existing) return existing.id
    const created = await build()
    log(`created product ${handle}`)
    return created.id
  }

  const img = (seed: string) => [{ url: `https://picsum.photos/seed/${seed}/800/600`, alt: seed.replace(/-/g, " ") }]

  machineIds.wp400 = await ensureProduct("rotary-waffle-press-wp-400", () =>
    products.create({
      title: "Rotary Waffle Press WP-400", handle: "rotary-waffle-press-wp-400", status: "published",
      subtitle: "Commercial 4-plate rotary waffle machine",
      description: "Stainless-steel rotary waffle press with four interchangeable mould plates, digital thermostat and non-stick plate system. Built for continuous service in bakeries and cafés.",
      category_ids: [cWaffle], weight: 62000, length: 780, width: 520, height: 640, material: "Stainless steel AISI 304",
      specs: { power_w: 3200, voltage_v: 230, frequency_hz: 50, plates: 4, capacity_per_hour: 240, temperature_range_c: "50-300" },
      images: img("waffle-press-wp400"),
      variants: [
        { title: "230V Single-phase", sku: "WP-400-230", prices: prices(3490), manage_inventory: true, allow_backorder: false, initial_stock: 12 },
        { title: "400V Three-phase", sku: "WP-400-400", prices: prices(3690), manage_inventory: true, allow_backorder: false, initial_stock: 7 },
      ],
    })
  )
  machineIds.dmp200 = await ensureProduct("double-mould-press-dmp-200", () =>
    products.create({
      title: "Double Mould Press DMP-200", handle: "double-mould-press-dmp-200", status: "published",
      subtitle: "Twin-plate press for waffles & pastry shells",
      description: "Compact twin-head press with independent timers, quick-release mould carriers and cool-touch handles.",
      category_ids: [cWaffle], weight: 38000, length: 640, width: 460, height: 380, material: "Stainless steel + cast iron plates",
      specs: { power_w: 2400, voltage_v: 230, frequency_hz: 50, plates: 2, capacity_per_hour: 120, temperature_range_c: "50-280" },
      images: img("double-press-dmp200"),
      variants: [{ title: "Standard", sku: "DMP-200", prices: prices(2290), manage_inventory: true, allow_backorder: false, initial_stock: 15 }],
    })
  )
  machineIds.cst60 = await ensureProduct("cake-smoothing-turntable-cst-60", () =>
    products.create({
      title: "Cake Smoothing Turntable CST-60", handle: "cake-smoothing-turntable-cst-60", status: "published",
      subtitle: "Variable-speed motorised turntable",
      description: "Heavy-duty motorised turntable for icing and smoothing cakes up to 60 cm, with variable speed and foot-pedal control.",
      category_ids: [cCake], weight: 18500, length: 620, width: 620, height: 340, material: "Stainless steel / aluminium",
      specs: { power_w: 250, voltage_v: 230, frequency_hz: 50, plate_diameter_mm: 600, speed_rpm: "5-60", max_load_kg: 40 },
      images: img("cake-turntable-cst60"),
      variants: [{ title: "Standard", sku: "CST-60", prices: prices(1190), manage_inventory: true, allow_backorder: false, initial_stock: 20 }],
    })
  )
  machineIds.acs90 = await ensureProduct("automatic-cake-smoothing-machine-acs-90", () =>
    products.create({
      title: "Automatic Cake Smoothing Machine ACS-90", handle: "automatic-cake-smoothing-machine-acs-90", status: "published",
      subtitle: "Programmable side & top smoothing arm",
      description: "Automatic icing smoother with adjustable blade arm and programmable cycles for round cakes from 15 to 40 cm.",
      category_ids: [cCake], weight: 54000, length: 800, width: 700, height: 900, material: "Stainless steel",
      specs: { power_w: 750, voltage_v: 230, frequency_hz: 50, cake_diameter_mm: "150-400", programmes: 12 },
      images: img("cake-smoother-acs90"),
      variants: [{ title: "Standard", sku: "ACS-90", prices: prices(6890), manage_inventory: true, allow_backorder: false, initial_stock: 3 }],
    })
  )
  machineIds.cp50 = await ensureProduct("coating-pan-cp-50", () =>
    products.create({
      title: "Coating Pan CP-50", handle: "coating-pan-cp-50", status: "published",
      subtitle: "Tilting pan for chocolate, nuts & dragées",
      description: "Tilting stainless-steel coating pan with hot-air blower, variable speed drive and removable pan for easy cleaning.",
      category_ids: [cCoat], weight: 72000, length: 900, width: 750, height: 1150, material: "Stainless steel AISI 316",
      specs: { power_w: 1100, voltage_v: 400, frequency_hz: 50, pan_diameter_mm: 500, capacity_kg: 8, speed_rpm: "10-45" },
      images: img("coating-pan-cp50"),
      variants: [
        { title: "Standard", sku: "CP-50", prices: prices(4590), manage_inventory: true, allow_backorder: false, initial_stock: 5 },
        { title: "With Hot-Air Unit", sku: "CP-50-HA", prices: prices(5390), manage_inventory: true, allow_backorder: true, initial_stock: 2 },
      ],
    })
  )
  machineIds.tm8 = await ensureProduct("chocolate-tempering-machine-tm-8", () =>
    products.create({
      title: "Chocolate Tempering Machine TM-8", handle: "chocolate-tempering-machine-tm-8", status: "published",
      subtitle: "8 kg continuous tempering unit",
      description: "Digital tempering machine with automatic seeding cycle, vibrating table connector and 8 kg bowl capacity.",
      category_ids: [cCoat], weight: 24000, length: 520, width: 480, height: 560, material: "Stainless steel",
      specs: { power_w: 700, voltage_v: 230, frequency_hz: 50, capacity_kg: 8, temperature_range_c: "28-50" },
      images: img("tempering-tm8"),
      variants: [{ title: "Standard", sku: "TM-8", prices: prices(2790), manage_inventory: true, allow_backorder: false, initial_stock: 9 }],
    })
  )

  const mould = (
    handle: string, title: string, sku: string, eur: number, stock: number, cat: string,
    specs: Record<string, string | number>, machines: string[], dims: [number, number, number], weight: number
  ) =>
    ensureProduct(handle, () =>
      products.create({
        title, handle, status: "published", category_ids: [cat],
        description: `${title}. Interchangeable mould plate with non-stick finish.`,
        length: dims[0], width: dims[1], height: dims[2], weight, material: String(specs.material ?? "Cast aluminium"),
        specs, images: img(handle),
        variants: [{ title: "Standard", sku, prices: prices(eur), manage_inventory: true, allow_backorder: false, initial_stock: stock }],
        compatible_machine_ids: machines,
      })
    )
  await mould("heart-waffle-mould-6", "Heart Waffle Mould (6 cavities)", "MLD-HEART-6", 189, 40, cWaffleMould,
    { cavity_count: 6, material: "Cast aluminium, PTFE coated", cavity_shape: "heart", plate_size_mm: "240x240" }, [machineIds.wp400, machineIds.dmp200], [240, 240, 30], 3200)
  await mould("square-waffle-mould-4", "Square Waffle Mould (4 cavities)", "MLD-SQ-4", 169, 35, cWaffleMould,
    { cavity_count: 4, material: "Cast aluminium, PTFE coated", cavity_shape: "square", plate_size_mm: "240x240" }, [machineIds.wp400, machineIds.dmp200], [240, 240, 30], 3000)
  await mould("belgian-waffle-mould-2", "Belgian Waffle Mould (2 cavities)", "MLD-BEL-2", 149, 3, cWaffleMould,
    { cavity_count: 2, material: "Cast iron", cavity_shape: "rectangular", plate_size_mm: "240x240" }, [machineIds.dmp200], [240, 240, 35], 4800)
  await mould("stick-waffle-mould-8", "Stick Waffle Mould (8 cavities)", "MLD-STICK-8", 179, 22, cWaffleMould,
    { cavity_count: 8, material: "Cast aluminium, PTFE coated", cavity_shape: "stick", plate_size_mm: "240x240" }, [machineIds.wp400], [240, 240, 30], 3100)
  await mould("pastry-shell-mould-12", "Pastry Shell Mould (12 cavities)", "MLD-SHELL-12", 129, 28, cPastryMould,
    { cavity_count: 12, material: "Cast aluminium", cavity_shape: "round shell", plate_size_mm: "240x240" }, [machineIds.dmp200], [240, 240, 25], 2400)
  await mould("chocolate-bar-mould-10", "Chocolate Bar Mould (10 cavities)", "MLD-CHOC-10", 99, 50, cPastryMould,
    { cavity_count: 10, material: "Polycarbonate", cavity_shape: "bar", plate_size_mm: "275x175" }, [machineIds.tm8], [275, 175, 25], 600)

  // ───────────── clients ─────────────
  const customerModule = container.resolve(Modules.CUSTOMER)
  const clientDefs = [
    { email: "camille@boulangerie-laurent.test", first_name: "Camille", last_name: "Laurent", company_name: "Boulangerie Laurent", phone: "+33 1 42 00 11 22", tags: ["vip", "france"], preferred_currency: "eur", preferred_language: "fr" as const, addr: ADDRESSES.fr, login: true },
    { email: "youssef@patisserie-atlas.test", first_name: "Youssef", last_name: "Benali", company_name: "Patisserie Atlas", phone: "+212 522 00 11 22", tags: ["morocco", "wholesale"], preferred_currency: "mad", preferred_language: "fr" as const, addr: ADDRESSES.ma, login: true },
    { email: "lucia@dulces-martin.test", first_name: "Lucia", last_name: "Martin", company_name: "Dulces Martin", phone: "+34 91 000 11 22", tags: ["spain"], preferred_currency: "eur", preferred_language: "es" as const, addr: ADDRESSES.es, login: true },
    { email: "dana@whitfield-sweets.test", first_name: "Dana", last_name: "Whitfield", company_name: "Whitfield Sweets", phone: "+1 212 555 0100", tags: ["usa"], preferred_currency: "usd", preferred_language: "en" as const, addr: ADDRESSES.us, login: true },
    { email: "noah@recordonly.test", first_name: "Noah", last_name: "Record", company_name: "Walk-in Customer", phone: undefined, tags: ["no-login"], preferred_currency: "eur", preferred_language: "en" as const, addr: ADDRESSES.fr, login: false },
  ]
  const clientCtx: Record<string, AuthContext> = {}
  for (const c of clientDefs) {
    let [customer] = await customerModule.listCustomers({ email: c.email }, { take: 1 })
    if (!customer) {
      const created = await clients.create({
        email: c.email, first_name: c.first_name, last_name: c.last_name, company_name: c.company_name, phone: c.phone,
        tags: c.tags, preferred_currency: c.preferred_currency, preferred_language: c.preferred_language,
        ...(c.login ? { password: PASSWORD } : {}),
      })
      customer = (await customerModule.listCustomers({ id: created.id }))[0]
      await customerModule.createCustomerAddresses({
        customer_id: customer.id, ...c.addr, is_default_shipping: true, is_default_billing: true,
      })
      log(`created client ${c.email}`)
    }
    clientCtx[c.email] = {
      actorId: customer.id, actorType: "customer", role: "client", authIdentityId: "seed", email: c.email,
    }
  }

  // ───────────── sample orders (only on first run) ─────────────
  const [anyOrder] = await gn.listOrderRecords({}, { take: 1 })
  if (!anyOrder) {
    const { items: list } = await products.list({ page: 1, limit: 100, sort: "created_at", order: "desc" } as never, { role: "admin" } as AuthContext)
    const variant = (sku: string) => {
      for (const p of list) for (const v of p.variants) if (v.sku === sku) return v.id
      throw new Error(`Seed variant ${sku} not found`)
    }
    const flow: Record<string, OrderStatus[]> = {
      pending: [],
      confirmed: ["confirmed"],
      processing: ["confirmed", "processing"],
      shipped: ["confirmed", "processing", "shipped"],
      delivered: ["confirmed", "processing", "shipped", "delivered"],
      cancelled: ["cancelled"],
      refunded: ["confirmed", "refunded"],
    }
    const plan: { client: string; ago: number; final: keyof typeof flow; items: [string, number][]; cur?: string }[] = [
      { client: "camille@boulangerie-laurent.test", ago: 28, final: "delivered", items: [["WP-400-230", 2], ["MLD-HEART-6", 4]] },
      { client: "youssef@patisserie-atlas.test", ago: 26, final: "delivered", items: [["CST-60", 1], ["MLD-SHELL-12", 2]], cur: "mad" },
      { client: "lucia@dulces-martin.test", ago: 21, final: "delivered", items: [["DMP-200", 1], ["MLD-SQ-4", 2]] },
      { client: "dana@whitfield-sweets.test", ago: 18, final: "shipped", items: [["CP-50", 1], ["MLD-CHOC-10", 5]], cur: "usd" },
      { client: "camille@boulangerie-laurent.test", ago: 14, final: "delivered", items: [["MLD-STICK-8", 3], ["MLD-SQ-4", 3]] },
      { client: "youssef@patisserie-atlas.test", ago: 11, final: "processing", items: [["WP-400-400", 1], ["MLD-HEART-6", 2]], cur: "mad" },
      { client: "lucia@dulces-martin.test", ago: 9, final: "confirmed", items: [["TM-8", 1]] },
      { client: "camille@boulangerie-laurent.test", ago: 7, final: "cancelled", items: [["ACS-90", 1]] },
      { client: "dana@whitfield-sweets.test", ago: 5, final: "refunded", items: [["MLD-BEL-2", 1]], cur: "usd" },
      { client: "lucia@dulces-martin.test", ago: 3, final: "pending", items: [["CST-60", 2], ["MLD-SHELL-12", 3]] },
      { client: "youssef@patisserie-atlas.test", ago: 2, final: "pending", items: [["CP-50-HA", 1]], cur: "mad" },
      { client: "camille@boulangerie-laurent.test", ago: 1, final: "confirmed", items: [["DMP-200", 2], ["MLD-HEART-6", 2]] },
      { client: "noah@recordonly.test", ago: 0, final: "pending", items: [["TM-8", 1], ["MLD-CHOC-10", 2]] },
    ]
    const staff: AuthContext = { actorId: "seed", actorType: "user", role: "admin", authIdentityId: "seed", email: ADMIN_EMAIL }
    for (const o of plan) {
      const ctx = clientCtx[o.client]
      const addr = clientDefs.find((c) => c.email === o.client)?.addr as never
      const created = await orders.create(ctx, {
        items: o.items.map(([sku, quantity]) => ({ variant_id: variant(sku), quantity })),
        shipping_address: addr, currency: o.cur,
      })
      const placed = new Date(Date.now() - o.ago * 86_400_000 - Math.floor(Math.random() * 6 * 3_600_000))
      const [rec] = await gn.listOrderRecords({ order_id: created.id })
      await gn.updateOrderRecords({ id: rec.id, placed_at: placed })
      for (const to of flow[o.final]) {
        await transitionOrderStatusWorkflow(container).run({
          input: {
            order_id: created.id, to_status: to, actor_id: staff.actorId, actor_role: staff.role,
            note: `Seed: moved to ${to}`,
            ...(to === "shipped" ? { tracking_number: `GN${Math.floor(100000 + Math.random() * 899999)}MA`, carrier: "DHL Freight" } : {}),
          },
        })
      }
    }
    log(`created ${plan.length} sample orders`)
  }

  log("done")
  log(`admin  : ${ADMIN_EMAIL} / ${PASSWORD}`)
  log(`staff  : ${STAFF_EMAIL} / ${PASSWORD}`)
  log(`client : camille@boulangerie-laurent.test / ${PASSWORD}`)
}
