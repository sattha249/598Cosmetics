import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/db.js'
import { ADMIN, setupApi } from './helpers.js'

let api: Awaited<ReturnType<typeof setupApi>>
beforeAll(async () => {
  api = await setupApi()
})

describe('health', () => {
  it('answers without a login and without the database', async () => {
    const res = await request(api.app).get('/health')
    expect(res.status).toBe(200)
    expect(res.text).toBe('ok')
  })
})

describe('POST /api/auth/login', () => {
  it('returns a token and the user; email is not case-sensitive', async () => {
    const res = await request(api.app).post('/api/auth/login').send({ email: ' Admin@Test.Local ', password: ADMIN.password })
    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      token: expect.any(String),
      user: { id: api.admin.id, name: ADMIN.name, email: ADMIN.email },
    })
    const row = await prisma.adminUser.findUniqueOrThrow({ where: { id: api.admin.id } })
    expect(row.lastLoginAt).toBeInstanceOf(Date)
  })

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    for (const body of [
      { email: ADMIN.email, password: 'wrong-password' },
      { email: 'nobody@test.local', password: ADMIN.password },
    ]) {
      const res = await request(api.app).post('/api/auth/login').send(body)
      expect(res.status).toBe(401)
      expect(res.body).toEqual({ error: { code: 'UNAUTHORIZED', message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' } })
    }
  })

  it('rejects a malformed body with field errors', async () => {
    const res = await request(api.app).post('/api/auth/login').send({ email: 'not-an-email' })
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(Object.keys(res.body.error.fields)).toEqual(expect.arrayContaining(['email', 'password']))
  })

  it('locks out an IP after 10 failed attempts', async () => {
    const app = createApp() // fresh limiter
    for (let i = 0; i < 10; i++) {
      await request(app).post('/api/auth/login').send({ email: ADMIN.email, password: 'nope' }).expect(401)
    }
    const res = await request(app).post('/api/auth/login').send({ email: ADMIN.email, password: ADMIN.password })
    expect(res.status).toBe(429)
    expect(res.body.error.code).toBe('TOO_MANY_REQUESTS')
  })
})

describe('protected routes', () => {
  it('need a bearer token', async () => {
    const res = await request(api.app).get('/api/products')
    expect(res.status).toBe(401)
    expect(res.body).toEqual({ error: { code: 'UNAUTHORIZED', message: 'กรุณาเข้าสู่ระบบ' } })
  })

  it('reject a forged token', async () => {
    const res = await request(api.app).get('/api/products').set('Authorization', 'Bearer abc.def.ghi')
    expect(res.status).toBe(401)
  })

  it('GET /api/auth/me returns the signed-in user', async () => {
    const res = await api.get('/api/auth/me')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ user: { id: api.admin.id, name: ADMIN.name, email: ADMIN.email } })
  })

  it('stop working once the admin is deactivated', async () => {
    await prisma.adminUser.update({ where: { id: api.admin.id }, data: { isActive: false } })
    try {
      expect((await api.get('/api/auth/me')).status).toBe(401)
    } finally {
      await prisma.adminUser.update({ where: { id: api.admin.id }, data: { isActive: true } })
    }
  })

  it('send no-store and allow the configured frontend origin', async () => {
    const res = await api.get('/api/auth/me').set('Origin', 'http://localhost:5199')
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5199')
  })

  it('unknown API paths are 404 in the error format', async () => {
    const res = await api.get('/api/nope')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })
})
