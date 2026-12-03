import mysql from 'mysql2/promise'

// Connection pool — created ONCE in the global scope so Vercel serverless
// functions can reuse it across invocations instead of opening a new
// connection per request.
let pool = null

export function getPool() {
  if (!pool) {
    if (!process.env.DB_HOST) {
      throw new Error('DB_HOST is not set. Check your .env / Vercel env vars.')
    }

    const useSsl = String(process.env.DB_SSL || 'true').toLowerCase() === 'true'

    pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 4000),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      waitForConnections: true,
      // Keep this LOW on serverless — each function instance has its own pool.
      connectionLimit: 5,
      queueLimit: 0,
      // TiDB Cloud Serverless requires TLS.
      ssl: useSsl ? { rejectUnauthorized: true } : undefined,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    })
  }
  return pool
}

/**
 * Run a parameterised SQL query and return the rows.
 * Always use `?` placeholders for user input — never string-concatenate.
 */
export async function query(sql, params = []) {
  const p = getPool()
  const [rows] = await p.execute(sql, params)
  return rows
}

/**
 * Ping the database. Returns true/false.
 * Used by /api/health and server.js startup.
 */
export async function testConnection() {
  try {
    const rows = await query('SELECT 1 AS ok')
    return Array.isArray(rows) && rows.length > 0 && rows[0].ok === 1
  } catch (err) {
    console.error('DB connection failed:', err.message)
    return false
  }
}
