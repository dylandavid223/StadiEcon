import dotenv from 'dotenv'
dotenv.config()

import app from './app.js'
import { testConnection } from './config/db.js'

const PORT = process.env.PORT || 5000

async function start() {
  const ok = await testConnection()

  // In development, refuse to start without a DB.
  // In production (Vercel), let it boot and let /api/health report the failure.
  if (!ok && process.env.NODE_ENV !== 'production') {
    console.error('Refusing to start — DB is unreachable.')
    process.exit(1)
  }

  app.listen(PORT, () => {
    console.log(`StadiEcon API running on http://localhost:${PORT}`)
    console.log(`Try http://localhost:${PORT}/api/health`)
  })
}

start()
