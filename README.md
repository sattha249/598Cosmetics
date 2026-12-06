# 598Cosmetics — ระบบหลังบ้าน (Admin)

ระบบหลังบ้านสำหรับร้านขายของออนไลน์: กระเป๋าแบรนด์เนมมือสอง, เครื่องสำอาง และสินค้าอื่น ๆ

> สถานะ: prototype — frontend ใช้ mock data อยู่ ยังไม่ได้ต่อ backend

## โครงสร้าง

```
.
├── frontend/   # หน้าเว็บ admin (React + Vite + TypeScript + Tailwind)
├── backend/    # API + ฐานข้อมูล (Express + Prisma + PostgreSQL) — ยังไม่เริ่ม
└── docs/       # เอกสารออกแบบ (schema, กฎการทำงาน)
```

เอกสารออกแบบ: [docs/superpowers/specs/2026-12-05-admin-backoffice-design.md](docs/superpowers/specs/2026-12-05-admin-backoffice-design.md)

## เริ่มใช้งาน (frontend)

ใช้ Node 24 (กำหนดไว้ใน `.node-version`)

```bash
fnm use
cd frontend
npm install
npm run dev      # เปิด http://localhost:5173
```

โหมดพัฒนายังไม่มี backend — login ด้วยอีเมลใดก็ได้ และรหัสผ่านอย่างน้อย 4 ตัวอักษร
