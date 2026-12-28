# NexaCart — Premium Perfume E-Commerce

A full-stack perfume e-commerce store built with the **PERN stack** — PostgreSQL, Express, React and Node.js — with a customer storefront, an admin dashboard, email OTP verification, and a built-in Urdu/English shopping assistant chatbot.

**Live demo:** https://nexacart-beryl.vercel.app/
**Admin:** https://nexacart-beryl.vercel.app/admin/login

## Screenshots

<!-- Add screenshots in docs/screenshots/ and uncomment:
![Home](docs/screenshots/home.png)
![Shop](docs/screenshots/shop.png)
![Admin dashboard](docs/screenshots/admin.png)
-->
_Screenshots coming soon — see the live demo above._

## Features

**Storefront**
- Browse and filter fragrances, recently-viewed items and recommendations
- Cart, wishlist and checkout
- Order tracking
- Customer accounts with email OTP verification
- Product reviews, newsletter signup, sales/promotions
- **Urdu/English chatbot** — answers like a real shop assistant: budget, strong/light fragrance, for him/her, gifting, delivery, payment and returns, with quick-reply buttons and a typing indicator

**Admin**
- Secure admin login with email OTP
- Dashboard, order management and sales management
- Add/edit products with Cloudinary-hosted images

## Tech Stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, Vite, Redux Toolkit, React Router, Lucide icons |
| Backend | Node.js, Express 5, PostgreSQL (`pg`) |
| Auth & security | JWT (HS256), bcrypt, HttpOnly cookies, CSRF protection, Helmet, CORS allowlist, rate limiting, Zod validation |
| Media & email | Cloudinary, Resend / Gmail API (HTTPS) |
| Hosting | Vercel (frontend), Cloudflare Workers (backend) |

## Project Structure

```text
NexaCart/
├── frontend/   # React + Vite storefront, admin UI, chatbot
└── backend/    # Express API (src/server.js), Cloudflare Worker config
```

Branches: `cloudflare-workers` is the production branch (Vercel + Cloudflare auto-deploy from it); `main` mirrors the same app.

## Getting Started

Prerequisites: Node.js and a PostgreSQL database.

### Backend

```bash
cd backend
npm install
cp .env.example .env   # fill in your own values
npm run dev            # or: npm start
```

Environment variable **names** (values go in your own `.env` / host secrets — never commit them):

```env
PORT
DB_HOST
DB_PORT
DB_NAME
DB_USER
DB_PASSWORD
JWT_SECRET
CORS_ORIGIN
RESEND_API_KEY
EMAIL_FROM
GMAIL_CLIENT_ID
GMAIL_CLIENT_SECRET
GMAIL_REFRESH_TOKEN
GMAIL_USER
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
```

Database migrations are npm scripts (see `backend/package.json`), e.g. `npm run migrate:sales`, `npm run migrate:newsletter`, `npm run migrate:recently-viewed`.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

```env
VITE_API_URL
```

Frontend dev server: `http://localhost:5173` · API default port: `5000`.

## Deployment

- **Frontend:** Vercel, root directory `frontend`, production branch `cloudflare-workers`, with SPA/API rewrites and security headers in `frontend/vercel.json`.
- **Backend:** Cloudflare Worker `nexacart-backend`, root directory `backend`, auto-deploys from GitHub (`cloudflare-workers` branch). Secrets are stored in Cloudflare, not in the repo.
- **Email:** Resend HTTPS API when `RESEND_API_KEY` is set, with a fetch-based Gmail API fallback — no SMTP ports needed.

## Security

Audited against a 20-point web security checklist:
- Admin JWT in an **HttpOnly cookie** (not localStorage) with CSRF double-submit protection, HS256 pinned
- Separate rate limiters for admin login and OTP, keyed on the real client IP
- Helmet + frontend security headers (CSP, HSTS, Permissions-Policy), strict CORS allowlist with credentials
- Zod input validation, bcrypt password hashing, small JSON body limit
- Secrets only in host secret stores / local `.env` (gitignored); `.env.example` files list names only
- No source maps in production

## Author

**Hasib Zahid** — PERN/MERN developer, Rawalpindi, Pakistan. I build e-commerce stores, booking/queue systems and business websites with technical SEO. Remote, open to freelance projects.

- GitHub: https://github.com/Hasii-dev
- LinkedIn: https://www.linkedin.com/in/haseeb-gul-zahid-a97848343/
- Email: hasibzahid12@gmail.com
