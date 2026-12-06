/**
 * Where product images live.
 * - Cloudinary when CLOUDINARY_URL is set (required in production).
 * - Otherwise, in development and tests, files in UPLOAD_DIR served at /uploads.
 */
import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { v2 as cloudinary } from 'cloudinary'
import type { UploadedImage } from '../contract.js'
import { env, isProduction } from '../env.js'
import { HttpError } from '../lib/errors.js'

export type ImageKind = 'jpg' | 'png' | 'webp' | 'avif'

export interface Storage {
  readonly kind: 'cloudinary' | 'local' | 'none'
  /** Set for local storage: the folder to serve at /uploads */
  readonly localDir?: string
  save(data: Buffer, kind: ImageKind): Promise<UploadedImage>
  remove(publicId: string): Promise<void>
}

/** Recognise an image by its first bytes, not by the name or type the browser sent */
export function sniffImage(b: Buffer): ImageKind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp'
  if (b.length >= 12 && b.toString('latin1', 4, 8) === 'ftyp' && ['avif', 'avis'].includes(b.toString('latin1', 8, 12)))
    return 'avif'
  return null
}

function cloudinaryStorage(url: string): Storage {
  const u = new URL(url)
  cloudinary.config({
    cloud_name: u.hostname,
    api_key: decodeURIComponent(u.username),
    api_secret: decodeURIComponent(u.password),
    secure: true,
  })
  return {
    kind: 'cloudinary',
    save(data) {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: env.CLOUDINARY_FOLDER,
            resource_type: 'image',
            // keep originals reasonable: at most 2000px on the long side
            transformation: [{ width: 2000, height: 2000, crop: 'limit' }],
          },
          (err, result) => {
            if (err || !result) return reject(err ?? new Error('Cloudinary upload failed'))
            resolve({ url: result.secure_url, publicId: result.public_id })
          },
        )
        stream.end(data)
      })
    },
    async remove(publicId) {
      if (publicId.startsWith('local/')) return
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true })
    },
  }
}

const LOCAL_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp|avif)$/

export function diskStorage(dir: string): Storage {
  const root = path.resolve(dir)
  return {
    kind: 'local',
    localDir: root,
    async save(data, kind) {
      await mkdir(root, { recursive: true })
      const name = `${randomUUID()}.${kind}`
      await writeFile(path.join(root, name), data)
      return { url: `/uploads/${name}`, publicId: `local/${name}` }
    },
    async remove(publicId) {
      const name = publicId.replace(/^local\//, '')
      if (!publicId.startsWith('local/') || !LOCAL_NAME.test(name)) return
      await unlink(path.join(root, name)).catch((e: NodeJS.ErrnoException) => {
        if (e.code !== 'ENOENT') throw e
      })
    },
  }
}

const unavailable: Storage = {
  kind: 'none',
  async save() {
    throw new HttpError(503, 'UNAVAILABLE', 'ยังไม่ได้ตั้งค่าที่เก็บรูปภาพ (CLOUDINARY_URL)')
  },
  async remove() {},
}

export function createStorage(): Storage {
  if (env.CLOUDINARY_URL) return cloudinaryStorage(env.CLOUDINARY_URL)
  // the server's disk is wiped on every deploy, so never keep images there in production
  if (isProduction) return unavailable
  return diskStorage(env.UPLOAD_DIR)
}
