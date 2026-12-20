import { env } from "./env"
import { round2 } from "../utils/money"

/**
 * Static EUR-relative rates used ONLY for shipping/free-shipping thresholds so they scale across
 * the supported currencies. Product prices are stored per currency in Medusa's pricing module,
 * so no FX conversion is applied to catalogue prices. Replace with an FX service if needed.
 */
export const CURRENCY_RATES: Readonly<Record<string, number>> = { eur: 1, usd: 1.08, mad: 10.8 }

export function rateOf(currency: string): number {
  return CURRENCY_RATES[currency.toLowerCase()] ?? 1
}

export function calculateShipping(currency: string, subtotal: number): number {
  const r = rateOf(currency)
  if (subtotal >= env.FREE_SHIPPING_THRESHOLD * r) return 0
  return round2(env.SHIPPING_FLAT_RATE * r)
}

export const SUPPORTED_CURRENCIES = Object.keys(CURRENCY_RATES)
