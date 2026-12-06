import cors from 'cors'
import express from 'express'
import { env } from './env.js'
import { requireAuth } from './lib/auth.js'
import { apiNotFound, errorHandler } from './lib/errors.js'
import './lib/validate.js'
import { authRouter } from './routes/auth.js'
import { brandsRouter } from './routes/brands.js'
import { customersRouter } from './routes/customers.js'
import { ordersRouter } from './routes/orders.js'
import { productsRouter } from './routes/products.js'
import { reportsRouter } from './routes/reports.js'
import { uploadsRouter } from './routes/uploads.js'
import { createStorage, type Storage } from './services/storage.js'

export function createApp({ storage = createStorage() }: { storage?: Storage } = {}) {
  const app = express()
  app.disable('x-powered-by')
  if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY)

  // For the uptime pinger that keeps the free server awake. Must not touch the database.
  app.get('/health', (_req, res) => {
    res.type('text/plain').send('ok')
  })

  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Referrer-Policy', 'no-referrer')
    next()
  })

  // Dev only: uploaded images on local disk
  if (storage.localDir) {
    app.use('/uploads', express.static(storage.localDir, { maxAge: '30d', immutable: true, fallthrough: false }))
  }

  const api = express.Router()
  if (env.CORS_ORIGIN.length) api.use(cors({ origin: env.CORS_ORIGIN, maxAge: 86_400 }))
  api.use(express.json({ limit: '1mb' }))
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  api.use('/auth', authRouter())
  // everything below needs a signed-in admin
  api.use(requireAuth)
  api.use('/products', productsRouter(storage))
  api.use('/brands', brandsRouter())
  api.use('/uploads', uploadsRouter(storage))
  api.use('/orders', ordersRouter())
  api.use('/customers', customersRouter())
  api.use(reportsRouter())
  api.use(apiNotFound)

  app.use('/api', api)
  app.use(errorHandler)
  return app
}
