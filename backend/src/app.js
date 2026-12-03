import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'

import authRoutes from './routes/authRoutes.js'
import { testConnection } from './config/db.js'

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
