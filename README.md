# StadiEcon

> **Where Kenyan athletes meet opportunity.**
> A Kenyan-native athlete marketplace + IoT performance platform.
> React + Vite frontend · Express + MySQL backend · JWT auth · Vercel-ready.

---

## What's in this repo

```
StadiEcon/
├── README.md                       ← you are here
├── .gitignore
│
├── backend/                        ← Express API (Node 20, ESM)
│   ├── package.json
│   ├── vercel.json                 ← routes /api/* → /api/index.js
│   ├── .env.example
│   ├── .gitignore
│   ├── api/
│   │   └── index.js                ← Vercel serverless entry point
│   ├── db/
│   │   └── schema.sql              ← run this once in TiDB Cloud
│   └── src/
│       ├── app.js                  ← Express app (export default)
│       ├── server.js               ← local dev entry (app.listen)
│       ├── config/
│       │   └── db.js               ← mysql2 pool + testConnection
│       ├── controllers/
│       │   └── authController.js   ← register / login / me
│       ├── middleware/
│       │   └── authMiddleware.js   ← requireAuth, requireRole
│       └── routes/
│           └── authRoutes.js
│
└── frontend/my-react-app/          ← React + Vite SPA
    ├── package.json
    ├── vite.config.js              ← proxies /api → localhost:5000
    ├── vercel.json                 ← SPA rewrite (no 404 on refresh)
    ├── index.html
    ├── .env.example
    ├── .gitignore
    └── src/
        ├── main.jsx
        ├── App.jsx                 ← router + ThemeProvider + AuthProvider
        ├── App.css                 ← full design system (dark + light)
        ├── index.css
        ├── api/axios.js            ← axios instance + JWT interceptor
        ├── context/
        │   ├── AuthContext.jsx     ← register / login / logout / me
        │   └── ThemeContext.jsx    ← dark/light toggle
        ├── components/
        │   ├── Navbar.jsx
        │   └── ProtectedRoute.jsx
        └── pages/
            ├── Home.jsx
            ├── Login.jsx
            ├── Register.jsx
            ├── Athletes.jsx        ← empty state ready for real data
            ├── Marketplace.jsx     ← empty state ready for IoT devices
            ├── AthleteProfile.jsx
            └── Dashboard.jsx       ← role-aware (athlete / brand)
```

---

## Quick start (local dev)

You need **Node 20+** and a **MySQL-compatible database** (TiDB Cloud Serverless is recommended — free tier is plenty).

### 1. Database — create the schema

Sign up at https://tidbcloud.com (free), create a **Serverless** cluster in any region, then open the **SQL Editor** and paste the entire contents of [`backend/db/schema.sql`](backend/db/schema.sql). Run it once.

From the cluster's **Connect** dialog, grab:

- Host (`gateway01.<region>.prod.aws.tidbcloud.com`)
- User
- Password
- Database name (`stadiecon`)

### 2. Backend

```bash
cd backend
cp .env.example .env
# Open .env and fill in DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET
npm install
npm run dev
```

You should see:

```
✓ Database connected
StadiEcon API running on http://localhost:5000
```

Open http://localhost:5000/api/health → should return:

```json
{ "ok": true, "db": "connected", "timestamp": "..." }
```

### 3. Frontend

In a **second terminal**:

```bash
cd frontend/my-react-app
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api/*` to `localhost:5000` automatically — no `VITE_API_URL` needed for local dev.

Try registering an account → you'll be redirected to `/dashboard`. Run `SELECT * FROM users;` in the TiDB SQL Editor to confirm the row landed.

---

## Production deployment (Vercel — two separate projects)

This is the **most reliable** deployment path. It avoids all the `services` / `experimentalServices` / `builds` deprecation churn you may have seen. You deploy the **backend** and **frontend** as two independent Vercel projects from the same GitHub repo.

### Deploy the backend

1. Push this repo to GitHub.
2. In Vercel → **Add New → Project** → import the repo.
3. **Root Directory:** click Edit → select `backend`.
4. **Framework Preset:** leave as "Other" (auto-detected).
5. **Build Command:** leave empty.
6. **Output Directory:** leave empty.
7. **Environment Variables:** add every key from `backend/.env.example`:
   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL=true`
   - `JWT_SECRET`, `JWT_EXPIRES_IN=7d`
   - `NODE_ENV=production`
   - `CLIENT_ORIGIN` — leave **empty** for now. You'll set it after the frontend deploys.
8. **Deploy.** Wait for the green "Ready" badge.
9. Copy your backend URL — e.g. `https://stadiecon-backend.vercel.app`.
10. Test it: open `https://stadiecon-backend.vercel.app/api/health` in your browser. You should see `{"ok":true,"db":"connected",...}`.

> If you see `{"message":"Not found"}` instead, you're hitting the wrong path. The right path is `/api/health` (with the `/api` prefix), not `/health`.

### Deploy the frontend

1. In Vercel → **Add New → Project** → import the **same** repo.
2. **Root Directory:** click Edit → select `frontend/my-react-app`.
3. **Framework Preset:** Vite (auto-detected).
4. **Environment Variables:**
   - `VITE_API_URL` = `https://stadiecon-backend.vercel.app/api`
     (your backend URL + `/api`, **no trailing slash**)
5. **Deploy.** Copy your frontend URL — e.g. `https://stadiecon.vercel.app`.

### Link them together (CORS)

The backend currently allows all origins in production unless `CLIENT_ORIGIN` is set. To lock it down:

1. Open your **backend** project → **Settings → Environment Variables**.
2. Set `CLIENT_ORIGIN` = your frontend URL (e.g. `https://stadiecon.vercel.app`, **no trailing slash**).
3. **Redeploy the backend** (Deployments tab → ⋯ → Redeploy).

### End-to-end test

1. Open your frontend URL.
2. Click **Join** → register as an athlete.
3. You should be redirected to `/dashboard` with a personalised welcome.
4. In TiDB Cloud SQL Editor: `SELECT * FROM users;` — your new row should be there.

---

## How auth works

| Endpoint                  | Method | Auth     | Body                                    | Returns                            |
|---------------------------|--------|----------|-----------------------------------------|------------------------------------|
| `/api/health`             | GET    | —        | —                                       | `{ ok, db, timestamp }`            |
| `/api/auth/register`      | POST   | —        | `{ name, email, password, role }`       | `{ token, user }` (201)            |
| `/api/auth/login`         | POST   | —        | `{ email, password }`                   | `{ token, user }`                  |
| `/api/auth/me`            | GET    | Bearer   | —                                       | `{ user }`                         |

- `role` is `athlete` or `brand`.
- On register, the controller also inserts a matching row in `athlete_profiles` or `brand_profiles` (1:1).
- JWT is stored in `localStorage` under `stadiecon-token` and auto-attached by `src/api/axios.js`.
- On every page load, `AuthContext` calls `/api/auth/me` to verify the token is still valid; if not, the session is cleared.

---

## Tech choices and why

| Choice                | Why                                                                                  |
|-----------------------|--------------------------------------------------------------------------------------|
| **mysql2/promise**    | Battle-tested on Vercel serverless. No driver-adapter version churn (Prisma+TiDB Cloud adapter caused `ETARGET` and `invalid_function_runtime` errors during the earlier build attempts). |
| **Connection pool**   | Created once in module scope so Vercel reuses it across invocations. `connectionLimit: 5` keeps it serverless-safe. |
| **TLS required**      | `ssl: { rejectUnauthorized: true }` is set whenever `DB_SSL=true` — TiDB Cloud Serverless requires TLS. |
| **`api/index.js`**    | Vercel auto-detects `/api/*.js` as serverless functions. `vercel.json` rewrites `/api/*` to that single entry. No deprecated `builds` or `experimentalServices` blocks. |
| **Two Vercel projects** | Avoids the entire `services` beta churn. Each project has its own env vars, logs, and deploy history. |
| **`export default app`** | The only thing Vercel needs from an Express app — never call `app.listen()` in `app.js`. `server.js` does that for local dev only. |
| **`crypto.randomUUID()`** | Native in Node 20+. No `uuid` dependency needed. |

---

## Troubleshooting

### `{"message":"Not found"}` on the backend
You're hitting the wrong path. The right path is `/api/health`, not `/health`. Also: visit the backend URL directly in your browser — if you see Vercel's HTML "404 NOT_FOUND" page, your `vercel.json` is missing or in the wrong folder. It must live at `backend/vercel.json` with the contents shown above.

### `Failed to resolve import './routes/authRoutes.js'`
The file doesn't exist on disk. Run `ls backend/src/routes` — it must contain `authRoutes.js`. All `.js` extensions in `import` statements are required because the project uses `"type": "module"`.

### `npm error ETARGET @tidbcloud/prisma-adapter`
You're on the Prisma path. This project intentionally does **not** use Prisma — switch to the `mysql2`-based `backend/src/config/db.js` provided here. No adapter needed.

### `Error: [MISSING_SERVICE_CONFIG]` or `experimentalServices property is no longer available`
You're trying to deploy the frontend and backend as one Vercel project with the `services` config. Don't. Use the two-project approach in this README. Delete any `vercel.json` at the repo root.

### `Failed to load resource: 404 DEPLOYMENT_NOT_FOUND`
The URL you're visiting doesn't match a Vercel deployment. Open the Vercel dashboard → your project → latest "Ready" deployment → click **Visit**. That's the working URL.

### `POST /api/auth/register 500 (Internal Server Error)`
1. Check Vercel logs: dashboard → backend project → **Logs** tab → look for the red error entry.
2. Hit `/api/health` directly in the browser — if it returns `db: "error"`, your DB env vars are wrong or TLS is misconfigured.
3. Confirm `DB_SSL=true` is set on Vercel — TiDB Cloud Serverless rejects plain TCP.
4. Confirm `JWT_SECRET` is set — without it, `jwt.sign` throws.

### Frontend 404s on page refresh (e.g. `/dashboard`)
The frontend `vercel.json` (SPA rewrite) is missing. It must live at `frontend/my-react-app/vercel.json` with the rewrite shown above. Add it, push, redeploy.

### CORS error in browser console
`CLIENT_ORIGIN` on the backend Vercel project doesn't match the frontend URL exactly. No trailing slash, no path, must include `https://`. After editing, **redeploy the backend** — env var changes don't take effect on existing deployments.

### `Invalid or expired token` immediately after login
The frontend is calling the backend at the wrong URL. Check `VITE_API_URL` in the frontend Vercel project — it must end with `/api` (no trailing slash).

---

## Roadmap (post-deploy)

| Phase | What                                                                                |
|-------|-------------------------------------------------------------------------------------|
| 1 ✅  | Auth (register/login/me), role-aware dashboard, design system, Vercel deploy       |
| 2 ⬜  | Athlete profile editor — discipline, PB, bio, photo upload                          |
| 3 ⬜  | Public athlete directory — `GET /api/athletes` wired into `Athletes.jsx`            |
| 4 ⬜  | IoT device catalogue — `GET /api/devices` wired into `Marketplace.jsx`              |
| 5 ⬜  | Device pairing flow — pairing code → `device_pairings` row → live data on dashboard |
| 6 ⬜  | Sponsorship offers — `brand → athlete` messaging + status workflow                  |

---

## License

Proprietary. © StadiEcon.
