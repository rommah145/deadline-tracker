// Локальна демонстрація без акаунта Supabase: npm run demo
// Лише для цього комп'ютера. Код входу завжди 123456, дані зникають після зупинки.
import http from 'node:http'
import { createServer } from 'vite'
import { createDb, createUser, queryAs } from './local-db.mjs'

const API_PORT = 54329
const db = await createDb()

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const parse = (part) => JSON.parse(Buffer.from(part, 'base64url').toString())

function session(id, email) {
  const expires_at = Math.floor(Date.now() / 1000) + 3600
  const claims = { sub: id, email, exp: expires_at, role: 'authenticated' }
  return {
    access_token: `${b64({ alg: 'none', typ: 'JWT' })}.${b64(claims)}.demo`,
    refresh_token: b64({ id, email }),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at,
    user: { id, email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
  }
}

const ident = (name) => {
  if (!/^[a-z_]+$/.test(name)) throw new Error('bad identifier')
  return `"${name}"`
}

// Лише ті запити, які робить застосунок
async function rest(method, url, body, userId) {
  if (url.pathname.startsWith('/rest/v1/rpc/')) {
    const keys = Object.keys(body)
    const args = keys.map((k, i) => `${ident(k)} => $${i + 1}`).join(', ')
    const [row] = await queryAs(db, userId, `select public.${ident(url.pathname.split('/').pop())}(${args}) as r`, Object.values(body))
    return row.r
  }
  const table = `public.${ident(url.pathname.split('/').pop())}`
  const params = []
  const bind = (value) => `$${params.push(value)}`
  const where = () => {
    const filters = [...url.searchParams]
      .filter(([, value]) => value.startsWith('eq.'))
      .map(([key, value]) => `${ident(key)} = ${bind(value.slice(3))}`)
    return filters.length ? ` where ${filters.join(' and ')}` : ''
  }
  const run = (sql) => queryAs(db, userId, sql, params)

  if (method === 'GET') {
    const columns = url.searchParams.get('order')?.split(',').map((o) => ident(o.split('.')[0]))
    const order = columns ? ` order by ${columns.join(', ')}` : ''
    const limit = Number(url.searchParams.get('limit') ?? 1000)
    const offset = Number(url.searchParams.get('offset') ?? 0)
    return run(`select * from ${table}${where()}${order} limit ${limit} offset ${offset}`)
  }
  if (method === 'DELETE') return run(`delete from ${table}${where()} returning *`)
  const keys = Object.keys(body)
  if (method === 'PATCH') {
    const set = keys.map((k) => `${ident(k)} = ${bind(body[k])}`).join(', ')
    return run(`update ${table} set ${set}${where()} returning *`)
  }
  const values = keys.map((k) => bind(body[k])).join(', ')
  return run(`insert into ${table} (${keys.map(ident).join(', ')}) values (${values}) returning *`)
}

const api = http.createServer(async (req, res) => {
  const origin = req.headers.origin ?? ''
  const send = (status, value) => {
    res.writeHead(status, {
      'content-type': 'application/json',
      'access-control-allow-origin': /^http:\/\/127\.0\.0\.1:\d+$/.test(origin) ? origin : 'null',
      'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*',
      'access-control-allow-methods': 'GET, POST, PATCH, DELETE',
    })
    res.end(value === undefined ? '' : JSON.stringify(value))
  }
  if (req.method === 'OPTIONS') return send(204)
  try {
    const url = new URL(req.url, 'http://localhost')
    let raw = ''
    for await (const chunk of req) raw += chunk
    const body = raw ? JSON.parse(raw) : {}
    const token = (req.headers.authorization ?? '').replace('Bearer ', '').split('.')
    const userId = token.length === 3 ? parse(token[1]).sub : null

    if (url.pathname === '/auth/v1/otp') return send(200, {})
    if (url.pathname === '/auth/v1/verify') {
      if (body.token !== '123456') return send(403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' })
      return send(200, session(await createUser(db, body.email), body.email))
    }
    if (url.pathname === '/auth/v1/token') {
      const { id, email } = parse(body.refresh_token)
      return send(200, session(id, email))
    }
    if (url.pathname === '/auth/v1/logout') return send(204)
    if (url.pathname.startsWith('/rest/v1/')) return send(200, await rest(req.method, url, body, userId))
    send(404, { message: 'not found' })
  } catch (e) {
    send(400, { message: e.message, code: e.code })
  }
})
api.listen(API_PORT, '127.0.0.1')

process.env.VITE_SUPABASE_URL = `http://127.0.0.1:${API_PORT}`
process.env.VITE_SUPABASE_KEY = 'demo'
const vite = await createServer({ server: { host: '127.0.0.1', port: 5199, strictPort: true } })
await vite.listen()
console.log('Демо: http://127.0.0.1:5199  Будь-яка пошта, код 123456')
