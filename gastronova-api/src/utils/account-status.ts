export type AccountStatus = "active" | "inactive"

type Metadata = Record<string, unknown> | null | undefined

export function statusFromMetadata(metadata: Metadata): AccountStatus {
  return metadata?.status === "inactive" ? "inactive" : "active"
}

export function isAccountActive(metadata: Metadata): boolean {
  return statusFromMetadata(metadata) === "active"
}
