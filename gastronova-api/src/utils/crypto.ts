import { createHash, randomBytes, randomUUID } from "crypto"

export const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex")
export const randomToken = (bytes = 32): string => randomBytes(bytes).toString("base64url")
export const uuid = (): string => randomUUID()
