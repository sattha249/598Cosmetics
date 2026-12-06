# 598Cosmetics Admin — เอกสารออกแบบ (ระบบหลังบ้าน + Database Schema)

วันที่: 2026-12-05 · สถานะ: approved (พร้อมแก้ตามคำตอบผู้ใช้ 2026-12-05)

## 1. ทำไมต้องทำ

ทำระบบหลังบ้าน (admin) ของร้านขายของออนไลน์ที่ขายกระเป๋าแบรนด์เนมมือสอง, เครื่องสำอาง และสินค้าอื่น ๆ
เพื่อใช้เป็น **prototype เปิดโชว์ธนาคาร** ประกอบการยื่นเรื่อง เจ้าของร้านเป็นคนเปิดโชว์เอง (ธนาคารไม่ได้เข้าใช้เอง)
อนาคตอาจใช้ขายจริง จึงควรวางโครงให้ต่อยอดได้ แต่ตอนนี้ **ไม่ต้องเล่นใหญ่**

## 2. เป้าหมาย / ไม่ใช่เป้าหมาย / สิ่งที่ถือว่าล้มเหลว

**เป้าหมาย**
- หลังบ้านที่ต้อง login ก่อนเข้า: เพิ่ม/แก้/ลบสินค้า (พร้อมรูปหลัก + รูปเพิ่มเติม), ดูข้อมูลการขาย (อ่านอย่างเดียว), ดูลูกค้า, ดูรายงานการขาย
- ข้อมูลการขายเก็บใน `orders` + `order_items` — เจ้าของร้านใส่ข้อมูลยอดขายจริงของร้านลง DB โดยตรง (SQL / Prisma Studio / script)
- หน้าตาทันสมัย ไม่ใช่ template สำเร็จรูป, desktop-first แต่มือถือต้องใช้ได้ดี
- ขึ้นออนไลน์ฟรีบนโดเมนของตัวเอง เปิดเมื่อไหร่ก็ไม่ต้องรอ server ตื่น

**ไม่ใช่เป้าหมาย (รอบนี้)**
- หน้าร้าน / ส่วนที่คนนอกเห็น
- **หน้าลงออเดอร์/แก้ไขออเดอร์ (hold ไว้)** — รอบนี้มีแค่หน้าดูข้อมูลการขาย
- **ส่วนลด** — ยังไม่มีทั้งใน schema และรายงาน
- ระบบรับชำระเงินออนไลน์, เชื่อมขนส่ง, export รายงาน
- แยกสิทธิ์ผู้ใช้ (ทุก admin สิทธิ์เท่ากัน)
- ประวัติการเคลื่อนไหวสต็อก (stock ledger), ระบบ lot หลายล็อตต่อสินค้า
- import script (เจ้าของร้านใส่ข้อมูลการขายเอง)
- import สินค้าทีละหลายชิ้น (bulk) — รอบนี้เพิ่มสินค้าผ่านฟอร์มทีละชิ้น
**ถือว่าล้มเหลว ถ้า**
- เปิดโชว์แล้วต้องรอ server ตื่น หรือรูปสินค้าหาย
- ตัวเลขในรายงานไม่ตรงกับข้อมูลออเดอร์ (รายงานต้องคำนวณจากข้อมูลจริงใน DB เสมอ)
- import ซ้ำแล้วยอดขายเบิ้ล

## 3. ข้อจำกัด

- Hosting ฟรีทั้งหมด จ่ายแค่ค่าโดเมน
- Node.js 24 (กำหนดใน `.node-version`)
- Repo เดียว แยก `frontend/` และ `backend/`
- เวลาในรายงานใช้ timezone `Asia/Bangkok`, สกุลเงิน THB อย่างเดียว

## 4. ทางเลือกที่พิจารณา

**Stack (ผู้ใช้เลือกแล้ว: Express)**

| ทาง | Backend / Hosting | ข้อดี | ข้อเสีย |
|---|---|---|---|
| Hono + Cloudflare Workers | serverless | ไม่มี cold start | จำกัด CPU 10ms/request, ไม่ใช่ Node server ปกติ |
| **Express + Render** ✅ | Node server | ตัวอย่างเยอะ, ย้ายไป VPS/แพ็กเกจเสียเงินง่าย | free tier หลับหลัง 15 นาที → แก้ด้วย keep-alive ping |
| FastAPI + Render | Python | ถ้าถนัด Python | หลับเหมือนกัน + 2 ภาษา |

**วิธีเก็บข้อมูลเฉพาะหมวดสินค้า (my call)**

| ทาง | ข้อดี | ข้อเสีย |
|---|---|---|
| **ตารางหลัก `products` + ตารางลูก 1:1 (`bag_details`, `cosmetic_details`)** ✅ | column มี type จริง, query/filter ได้ตรง (เช่น ใกล้หมดอายุ, เกรดสภาพ) | เพิ่มหมวดที่มีฟิลด์พิเศษ = เพิ่มตาราง |
| `products` + column `attributes JSONB` | ยืดหยุ่นที่สุด | DB ไม่ตรวจ type, query วันหมดอายุยุ่งกว่า |
| ตารางเดียว column รวมทุกหมวด (nullable) | ง่ายสุด | column รก, หลายฟิลด์ไม่มีความหมายกับหลายหมวด |

เลือกทางแรกเพราะฟิลด์สำคัญของแต่ละหมวด (เกรดกระเป๋า, วันหมดอายุเครื่องสำอาง) ต้องใช้กรองและแสดงใน dashboard

## 5. สถาปัตยกรรม

| ส่วน | เลือก |
|---|---|
| Frontend | React + Vite + TypeScript + Tailwind CSS + Radix primitives (ผ่าน shadcn/ui แล้วปรับหน้าตาเอง), React Router, TanStack Query, react-hook-form + zod, Recharts |
| Backend | Express + TypeScript |
| ORM | Prisma (มี migration + Prisma Studio ไว้ดูข้อมูล) |
| Database | PostgreSQL บน Neon (free) |
| รูปสินค้า | Cloudinary (free, ไม่ต้องผูกบัตร) — ห้ามเก็บรูปบน disk ของ Render เพราะหายเมื่อ restart |
| Auth | email + password (bcrypt), JWT ส่งใน header `Authorization: Bearer` (frontend เก็บ token ใน localStorage) |
| Hosting | Frontend → Cloudflare Pages (`admin.<domain>`), Backend → Render free (`api.<domain>`) |
| Keep-alive | cron-job.org เรียก `GET /health` ทุก 10 นาที — route นี้ **ห้ามแตะ DB** (ไม่งั้น Neon ไม่ได้พักและกินโควตา) |

**ทำไมใช้ Bearer token แทน cookie (my call):** ช่วงที่ยังไม่ได้ผูกโดเมน frontend อยู่ที่ `*.pages.dev` และ backend อยู่ที่ `*.onrender.com` ซึ่ง browser นับเป็นคนละเว็บ → cookie login ไม่ถูกส่ง (Safari เข้มที่สุด) ส่วน Bearer token ใช้ได้ทุกโดเมน แลกกับความเสี่ยง XSS ที่สูงกว่า cookie ซึ่งยอมรับได้สำหรับ prototype — ถ้าขายจริงค่อยย้ายเป็น httpOnly cookie บนโดเมนเดียวกัน
- token อายุ 7 วัน ไม่มี refresh token; หมดอายุแล้ว login ใหม่
- CORS รับเฉพาะ origin ของหน้า admin (ตั้งผ่าน env)

**อุปกรณ์ (ผู้ใช้กำหนด):** desktop-first แต่มือถือต้องดีด้วย — ตารางบน desktop กลายเป็นการ์ดบนมือถือ, เมนูมือถือเป็น bottom tab bar

**ทำไมเปลี่ยนจาก Ant Design เป็น Tailwind + Radix (my call):** ผู้ใช้ต้องการหน้าตาที่ไม่เหมือน template สำเร็จรูป และมือถือต้องดี — Ant Design หน้าตาจำง่ายว่าเป็น AntD และตารางบนมือถือใช้ยาก ส่วน Tailwind + Radix คุมหน้าตาได้ทั้งหมด

**ข้อมูลระหว่างพัฒนา:** frontend เรียก backend จริงแล้ว ข้อมูลตัวอย่างสำหรับพัฒนาอยู่ที่ `backend/prisma/demo-data.ts` ใส่ได้เฉพาะฐานข้อมูลในเครื่องด้วย `npm run db:demo` ไม่ใช่ข้อมูลที่ใช้โชว์

## 6. หน้าจอ

1. **Login**
2. **Dashboard** — ยอดขายวันนี้/เดือนนี้, จำนวนออเดอร์, มูลค่าสต็อก (ราคาทุน), สินค้าใกล้หมด, เครื่องสำอางใกล้หมดอายุ, ออเดอร์ล่าสุด
3. **สินค้า**
   - รายการ: รูป thumbnail, ค้นหาชื่อ/SKU, กรองหมวด/แบรนด์/สถานะ
   - เพิ่ม/แก้ไข: ฟิลด์ทั่วไป (ชื่อ, แบรนด์, รายละเอียด, ราคาขาย, ราคาทุน, จำนวน) + ส่วนเฉพาะหมวด + อัปโหลด **รูปหลัก 1 รูป และรูปเพิ่มเติม** (เรียงลำดับ/เปลี่ยนรูปหลักได้)
   - ลบ: ยืนยันก่อน แล้ว soft delete (ดูข้อ 8)
4. **ข้อมูลการขาย** (อ่านอย่างเดียว, ดึงจาก `orders` + `order_items`) — รายการออเดอร์ (ค้นหาเลขออเดอร์/ลูกค้า, กรองสถานะ/ช่องทาง/ช่วงวันที่), กดดูรายละเอียดสินค้าในออเดอร์ (ลูกค้าซื้อหลายชิ้น = หลายแถวใน `order_items`)
5. **ลูกค้า** — รายการ, เพิ่ม/แก้ไข, ประวัติการซื้อ
6. **รายงานการขาย** — เลือกช่วงวันที่, การ์ดสรุป (ยอดขาย, จำนวนออเดอร์, ค่าเฉลี่ยต่อออเดอร์, กำไรขั้นต้น), กราฟรายวัน/รายเดือน, ตารางแยกตามหมวด/แบรนด์/ช่องทาง, สินค้าขายดี

แบรนด์: เพิ่มได้จากในฟอร์มสินค้า (select ที่พิมพ์เพิ่มแบรนด์ใหม่ได้) ไม่ต้องมีหน้าแยก

## 7. Database Schema

### 7.1 ภาพรวม

```mermaid
erDiagram
  brands         ||--o{ products         : "has"
  products       ||--o| bag_details      : "has"
  products       ||--o| cosmetic_details : "has"
  products       ||--o{ product_images   : "has"
  products       |o--o{ order_items      : "sold as"
  customers      |o--o{ orders           : "places"
  orders         ||--|{ order_items      : "contains"
  import_batches |o--o{ orders           : "imported"
  admin_users    |o--o{ import_batches   : "runs"
```

หลักการ
- ทุกตารางมี `id` แบบ auto-increment (`int`), มี `created_at` / `updated_at` (`timestamptz`) เว้นแต่ระบุไว้
- เงินทั้งหมดเป็น `numeric(12,2)` หน่วยบาท
- ชื่อ column ใน DB เป็น snake_case (Prisma ใช้ `@map`)

### 7.2 Enums

| Enum | ค่า |
|---|---|
| `ProductType` | `BAG` กระเป๋า, `COSMETIC` เครื่องสำอาง, `OTHER` อื่น ๆ |
| `ProductStatus` | `ACTIVE` พร้อมขาย, `INACTIVE` พักขาย/ซ่อน |
| `BagCondition` | `N` ใหม่ ไม่เคยใช้, `S` สภาพเหมือนใหม่, `A` สภาพดีมาก, `AB` มีร่องรอยใช้งานเล็กน้อย, `B` มีร่องรอยชัดเจน, `C` ร่องรอยมาก/มีตำหนิ |
| `BagIncludedItem` | `BOX`, `DUST_BAG`, `RECEIPT`, `AUTH_CARD`, `STRAP`, `LOCK_KEY`, `CERTIFICATE` (ใบตรวจแท้), `OTHER` |
| `SalesChannel` | `INSTAGRAM`, `FACEBOOK`, `LINE`, `TIKTOK`, `SHOPEE`, `LAZADA`, `WALK_IN`, `OTHER` |
| `OrderStatus` | `PENDING` รอชำระ, `PAID` ชำระแล้ว, `SHIPPED` จัดส่งแล้ว, `COMPLETED` สำเร็จ, `CANCELLED` ยกเลิก |
| `PaymentMethod` | `BANK_TRANSFER`, `PROMPTPAY`, `CREDIT_CARD`, `COD`, `CASH`, `OTHER` |
| `OrderSource` | `MANUAL` ลงผ่านหน้าเว็บ, `IMPORT` มาจาก script |

### 7.3 ตาราง

#### `admin_users` — ผู้ใช้หลังบ้าน
| column | type | หมายเหตุ |
|---|---|---|
| id | int PK | |
| email | text, unique | ใช้ login |
| password_hash | text | bcrypt |
| name | text | |
| is_active | bool, default true | ปิดบัญชีแทนการลบ |
| last_login_at | timestamptz, null | |

#### `brands` — แบรนด์ (ใช้ร่วมทุกหมวด)
| column | type | หมายเหตุ |
|---|---|---|
| id | int PK | |
| name | text, unique | เช่น Chanel, Louis Vuitton, Dior |

#### `products` — สินค้า (ข้อมูลร่วมทุกหมวด)
| column | type | หมายเหตุ |
|---|---|---|
| id | int PK | |
| sku | text, unique | รหัสสินค้า เช่น `BAG-00012` (ระบบสร้างให้ แก้เองได้) |
| type | ProductType | กำหนดว่ามีตารางลูกไหน; แก้ไม่ได้หลังสร้าง |
| name | text | |
| brand_id | int FK → brands, null | |
| description | text, null | รายละเอียดสินค้า |
| price | numeric(12,2) | ราคาขาย |
| cost_price | numeric(12,2), null | ราคาทุน (ใช้คิดกำไร + มูลค่าสต็อก) |
| quantity | int, default 1, CHECK ≥ 0 | จำนวนคงเหลือ; กระเป๋ามือสอง = 1 ชิ้น |
| status | ProductStatus, default ACTIVE | |
| deleted_at | timestamptz, null | soft delete |

index: `(type, status)`, `brand_id`

#### `bag_details` — ข้อมูลเฉพาะกระเป๋า (1:1 กับ products ที่ type = BAG)
| column | type | หมายเหตุ |
|---|---|---|
| product_id | int PK, FK → products (cascade) | |
| model | text, null | รุ่น เช่น Classic Flap Medium |
| condition_grade | BagCondition | |
| condition_note | text, null | รายละเอียดตำหนิ |
| serial_no | text, null | serial / date code / microchip |
| color | text, null | |
| material | text, null | เช่น Caviar, Lambskin, Canvas |
| size | text, null | ขนาด เช่น 25 cm หรือ 25×15×7 cm |
| production_year | int, null | |
| included_items | BagIncludedItem[], default {} | อุปกรณ์ที่ได้มา |
| authentication_note | text, null | ตรวจแท้โดยใคร / เลขใบรับรอง |

#### `cosmetic_details` — ข้อมูลเฉพาะเครื่องสำอาง (1:1 กับ products ที่ type = COSMETIC)
| column | type | หมายเหตุ |
|---|---|---|
| product_id | int PK, FK → products (cascade) | |
| size_label | text, null | ปริมาณ เช่น 30 ml, 3.5 g |
| shade | text, null | เฉดสี |
| lot_no | text, null | ล็อตปัจจุบัน |
| manufactured_at | date, null | |
| expires_at | date, null | วันหมดอายุ (index ไว้ทำ "ใกล้หมดอายุ") |
| fda_notification_no | text, null | เลขที่ใบรับจดแจ้ง อย. |

สินค้า type = OTHER ไม่มีตารางลูก

#### `product_images` — รูปสินค้า
| column | type | หมายเหตุ |
|---|---|---|
| id | int PK | |
| product_id | int FK → products (cascade) | |
| url | text | URL จาก Cloudinary |
| public_id | text | id ใน Cloudinary (ใช้ตอนลบรูป) |
| sort_order | int, default 0 | **ลำดับต่ำสุด = รูปหลัก**, ที่เหลือ = รูปเพิ่มเติม |

index: `(product_id, sort_order)` · ไม่มี `updated_at` · จำกัดไม่เกิน 10 รูป/สินค้า, ไฟล์ละไม่เกิน 5 MB (ตรวจที่ backend)

#### `customers` — ลูกค้า
| column | type | หมายเหตุ |
|---|---|---|
| id | int PK | |
| name | text | |
| phone | text, null | index (ใช้จับคู่ตอน import) — ไม่ unique |
| email | text, null | |
| social_handle | text, null | IG / LINE ID |
| address | text, null | |
| note | text, null | |

#### `orders` — ออเดอร์ (= ข้อมูลการขาย ใช้ทำรายงาน)
| column | type | หมายเหตุ |
|---|---|---|
| id | int PK | |
| order_no | text, unique | เช่น `SO-202612-0001` |
| customer_id | int FK → customers, null (set null) | ข้อมูล import อาจไม่มีลูกค้า |
| channel | SalesChannel | |
| status | OrderStatus, default PENDING | |
| ordered_at | timestamptz | **วันที่ขาย — รายงานใช้ column นี้** (ไม่ใช่ created_at) |
| paid_at | timestamptz, null | |
| payment_method | PaymentMethod, null | |
| subtotal | numeric(12,2) | ผลรวม line_total |
| shipping_fee | numeric(12,2), default 0 | |
| total | numeric(12,2) | subtotal + shipping_fee (ส่วนลดยังไม่ทำ) |
| shipping_name / shipping_phone / shipping_address | text, null | snapshot ที่อยู่ส่ง ณ วันสั่ง |
| carrier / tracking_no | text, null | |
| note | text, null | |
| source | OrderSource, default MANUAL | |
| import_batch_id | int FK → import_batches, null (**cascade**) | ลบ batch = ลบออเดอร์ของ batch นั้น (ใช้ rollback import ที่ผิด) |
| external_ref | text, null | เลขออเดอร์จากระบบต้นทาง |

unique: `(channel, external_ref)` — กัน import ซ้ำ (Postgres ยอมให้ NULL ซ้ำได้ ออเดอร์ที่ลงมือจึงไม่ติด)
index: `ordered_at`, `status`, `customer_id`

#### `order_items` — รายการสินค้าในออเดอร์
| column | type | หมายเหตุ |
|---|---|---|
| id | int PK | |
| order_id | int FK → orders (cascade) | |
| product_id | int FK → products, null (set null) | ข้อมูล import อาจจับคู่สินค้าไม่ได้ |
| sku | text, null | snapshot |
| product_name | text | snapshot |
| product_type | ProductType | snapshot — ให้รายงานแยกหมวดได้แม้ไม่มี product_id |
| brand_name | text, null | snapshot — ให้รายงานแยกแบรนด์ได้แม้ไม่มี product_id |
| quantity | int, CHECK > 0 | |
| unit_price | numeric(12,2) | ราคาขายต่อชิ้น ณ วันขาย |
| unit_cost | numeric(12,2), null | ราคาทุนต่อชิ้น ณ วันขาย (null = ไม่รู้ทุน → ไม่นับในกำไร) |
| line_total | numeric(12,2) | quantity × unit_price |

index: `order_id`, `product_id` · ไม่มี `updated_at`

**ทำไมต้อง snapshot:** ราคา/ชื่อสินค้าเปลี่ยนภายหลังต้องไม่ทำให้รายงานย้อนหลังเปลี่ยน และข้อมูลขายย้อนหลังที่ import มาอาจไม่มีสินค้าในระบบ

#### `import_batches` — ประวัติการ import
| column | type | หมายเหตุ |
|---|---|---|
| id | int PK | |
| file_name | text | |
| source_note | text, null | เช่น "export จาก Shopee ม.ค.–มิ.ย. 2026" |
| imported_by | int FK → admin_users, null | |
| row_count | int | จำนวนออเดอร์ที่นำเข้า |
| imported_at | timestamptz, default now() | |
| note | text, null | |

ไม่มี `updated_at`

## 8. กฎการทำงาน

**สต็อก**
- รอบนี้ไม่มีหน้าลงออเดอร์ → สต็อกแก้ผ่านฟอร์มสินค้าเท่านั้น และข้อมูลการขายที่ใส่ลง DB โดยตรง **ไม่ตัดสต็อก**
- กฎด้านล่างใช้เมื่อเปิดหน้าลงออเดอร์ในอนาคต:
- สร้างออเดอร์ผ่านหน้าเว็บ → ตัด `products.quantity` ทันทีใน transaction เดียวกัน; ถ้าของไม่พอ → ปฏิเสธ (ตัดเสมอ แม้ใส่วันที่ขายย้อนหลัง — ขายย้อนหลังจำนวนมากให้ใช้ import แทน)
- เปลี่ยนสถานะเป็น `CANCELLED` → คืนสต็อก (ทำครั้งเดียว ห้ามคืนซ้ำ); ออเดอร์ที่ยกเลิกแล้วเปลี่ยนกลับไม่ได้
- ออเดอร์จาก import **ไม่ยุ่งกับสต็อก** (สต็อกคือสถานะปัจจุบัน ข้อมูลขายย้อนหลังไม่ควรไปตัด)
- กระเป๋ามือสอง quantity = 1 → ขายแล้วเหลือ 0 → แสดงเป็น "ขายแล้ว"

**การลบสินค้า**
- ลบ = ตั้ง `deleted_at` (soft delete) ไม่โผล่ในรายการ/ตัวเลือกตอนสร้างออเดอร์อีก แต่ออเดอร์เก่ายังอ้างถึงได้
- รูปใน Cloudinary ของสินค้าที่ลบ: เก็บไว้ก่อน (เผื่อกู้คืน) — ลบรูปจริงเฉพาะตอนผู้ใช้ลบรูปทีละรูปในหน้าแก้ไข

**รายงาน**
- นับเฉพาะออเดอร์สถานะ `PAID`, `SHIPPED`, `COMPLETED`
- จัดกลุ่มตาม `ordered_at` ใน timezone `Asia/Bangkok`
- ยอดขายรวม = `SUM(orders.total)` (รวมค่าส่ง)
- ยอดแยกหมวด/แบรนด์/ช่องทาง/สินค้าขายดี = `SUM(order_items.line_total)` ผลรวมเท่ากับ `ยอดขายรวม − ค่าส่ง` (หน้ารายงานเขียนหมายเหตุว่าไม่รวมค่าส่ง)
- กำไรขั้นต้น = `SUM(line_total − quantity × unit_cost)` เฉพาะรายการที่มี `unit_cost` และแสดงคู่กับ **"คิดจาก X% ของยอดขาย"** (สัดส่วน line_total ของรายการที่มีต้นทุน) เพื่อไม่ให้กำไรดูต่ำผิดปกติเมื่อข้อมูลบางส่วนไม่มีต้นทุน
- ไม่มีตารางสรุปยอดแยก — คำนวณสดจากออเดอร์เสมอ (ข้อมูลระดับ prototype ไม่ช้า)

**Dashboard**
- สินค้าใกล้หมด: `quantity ≤ 2` และ type ≠ BAG
- ใกล้หมดอายุ: `expires_at` ภายใน 60 วัน
- มูลค่าสต็อก: `SUM(quantity × cost_price)` ของสินค้าที่ไม่ถูกลบ
- ค่า threshold เก็บเป็นค่าคงที่ในโค้ด

## 9. ข้อตกลงการใส่ข้อมูลการขายลง DB (เจ้าของร้านทำเอง)

ไม่ว่าจะใส่ผ่าน SQL, Prisma Studio หรือ script ควร
1. สร้าง `import_batches` 1 แถวต่อการ import 1 ครั้ง
2. สร้าง `orders` ด้วย `source = IMPORT`, `import_batch_id`, `external_ref` (ถ้าต้นทางมีเลขออเดอร์)
3. ใส่ `order_items` แบบ snapshot ครบ (`product_name`, `product_type`, `quantity`, `unit_price`, `line_total`); ถ้าจับคู่ SKU ในระบบได้ให้ใส่ `product_id` ด้วย
4. จับคู่ลูกค้าด้วยเบอร์โทร ถ้าไม่เจอให้สร้างใหม่ ถ้าไม่มีข้อมูลลูกค้าเลยให้ `customer_id = null`
5. ไม่แตะสต็อก
6. ทำทั้ง batch ใน transaction เดียว — ผิดแถวเดียว ยกเลิกทั้ง batch
7. ถ้า import ซ้ำ ออเดอร์ที่ `(channel, external_ref)` ซ้ำต้องข้าม ไม่ใช่ error

ข้อมูลขั้นต่ำต่อออเดอร์: วันที่ขาย, ช่องทาง, สถานะ, รายการสินค้า (ชื่อ, หมวด, จำนวน, ราคาต่อชิ้น)

## 10. ปล่อยให้ผู้ build ตัดสินใจ

- โครงสร้างโฟลเดอร์ภายใน frontend/backend, ชื่อ route API, validation library
- วิธีอัปโหลดรูป (ผ่าน backend หรือ signed upload ตรงจาก browser)
- รูปแบบการสร้าง `order_no` / `sku`
- seed script สร้าง admin คนแรก (email/password จาก env)
- ข้อมูลตัวอย่าง (`backend/prisma/demo-data.ts`) ใช้ตอนพัฒนาเท่านั้น script ไม่ยอมใส่ลงฐานข้อมูลที่ไม่ได้อยู่ในเครื่อง — ข้อมูลยอดขายใน DB ที่ใช้โชว์คือข้อมูลจริงที่เจ้าของร้านใส่เอง
- version ของ library ต่าง ๆ

## 11. คำถามที่ยังเปิดอยู่

- (ปิดแล้ว) ข้อมูลการขายเป็นระดับออเดอร์ แยก `orders` / `order_items` — เจ้าของร้านใส่ข้อมูลเองตาม schema นี้

## 12. API (ทำแล้ว)

รูปแบบ request/response ทุกเส้นอยู่ใน `backend/src/contract.ts` ไฟล์เดียว frontend ใช้ type จากไฟล์นี้ (`frontend/src/lib/types.ts`) ถ้าสองฝั่งไม่ตรงกัน compile จะไม่ผ่าน

- ทุกเส้นใต้ `/api` ต้องส่ง `Authorization: Bearer <token>` ยกเว้น login
- error ทุกเส้นเป็น `{ error: { code, message, fields? } }` ข้อความเป็นภาษาไทย
- `GET /health` ตอบ `ok` และไม่แตะฐานข้อมูล ใช้กับตัว ping กันเซิร์ฟเวอร์หลับ

| เส้น | ทำอะไร |
|---|---|
| `POST /api/auth/login`, `GET /api/auth/me` | เข้าสู่ระบบ (ผิดเกิน 10 ครั้งใน 15 นาทีต่อ IP จะถูกพัก), ข้อมูลผู้ใช้ |
| `GET /api/products?search&type&status` | รายการสินค้า (`status=SOLD_OUT` คือจำนวน 0) |
| `GET /api/products/counts`, `GET /api/products/suggest-sku?type` | จำนวนต่อหมวด, รหัสสินค้าถัดไป (`BAG-00001`, `COS-…`, `OTH-…`) |
| `GET/PUT/DELETE /api/products/:id`, `POST /api/products` | ดู / แก้ / ลบแบบ soft delete / เพิ่ม — รหัสซ้ำได้ 409 |
| `GET /api/brands` | แบรนด์ทั้งหมด (ตอนบันทึกสินค้า จับคู่ชื่อแบรนด์แบบไม่สนตัวพิมพ์ หรือสร้างใหม่) |
| `POST /api/uploads/images` | อัปโหลดรูป (multipart ช่อง `file`, JPG/PNG/WebP/AVIF, ≤ 5 MB) ได้ `{ url, publicId }` |
| `GET /api/orders?range&channel&status&search&limit&offset` | รายการขายทีละหน้า (40) พร้อมยอดรวมทุกหน้า |
| `GET /api/orders/:id` | ออเดอร์เดียวพร้อมรายการสินค้า |
| `GET /api/customers?search`, `GET /api/customers/:id/orders` | ลูกค้าพร้อมยอดซื้อ (ไม่นับที่ยกเลิก), ออเดอร์ของลูกค้า |
| `GET /api/reports?range`, `GET /api/dashboard?range` | รายงานและหน้าภาพรวม คำนวณที่ server ตามข้อ 8 |

`range` คือ `7d`, `30d`, `90d`, `12m`, `ytd` นับเป็นวันตามเวลาไทย (Asia/Bangkok) จบที่สิ้นวันนี้

การตัดสินใจของผู้ build (my call):
- อัปโหลดรูปผ่าน backend ไป Cloudinary ถ้าไม่ได้ตั้ง `CLOUDINARY_URL` ตอนพัฒนาจะเก็บไฟล์ไว้ใน `backend/uploads/` แต่บน production จะไม่ยอมเก็บลงดิสก์ เพราะดิสก์ของ Render หายทุกครั้งที่ deploy
- ตรวจไฟล์รูปจากเนื้อไฟล์จริง ไม่เชื่อชื่อไฟล์หรือ type ที่ browser ส่งมา
- เวลาแก้สินค้าแล้วเอารูปออก จะลบไฟล์รูปนั้นออกจากที่เก็บด้วย ถ้าไม่มีสินค้าอื่นใช้รูปนั้นอยู่ แต่เวลาลบสินค้า (soft delete) จะเก็บรูปไว้
- ฐานข้อมูลบังคับ `total = subtotal + shipping_fee`, จำนวนสต็อกห้ามติดลบ, จำนวนในรายการขายต้องมากกว่า 0 (CHECK constraint)
- หน้า dashboard แจ้งเตือนเฉพาะเครื่องสำอางที่ใกล้หมดอายุและยังมีของ (จำนวน > 0)

