# 598Cosmetics — ระบบหลังบ้าน (Admin)

ระบบหลังบ้านสำหรับร้านขายของออนไลน์: กระเป๋าแบรนด์เนมมือสอง, เครื่องสำอาง และสินค้าอื่น ๆ

> สถานะ: prototype — frontend เชื่อมกับ backend แล้ว

## โครงสร้าง

```
.
├── frontend/   # หน้าเว็บ admin (React + Vite + TypeScript + Tailwind)
├── backend/    # API (Express + Prisma + PostgreSQL)
└── docs/       # เอกสารออกแบบ (schema, กฎการทำงาน, รายการ API)
```

- เอกสารออกแบบ: [docs/superpowers/specs/2026-12-05-admin-backoffice-design.md](docs/superpowers/specs/2026-12-05-admin-backoffice-design.md)
- รูปแบบ request/response ของ API: [backend/src/contract.ts](backend/src/contract.ts) ใช้ร่วมกันทั้งสองฝั่ง

## เริ่มใช้งานในเครื่อง

ใช้ Node 24 (กำหนดไว้ใน `.node-version`) ไม่ต้องติดตั้ง PostgreSQL เพราะตอนพัฒนาใช้ PGlite (Postgres ที่รันใน Node)

ครั้งแรก:

```bash
fnm use
cd backend
npm install
cp .env.example .env        # แล้วใส่ JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run db:local            # เปิดฐานข้อมูลไว้ใน terminal นี้ (ข้อมูลเก็บใน backend/.pglite)
```

terminal ที่ 2:

```bash
cd backend
npm run db:migrate          # สร้างตาราง
npm run db:seed             # สร้างบัญชี admin จาก ADMIN_EMAIL / ADMIN_PASSWORD
npm run db:demo             # (ไม่บังคับ) ใส่ข้อมูลตัวอย่าง ใช้กับฐานข้อมูลในเครื่องเท่านั้น
npm run dev                 # API ที่ http://localhost:4000
```

terminal ที่ 3:

```bash
cd frontend
npm install
npm run dev -- --port 5199  # เปิด http://localhost:5199 (Vite ส่งต่อ /api ไปที่ backend ให้)
```

ทดสอบ: `cd backend && npm test` (ใช้ฐานข้อมูลชั่วคราวในหน่วยความจำ ไม่แตะข้อมูลใน `.pglite`)

## ขึ้นออนไลน์ (สรุป)

| ส่วน | ที่ | ค่าที่ต้องตั้ง |
|---|---|---|
| ฐานข้อมูล | Neon (Postgres) | — |
| backend | Render (Web Service, root `backend`) | build: `npm ci --include=dev && npm run build` (ต้องมี dev deps เพราะตั้ง NODE_ENV=production), start: `npm run db:migrate && npm start`, env: `NODE_ENV=production`, `DATABASE_URL`, `DATABASE_POOL_MAX=5`, `JWT_SECRET`, `CORS_ORIGIN=https://admin.<โดเมน>`, `CLOUDINARY_URL`, `TRUST_PROXY=1` |
| frontend | Cloudflare Pages (root `frontend`) | build: `npm run build`, output: `dist`, env: `VITE_API_URL=https://api.<โดเมน>` |
| กันหลับ | cron-job.org | เรียก `https://api.<โดเมน>/health` ทุก 10 นาที |

สร้าง admin บน production: รัน `npm run db:seed` ครั้งเดียว โดยตั้ง `DATABASE_URL` ของ Neon และ `ADMIN_*` ไว้ในเครื่อง (`db:demo` จะไม่ยอมรันกับฐานข้อมูลที่ไม่ได้อยู่ในเครื่อง)
