import type { ErrorRequestHandler, RequestHandler } from 'express'
import { MulterError } from 'multer'
import { ZodError } from 'zod'
import type { ApiErrorBody } from '../contract.js'
import { Prisma } from '../generated/prisma/client.js'

type Code = ApiErrorBody['error']['code']

export class HttpError extends Error {
  readonly status: number
  readonly code: Code
  readonly fields?: Record<string, string>

  constructor(status: number, code: Code, message: string, fields?: Record<string, string>) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export const notFound = (message = 'ไม่พบข้อมูล') => new HttpError(404, 'NOT_FOUND', message)
export const unauthorized = (message = 'กรุณาเข้าสู่ระบบ') => new HttpError(401, 'UNAUTHORIZED', message)
export const conflict = (message: string) => new HttpError(409, 'CONFLICT', message)
export const badRequest = (message: string) => new HttpError(400, 'VALIDATION_ERROR', message)

function fromZod(err: ZodError): HttpError {
  const fields: Record<string, string> = {}
  for (const issue of err.issues) {
    const path = issue.path.join('.') || '_'
    fields[path] ??= issue.message
  }
  const first = err.issues[0]
  const where = first?.path.length ? ` (${first.path.join('.')})` : ''
  return new HttpError(400, 'VALIDATION_ERROR', `ข้อมูลไม่ถูกต้อง${where}: ${first?.message ?? ''}`.trim(), fields)
}

function toHttpError(err: unknown): HttpError | null {
  if (err instanceof HttpError) return err
  if (err instanceof ZodError) return fromZod(err)
  if (err instanceof MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') return new HttpError(413, 'PAYLOAD_TOO_LARGE', 'ไฟล์ใหญ่เกิน 5 MB')
    return new HttpError(400, 'VALIDATION_ERROR', 'อัปโหลดได้ครั้งละ 1 ไฟล์ ในช่อง "file"')
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return conflict('ข้อมูลนี้มีอยู่แล้ว')
    if (err.code === 'P2025') return notFound()
  }
  // body-parser errors carry a status and a type
  const e = err as { type?: string; status?: number }
  if (e?.type === 'entity.parse.failed') return new HttpError(400, 'VALIDATION_ERROR', 'รูปแบบ JSON ไม่ถูกต้อง')
  if (e?.type === 'entity.too.large') return new HttpError(413, 'PAYLOAD_TOO_LARGE', 'ข้อมูลที่ส่งมาใหญ่เกินไป')
  return null
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const http = toHttpError(err)
  if (!http) console.error(`[${req.method} ${req.originalUrl}]`, err)
  const status = http?.status ?? 500
  const body: ApiErrorBody = {
    error: {
      code: http?.code ?? 'INTERNAL',
      message: http?.message ?? 'เกิดข้อผิดพลาดในระบบ ลองใหม่อีกครั้ง',
      ...(http?.fields ? { fields: http.fields } : {}),
    },
  }
  res.status(status).json(body)
}

export const apiNotFound: RequestHandler = (_req, _res, next) => next(notFound('ไม่พบ endpoint นี้'))
