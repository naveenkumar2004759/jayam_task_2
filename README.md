# ROUND — MERN Full Stack E-Commerce Platform

A complete, modular MERN (MongoDB, Express.js, React.js / Next.js 16, Node.js) E-Commerce application featuring three independent interfaces—**Customer Storefront** (`/`), **User Dashboard** (`/user`), and **Admin Dashboard** (`/admin`)—with passwordless Email OTP authentication, colour × size variant inventory management, side-drawer cart with multi-stage stock validation, simulated payment success/failure workflows, PDF GST invoice generation, SMTP email notifications, and a persistent background auto-delivery scheduler.

---

## 1. Project Overview

- **Customer Website (`/`, `/products`, `/products/[id]`, `/checkout`)**:
  - Home page with header navigation, search, category listing, promotional banner, featured products, latest arrivals, and discounted offers.
  - Product listing with category, price range, colour, size, and offer filters plus sorting (price low-to-high, high-to-low, latest).
  - Product details with colour & size selection, live variant stock checking, GST display, wishlist toggle, and add-to-cart validation.
  - **Side Cart Drawer** (no separate `/cart` page): live stock revalidation on open, quantity controls, item totals, subtotal, and checkout gate.
  - **Checkout & Payment Simulation**: customer details, shipping/billing address ("same as shipping" toggle), optional GSTIN validation, backend-validated totals, and **Simulate Payment Success** / **Simulate Payment Failed**.
- **User Dashboard (`/user`, `/user/orders`, `/user/orders/[orderId]`, `/user/wishlist`, `/user/profile`)**:
  - Independent customer session via passwordless Email OTP.
  - Overview counts, My Orders table (hides pending failed orders until admin action), Order Details with shipment tracking, PDF Invoice download for successful orders, Wishlist management, and Profile/Address/GST management.
- **Admin Dashboard (`/admin`, `/admin/orders`, `/admin/products`, `/admin/users`, `/admin/reports`, `/admin/config`)**:
  - Distinct dark-slate enterprise UI and independent Admin JWT session (`x-admin-token`) allowing simultaneous login in separate browser tabs.
  - Order management (all orders including failed), Failed Order processing (`Approve Failed → Success` with stock revalidation & invoice generation, or `Mark Failed → Cancelled`), Shipped popup (mandatory Tracking ID & validated Tracking Link URL), Product & Colour×Size Stock Matrix management, Customer management, Sales Reports (Successful sales only), and System Configuration settings.

---

## 2. Technology Used

- **Frontend**: React 19, Next.js 16 (App Router), Tailwind CSS v4, Lucide React
- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ODM (includes `mongodb-memory-server` automatic fallback for zero-config local development when `MONGO_URI` is empty)
- **Authentication**: Independent JWTs (`USER_JWT_SECRET` vs `ADMIN_JWT_SECRET`), Passwordless Email OTP with SHA-256 hashing, rate limiting, and configurable lockout
- **Email Service**: Nodemailer (SMTP or automatic Ethereal test account fallback)
- **PDF Generation**: PDFKit (streamed GST tax invoices)
- **Background Processing**: Persistent MongoDB-backed polling scheduler (`5s` interval, atomic state transitions surviving server restarts)

---

## 3. Installation Instructions

### Prerequisites
- Node.js `v20+` (tested on `v22.16.0`)
- npm `v10+`
- MongoDB URI (local MongoDB or MongoDB Atlas) — optional in dev due to automatic in-memory fallback

### Setup
1. **Install frontend dependencies** (from project root):
   ```bash
   npm install
   ```
2. **Install backend dependencies**:
   ```bash
   cd server
   npm install
   ```
3. **Configure backend environment**:
   Copy `server/.env.example` to `server/.env` and update `MONGO_URI`, JWT secrets, and SMTP credentials as needed.

---

## 4. Development Commands

Run the Express backend and Next.js frontend in two terminals:

**Terminal 1 — Backend API (`http://localhost:5000`)**:
```bash
cd server
npm run dev
```

**Terminal 2 — Frontend App (`http://localhost:3000`)**:
```bash
npm run dev
```

Default seeded Admin credentials:
- **Email**: `admin@roundstore.com`
- **Password**: `Admin@123456`

---

## 5. Build Command

To build the production Next.js frontend:
```bash
npm run build
```
To start the production Next.js server:
```bash
npm start
```
To start the production Express backend:
```bash
cd server
npm start
```

---

## 6. Deployment Instructions

1. **Backend (`server/`)**: Deploy to Render, Railway, or Fly.io with `MONGO_URI`, `USER_JWT_SECRET`, `ADMIN_JWT_SECRET`, `SMTP_*`, and `CLIENT_URL` environment variables set. Ensure `USE_IN_MEMORY_DB_FALLBACK=false` in production.
2. **Frontend (root)**: Deploy to **Vercel** or **Netlify**. Set `BACKEND_URL` (for Next.js rewrites in `next.config.mjs`) to your deployed Express backend URL.

---

## 7. Dependencies

- **Frontend (`package.json`)**: `next`, `react`, `react-dom`, `lucide-react`, `tailwindcss`, `@tailwindcss/turbopack`
- **Backend (`server/package.json`)**: `express`, `mongoose`, `cors`, `dotenv`, `jsonwebtoken`, `bcryptjs`, `nodemailer`, `pdfkit`, `multer`, `mongodb-memory-server` (devDependency)

---

## 8. API Documentation (REST Endpoints)

### Customer Auth (`/api/auth`)
- `POST /api/auth/request-otp` — Request 6-digit login OTP (rate-limited & lockout-checked)
- `POST /api/auth/verify-otp` — Verify OTP, enforce max invalid attempts, issue customer JWT
- `GET /api/auth/me` — Get current customer profile (Customer JWT)
- `PUT /api/auth/profile` — Update name, mobile, billing/shipping addresses, GST details (Customer JWT)

### Storefront, Wishlist & Cart
- `GET /api/products` — List active products (filters: `search`, `category`, `minPrice`, `maxPrice`, `colour`, `size`, `sort`, `featured`, `offers`)
- `GET /api/products/meta` — Get available categories, colours, sizes, price bounds
- `GET /api/products/:id` — Get active product details
- `GET /api/wishlist` | `POST /api/wishlist/:productId` | `DELETE /api/wishlist/:productId` | `POST /api/wishlist/:productId/move-to-cart`
- `POST /api/cart/validate-guest` — Validate guest cart stock against MongoDB
- `GET /api/cart` | `POST /api/cart/sync` | `POST /api/cart/add` | `PATCH /api/cart/item/:itemId` | `DELETE /api/cart/item/:itemId`

### Customer Orders & Invoices (`/api/orders`)
- `POST /api/orders/checkout` — Validate addresses/GST/stock, simulate payment (`success` | `failed`), deduct stock on success, create order, send emails
- `GET /api/orders/my-summary` — Dashboard counts & recent orders
- `GET /api/orders/my-orders` — Visible customer orders (`visibleToUser: true`)
- `GET /api/orders/my-orders/:orderId` — Order details (ownership enforced)
- `GET /api/orders/my-orders/:orderId/invoice` — Download PDF invoice (successful, non-cancelled orders only)

### Admin Portal (`/api/admin`)
- `POST /api/admin/auth/login` | `GET /api/admin/auth/me`
- `GET /api/admin/overview` | `GET /api/admin/reports`
- `GET /api/admin/orders` | `GET /api/admin/orders/:orderId` | `GET /api/admin/orders/:orderId/invoice`
- `POST /api/admin/orders/:orderId/approve-failed` — Revalidate & deduct stock, mark Success/On Process, generate invoice, email customer
- `POST /api/admin/orders/:orderId/cancel-failed` — Mark Cancelled without stock deduction or invoice, email customer
- `POST /api/admin/orders/:orderId/ship` — Save Tracking ID & URL, mark Shipped, schedule automatic delivery
- `POST /api/admin/orders/:orderId/cancel` — Cancel On Process order and restore stock
- `GET /api/admin/products` | `POST /api/admin/products` | `PUT /api/admin/products/:id` | `DELETE /api/admin/products/:id` | `POST /api/admin/upload`
- `GET /api/admin/users` | `GET /api/admin/users/:id` | `PATCH /api/admin/users/:id/status`
- `GET /api/admin/config` | `PUT /api/admin/config`

---

## 9. Assumptions & Known Limitations

- **Payment Simulation**: No live payment gateway is integrated; checkout provides `Simulate Payment Success` and `Simulate Payment Failed` triggers.
- **SMTP Fallback**: When `SMTP_HOST` is omitted in `server/.env`, Nodemailer automatically uses an Ethereal test account (or console logging if offline) so OTP and order emails can be inspected without external SMTP credentials.
- **Image Storage**: Uploaded product images are stored locally in `server/uploads/` (for serverless/ephemeral hosts, external image URLs or object storage should be used).
