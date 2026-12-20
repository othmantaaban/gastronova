import type { RequestHandler } from "express"

export interface MulterFile {
  fieldname: string
  originalname: string
  encoding: string
  mimetype: string
  size: number
  buffer: Buffer
}

type FileFilterCallback = (error: Error | null, acceptFile: boolean) => void

interface MulterOptions {
  storage?: unknown
  limits?: { fileSize?: number; files?: number }
  fileFilter?: (req: unknown, file: MulterFile, callback: FileFilterCallback) => void
}

interface Multer {
  single(fieldname: string): RequestHandler
}

declare function multer(options?: MulterOptions): Multer

declare namespace multer {
  function memoryStorage(): unknown
}

export default multer
