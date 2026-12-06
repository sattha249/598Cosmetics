# Backend — 598 API

Express 5 + Prisma 7 (PostgreSQL). วิธีรันในเครื่องและขึ้นออนไลน์อยู่ใน [README หลัก](../README.md)

```
src/
  contract.ts      # รูปแบบ request/response ทุกเส้น (frontend ใช้ไฟล์นี้ด้วย)
  app.ts           # ประกอบ routes, middleware
  index.ts         # เปิดเซิร์ฟเวอร์
  env.ts           # ตรวจค่า env ตอนเริ่ม
  routes/          # auth, products, brands, uploads, orders, customers, reports
  lib/             # analytics (สูตรรายงาน), time (เวลาไทย), mappers (DB → JSON), auth, errors
  services/        # storage: Cloudinary หรือดิสก์ในเครื่อง (dev)
prisma/
  schema.prisma    # ตาราง
  migrations/      # SQL ที่ใช้จริง (มี CHECK constraint เพิ่มท้ายไฟล์)
  seed.ts          # สร้าง/รีเซ็ตบัญชี admin
  seed-demo.ts     # ข้อมูลตัวอย่าง — ฐานข้อมูลในเครื่องเท่านั้น
scripts/local-db.ts  # PGlite สำหรับพัฒนา
test/              # vitest + supertest กับ Postgres ในหน่วยความจำ
```

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run dev` | API แบบ reload อัตโนมัติ |
| `npm test` | ทดสอบทั้งหมด |
| `npm run typecheck` | ตรวจ type (รวม test และ seed) |
| `npm run build` / `npm start` | build เป็น `dist/` / รันจาก `dist/` |
| `npm run db:local` | เปิด PGlite ที่พอร์ต 5433 |
| `npm run db:migrate` | ใช้ migration กับ `DATABASE_URL` |
| `npm run db:seed` | สร้างหรือรีเซ็ต admin จาก `ADMIN_EMAIL` / `ADMIN_PASSWORD` |
| `npm run db:demo` | ล้างข้อมูลสินค้า/การขายแล้วใส่ข้อมูลตัวอย่าง (ในเครื่องเท่านั้น) |

แก้ schema: แก้ `prisma/schema.prisma` แล้วสร้าง migration ใหม่ด้วย
`npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script -o prisma/migrations/<ลำดับ>_<ชื่อ>/migration.sql`
(PGlite ไม่มี shadow database จึงใช้ `migrate dev` ไม่ได้) แล้ว `npm run db:migrate`
