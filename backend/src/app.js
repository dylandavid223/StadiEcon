import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'

import authRoutes from './routes/authRoutes.js'
import { testConnection, query} from './config/db.js'

dotenv.config()

const app = express()

/* ---------- Middleware ---------- */
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || '*',
    credentials: true,
  })
)
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true }))

/* ---------- Request logger (dev only) ---------- */
if (process.env.NODE_ENV !== 'production') {
  app.use((req, _res, next) => {
    console.log(`${req.method} ${req.url}`)
    next()
  })
}

/* ---------- Health check ---------- */
app.get('/api/health', async (_req, res) => {
  try {
    const ok = await testConnection()
    if (ok) {
      return res.json({
        ok: true,
        db: 'connected',
        timestamp: new Date().toISOString(),
      })
    }
    return res.status(503).json({
      ok: false,
      db: 'error',
      message: 'Database unreachable',
      timestamp: new Date().toISOString(),
    })
  } catch (err) {
    return res.status(503).json({
      ok: false,
      db: 'error',
      message: err.message,
      timestamp: new Date().toISOString(),
    })
  }
})

/* ---------- API index ---------- */
app.get('/', (_req, res) => {
  res.json({
    name: 'StadiEcon API',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: 'GET /api/health',
      register: 'POST /api/auth/register',
      login: 'POST /api/auth/login',
      me: 'GET /api/auth/me (protected)',
    },
  })
})

/* ---------- Routes ---------- */
app.use('/api/auth', authRoutes)
/* ---------- TEMPORARY debug endpoint ---------- */
app.get('/api/debug', async (_req, res) => {
  const report = {
    timestamp: new Date().toISOString(),
    env: {
      NODE_ENV: process.env.NODE_ENV || '(not set)',
      DB_HOST: process.env.DB_HOST ? '✓ set' : '✗ MISSING',
      DB_PORT: process.env.DB_PORT || '(default 4000)',
      DB_USER: process.env.DB_USER ? '✓ set' : '✗ MISSING',
      DB_PASSWORD: process.env.DB_PASSWORD ? '✓ set' : '✗ MISSING',
      DB_NAME: process.env.DB_NAME || '✗ MISSING',
      DB_SSL: process.env.DB_SSL || '✗ MISSING (must be "true")',
      JWT_SECRET: process.env.JWT_SECRET ? '✓ set' : '✗ MISSING',
    },
    db: { reachable: false, tables: null },
  }
  try {
    const ok = await testConnection()
    report.db.reachable = ok
    if (ok) {
      const { query } = await import('./config/db.js')
      const rows = await query('SHOW TABLES')
      report.db.tables = rows.map((r) => Object.values(r)[0])
    }
  } catch (e) {
    report.db.error = e.message
  }
  return res.json(report)
})

/* ---------- 404 fallback ---------- */
app.use((_req, res) => {
  res.status(404).json({ message: 'Not found' })
})

/* ---------- Global error handler ---------- */
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err)
  res.status(500).json({
    message: 'Internal server error',
    ...(process.env.NODE_ENV !== 'production' && { detail: err.message }),
  })
})

export default app
