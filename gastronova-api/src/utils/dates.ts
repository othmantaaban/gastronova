/** Parse an ISO date/datetime; date-only strings become the start (or end) of that UTC day. */
export function boundary(value: string, kind: "start" | "end"): Date {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
  const d = new Date(dateOnly ? `${value}T${kind === "start" ? "00:00:00.000" : "23:59:59.999"}Z` : value)
  return d
}

export const addDays = (d: Date, days: number): Date => new Date(d.getTime() + days * 86_400_000)
