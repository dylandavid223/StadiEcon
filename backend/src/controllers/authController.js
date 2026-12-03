import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import { query } from '../config/db.js'

/* ---------- Helpers ---------- */

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  )
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    created_at: user.created_at,
  }
}

function uuid() {
  return crypto.randomUUID()
}

/* ---------- POST /api/auth/register ---------- */
export async function register(req, res) {
  try {
    const { name, email, password, role } = req.body || {}

    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: 'All fields are required' })
    }
    if (!['athlete', 'brand'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' })
    }
    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters',
      })
    }

    const normalizedEmail = String(email).trim().toLowerCase()

    // Check if email already exists
    const existing = await query('SELECT id FROM users WHERE email = ?', [
      normalizedEmail,
    ])
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Email already registered' })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const userId = uuid()

    // Insert user row
    await query(
      `INSERT INTO users (id, name, email, password_hash, role)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, String(name).trim(), normalizedEmail, passwordHash, role]
    )

    // Insert the matching profile row (1:1)
    if (role === 'athlete') {
      await query(
        'INSERT INTO athlete_profiles (id, user_id) VALUES (?, ?)',
        [uuid(), userId]
      )
    } else {
      await query(
        'INSERT INTO brand_profiles (id, user_id) VALUES (?, ?)',
        [uuid(), userId]
      )
    }

    // Fetch the inserted user so created_at is populated
    const rows = await query('SELECT * FROM users WHERE id = ?', [userId])
    const user = rows[0]

    return res.status(201).json({
      token: signToken(user),
      user: publicUser(user),
    })
  } catch (err) {
    console.error('register error:', err)
    return res.status(500).json({
      message: 'Registration failed',
      ...(process.env.NODE_ENV !== 'production' && { detail: err.message }),
    })
  }
}

/* ---------- POST /api/auth/login ---------- */
export async function login(req, res) {
  try {
    const { email, password } = req.body || {}

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: 'Email and password are required' })
    }

    const normalizedEmail = String(email).trim().toLowerCase()
    const rows = await query('SELECT * FROM users WHERE email = ?', [
      normalizedEmail,
    ])
    const user = rows[0]

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    const match = await bcrypt.compare(password, user.password_hash)
    if (!match) {
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    return res.json({
      token: signToken(user),
      user: publicUser(user),
    })
  } catch (err) {
    console.error('login error:', err)
    return res.status(500).json({
      message: 'Login failed',
      ...(process.env.NODE_ENV !== 'production' && { detail: err.message }),
    })
  }
}

/* ---------- GET /api/auth/me ---------- */
export async function me(req, res) {
  try {
    const rows = await query(
      `SELECT id, name, email, role, created_at
       FROM users
       WHERE id = ?`,
      [req.user.id]
    )
    const user = rows[0]
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }
    return res.json({ user })
  } catch (err) {
    console.error('me error:', err)
    return res.status(500).json({
      message: 'Failed to fetch user',
      ...(process.env.NODE_ENV !== 'production' && { detail: err.message }),
    })
  }
}
