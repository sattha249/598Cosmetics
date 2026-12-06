import { Router } from 'express'
import multer from 'multer'
import type { UploadedImage } from '../contract.js'
import { badRequest } from '../lib/errors.js'
import { MAX_IMAGE_BYTES } from '../lib/rules.js'
import { sniffImage, type Storage } from '../services/storage.js'

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } })

export function uploadsRouter(storage: Storage) {
  const router = Router()

  /** multipart/form-data with the image in field "file" → { url, publicId } */
  router.post('/images', upload.single('file'), async (req, res) => {
    if (!req.file) throw badRequest('กรุณาแนบไฟล์รูปในช่อง "file"')
    const kind = sniffImage(req.file.buffer)
    if (!kind) throw badRequest('รองรับเฉพาะไฟล์รูป JPG, PNG, WebP หรือ AVIF')
    res.status(201).json((await storage.save(req.file.buffer, kind)) satisfies UploadedImage)
  })

  return router
}
