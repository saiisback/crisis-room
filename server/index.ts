import { createHash, randomBytes, timingSafeEqual } from 'crypto'
import { existsSync } from 'fs'
import { resolve, sep } from 'path'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { verifyMessage, isAddress, getAddress, type Hex } from 'viem'
import { all, one, run, get, audit, need, Err, withActor, onChange, changed } from './db'
import { seed } from './seed'
import * as G from './game'
import * as C from './chain'
import { botTick } from './bots'

seed()
const PORT = Number(process.env.PORT ?? 4600), HOST = process.env.HOST ?? '127.0.0.1'
const APP = process.env.PRIVY_APP_ID?.trim() || null
// Without a Privy app, the browser makes its own throwaway wallet so the event can be rehearsed.
const LOCAL = !APP || process.env.ALLOW_LOCAL_WALLETS === '1'
const jwks = APP ? createRemoteJWKSet(new URL(`https://auth.privy.io/api/v1/apps/${APP}/jwks.json`)) : null
const hash = (s: string) => createHash('sha256').update(s).digest('hex')
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)))
const cookie = (r: Request, n: string) => r.headers.get('cookie')?.split(/;\s*/).find(c => c.startsWith(n + '='))?.slice(n.length + 1)
const who = (r: Request, staff: boolean) => {
  const c = cookie(r, staff ? 'cr_staff' : 'cr_team'); if (!c) return null
  const p = one('SELECT * FROM people WHERE session=?', hash(c))
  return p && staff === ['admin', 'superadmin'].includes(p.role) ? p : null
}
const json = (b: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(b, { status, headers: { 'cache-control': 'no-store', ...headers } })
const signIn = (r: Request, id: number, name: string) => {
  const t = randomBytes(32).toString('hex'); run('UPDATE people SET session=?, last_seen=? WHERE id=?', hash(t), Date.now(), id)
  const secure = r.headers.get('x-forwarded-proto') === 'https' ? '; Secure' : ''
  return { 'set-cookie': `${name}=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${secure}` }
}
const tries = new Map<string, { n: number; t: number }>()
const ipOf = (r: Request, s: any) => r.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? s.requestIP(r)?.address ?? ''
// Only failed attempts count: a whole venue can share one address.
const limit = async <T>(k: string, f: () => T | Promise<T>): Promise<T> => {
  let x = tries.get(k); if (!x || Date.now() - x.t > 60_000) tries.set(k, (x = { n: 0, t: Date.now() }))
  need(x.n < 20, 'Too many attempts. Wait a minute.', 429)
  try { return await f() } catch (e) { if (e instanceof Err && e.status === 401) x.n++; throw e }
}
const nonces = new Map<string, number>()
export const joinMessage = (address: string, nonce: string) => `Crisis Room\n\nConfirm this wallet for your seat at the event.\n\nWallet: ${address}\nNonce: ${nonce}`

async function join(r: Request, b: any) {
  need(isAddress(b.address ?? ''), 'No wallet found.', 400); const address = getAddress(b.address)
  need((nonces.get(b.nonce) ?? 0) > Date.now(), 'This sign-in expired. Try again.', 400); nonces.delete(b.nonce)
  need(await verifyMessage({ address, message: joinMessage(address, b.nonce), signature: b.sig as Hex }).catch(() => false), 'The wallet signature did not match.', 401)
  let did: string
  if (b.token) {
    need(jwks, 'Privy is not configured on this server.', 400)
    const v = await jwtVerify(b.token, jwks, { issuer: 'privy.io', audience: APP! }).catch(() => null); need(v?.payload.sub, 'Your Privy session has expired. Sign in again.', 401); did = v.payload.sub
  } else { need(LOCAL, 'Sign in with Privy.', 401); did = `local:${address}` }
  let p = one('SELECT * FROM people WHERE did=?', did)
  const c = String(b.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (!p) {
    if (!c) return json({ needsCode: true })
    p = one(`SELECT * FROM people WHERE code=? AND role IN ('team','judge')`, c); need(p, 'That code was not recognised. Check it with an organiser.', 401)
    if (b.portal && b.portal !== p.role) throw new Err(409, `That is a ${p.role} code. Use the ${p.role} portal instead.`, { portal: p.role })
    need(!p.did || p.bot_key, 'This code has already been used. Ask an organiser to reset it.')
    need(!p.bot_key || p.wallet == null, 'A simulated player already holds this seat for round 3. Reset the event to take it over.')
    need(!one('SELECT 1 FROM people WHERE address=?', address), 'This wallet already belongs to another seat.')
    run('UPDATE people SET did=?, address=?, bot_key=NULL WHERE id=?', did, address, p.id)
    if (p.wallet != null) G.fund([p.id])
    audit('seat.claim', p.name, null, { address })
  } else need(!c || p.code === c, `You are already signed in as ${p.name}.`)
  need(p.address == null || p.address === address, 'This seat is linked to a different wallet.')
  changed(); return json({ ok: true, role: p.role }, 200, signIn(r, p.id, 'cr_team'))
}

const DIST = resolve(process.env.DIST ?? 'dist')
const streams = new Set<() => void>()
onChange(() => streams.forEach(f => f()))
const server = Bun.serve({
  port: PORT, hostname: HOST, idleTimeout: 60,
  async fetch(r, s) {
    const u = new URL(r.url), path = u.pathname
    if (r.headers.get('x-forwarded-proto') === 'http') return Response.redirect(`https://${r.headers.get('host')}${path}${u.search}`, 301)
    try {
      if (!path.startsWith('/api/')) {
        const f = resolve(DIST, '.' + decodeURIComponent(path))
        const ok = f.startsWith(DIST + sep) && existsSync(f) && path !== '/'
        if (!ok && path.includes('.')) return new Response('Not found', { status: 404 })
        return new Response(Bun.file(ok ? f : `${DIST}/index.html`), { headers: { 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' } })
      }
      const staffRoute = path.startsWith('/api/admin/')
      if (path === '/api/config') return json({ privyAppId: APP, local: LOCAL, chain: { id: C.chain.id, name: C.chain.name, rpc: C.chain.rpcUrls.default.http[0], explorer: C.chain.blockExplorers.default.url } })
      if (path === '/api/public') return json(G.publicView())
      if (path === '/api/nonce') { for (const [k, t] of nonces) if (t < Date.now()) nonces.delete(k); const n = randomBytes(16).toString('hex'); nonces.set(n, Date.now() + 600_000); return json({ nonce: n }) }
      if (path === '/api/events') {
        s.timeout(r, 0)
        let off = () => {}
        return new Response(new ReadableStream({
          start(c) {
            const send = (x: string) => { try { c.enqueue(new TextEncoder().encode(x)) } catch { off() } }
            const tick = () => send('data: change\n\n'), hb = setInterval(() => send('event: beat\ndata: 1\n\n'), 5000)
            off = () => { clearInterval(hb); streams.delete(tick) }; streams.add(tick); tick()
            r.signal.addEventListener('abort', () => off())
          }, cancel() { off() },
        }), { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } })
      }
      const me = who(r, staffRoute)
      if (r.method === 'GET') {
        need(me, 'Sign in first.', 401)
        if (path === '/api/state') { run('UPDATE people SET last_seen=? WHERE id=?', Date.now(), me.id); return json(G.playerView(me)) }
        if (path === '/api/admin/state') return json(G.adminView(me))
        if (path === '/api/admin/export') { withActor({ actor: me.name, device: ipOf(r, s) }, () => audit('export', 'event')); return json(G.exportAll(), 200, { 'content-disposition': 'attachment; filename="crisis-room.json"' }) }
        const m = path.match(/^\/api\/resource\/(\d+)$/)
        if (m) { const f = G.clueResource(me, Number(m[1])); return new Response(f.body, { headers: { 'content-type': f.type, 'content-disposition': `attachment; filename="${f.name}"`, 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" } }) }
        throw new Err(404, 'Not found')
      }
      need(r.method === 'POST', 'Not found', 404)
      // JSON bodies + same-origin check: other sites cannot drive a signed-in browser.
      const origin = r.headers.get('origin'); need(!origin || new URL(origin).host === r.headers.get('host'), 'Wrong origin', 403)
      need(r.headers.get('content-type')?.startsWith('application/json'), 'Expected JSON', 415)
      const b: any = await r.json().catch(() => null); need(b && typeof b === 'object' && !Array.isArray(b), 'Bad request', 400)
      const actor = { actor: me ? `${me.name} (${me.role})` : 'guest', device: `${ipOf(r, s)} ${(r.headers.get('user-agent') ?? '').slice(0, 80)}` }
      if (path === '/api/join') return await limit('j' + ipOf(r, s), () => withActor(actor, () => join(r, b)))
      if (path === '/api/admin/login') {
        const p = await limit('a' + ipOf(r, s), () => { const p = all(`SELECT * FROM people WHERE role IN ('admin','superadmin')`).find(x => same(x.code, String(b.code ?? '').trim().toUpperCase()))
        need(p, 'That passcode was not recognised.', 401); return p }); withActor({ ...actor, actor: p.name }, () => audit('staff.login', p.name)); return json({ ok: true }, 200, signIn(r, p.id, 'cr_staff'))
      }
      need(me, 'Sign in first.', 401)
      if (path === '/api/logout' || path === '/api/admin/logout') { run('UPDATE people SET session=NULL WHERE id=?', me.id); return json({ ok: true }) }
      if (path === '/api/ack') { G.ack(me, Number(b.slot)); return json({ ok: true }) }
      const ik = r.headers.get('idempotency-key'); need(ik && ik.length <= 64, 'Missing idempotency key', 400)
      const key = `${me.id}:${path}:${ik}`, seen = one('SELECT res FROM idem WHERE k=?', key); if (seen) return json(JSON.parse(seen.res))
      const act = staffRoute ? path.slice('/api/admin/'.length) : ''
      const res = await withActor(actor, () => {
        if (staffRoute) { need(Object.hasOwn(G.ADMIN, act), 'Not found', 404); return G.ADMIN[act](b, me) }
        if (path === '/api/bid') return G.placeBid(me, { target: Number(b.target), amount: Number(b.amount), salt: b.salt, nonce: Number(b.nonce), sig: b.sig })
        if (path === '/api/coi') { need(Array.isArray(b.ids), 'Bad request', 400); return G.declareCoi(me, b.ids.map(Number)) }
        need(me.role === 'team', 'Teams only', 403)
        if (path === '/api/hunt/start') return G.r1Start(me)
        if (path === '/api/hunt/answer') return G.r1Answer(me, Number(b.clue), String(b.text ?? ''))
        if (path === '/api/answer') return G.submitAnswer(me, Number(b.slot), String(b.text ?? ''))
        throw new Err(404, 'Not found')
      }) ?? { ok: true }
      run('INSERT OR IGNORE INTO idem VALUES(?,?,?)', key, JSON.stringify(res), Date.now())
      return json(res)
    } catch (e: any) {
      if (e instanceof Err) return json({ error: e.message, ...e.extra }, e.status)
      console.error(e); return json({ error: 'Something went wrong on the server.' }, 500)
    }
  },
})
setInterval(() => { try { G.tick() } catch (e) { console.error(e) } }, 500)
setInterval(() => void botTick(), 1000)
setInterval(() => { void C.refreshGas() }, 60_000); void C.refreshGas()
setInterval(changed, 15_000)
G.resume(); void C.pump()
console.log(`Crisis Room on http://${HOST}:${server.port}  (${APP ? 'Privy' : 'local wallets, no PRIVY_APP_ID'}; relayer ${C.relayer.address})`)
for (const p of all(`SELECT role,name,code FROM people WHERE role IN ('admin','superadmin')`)) console.log(`  ${p.name.padEnd(13)} ${p.code}`)
