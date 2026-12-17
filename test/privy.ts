// Real Privy sign-in (throwaway external wallet) → embedded wallet → seat → sealed bid on testnet. Creates one user in the Privy app.
import { chromium } from 'playwright'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { hexToString, isHex } from 'viem'
import { Database } from 'bun:sqlite'
import { mkdtempSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
const dir = mkdtempSync(tmpdir() + '/crisis-'), U = 'http://localhost:4696', shot = process.env.SHOTS
const srv = Bun.spawn(['bun', 'server/index.ts'], { env: { ...process.env, PORT: '4696', HOST: '127.0.0.1', DATA_DIR: dir, RELAYER_KEY: readFileSync('data/relayer.key', 'utf8').trim() }, stdout: 'ignore', stderr: 'inherit' }); process.on('exit', () => srv.kill()); await Bun.sleep(2000)
const q = (s: string, ...a: any[]) => new Database(`${dir}/crisis.sqlite`, { readonly: true }).query(s).get(...a) as any
const codeOf = (n: string) => q('SELECT code FROM people WHERE name=?', n).code
const staff = async (n: string) => { const r = await fetch(U + '/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: codeOf(n) }) }), c = r.headers.get('set-cookie')!.split(';')[0]
  return async (a: string, b?: any) => { const r = await fetch(U + '/api/admin/' + a, { method: b ? 'POST' : 'GET', headers: { cookie: c, 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() }, body: b && JSON.stringify(b) }); const j = await r.json() as any; if (!r.ok) throw new Error(a + ': ' + j.error); return j } }
const until = async (f: () => Promise<any>, m: string) => { for (let i = 0; i < 150; i++) { if (await f()) return console.log('ok', m); await Bun.sleep(400) } throw new Error('timeout: ' + m) }
const acct = privateKeyToAccount(generatePrivateKey()), b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 420, height: 850 } })).newPage(); p.setDefaultTimeout(45_000)
console.log('external', acct.address); p.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 200)))
p.on('response', async r => { if (r.url().includes('privy.io') && r.status() >= 400) console.log(r.status(), r.request().method(), r.url().slice(0, 110), (await r.text().catch(() => '')).slice(0, 200)) })
await p.exposeFunction('__rpc', async (m: string, a: any[]) => {
  if (m === 'eth_requestAccounts' || m === 'eth_accounts') return [acct.address]
  if (m === 'eth_chainId') return '0x279f'
  if (m === 'personal_sign') return acct.signMessage({ message: isHex(a[0]) ? hexToString(a[0]) : a[0] })
  return null })
await p.addInitScript(() => { const eth = { isMetaMask: true, request: ({ method, params }: any) => (window as any).__rpc(method, params ?? []), on() {}, removeListener() {} }; (window as any).ethereum = eth
  const ann = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail: Object.freeze({ info: { uuid: '350670db-19fa-4704-a166-e52e178b59d2', name: 'MetaMask', icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>', rdns: 'io.metamask' }, provider: eth }) })); addEventListener('eip6963:requestProvider', ann); ann() })
const snap = (n: string) => shot ? p.screenshot({ path: `${shot}/privy-${n}.png` }) : null
try {
  await p.goto(U + '/team'); await p.getByRole('button', { name: /^Sign in/ }).click(); await p.getByText('Continue with a wallet').click(); await p.waitForTimeout(1500); await snap('1'); await p.getByRole('button', { name: /MetaMask/ }).first().click(); await p.waitForTimeout(6000); await snap('2')
  // The dashboard enforces confirmation dialogs, so approve whatever Privy shows.
  const confirm = async () => { const x = p.locator('#privy-dialog button, [role=dialog] button').filter({ hasText: /^(Sign and continue|Sign|Approve|Continue|Confirm)$/ }).first(); if (await x.isVisible().catch(() => false)) { console.log('  privy dialog:', await x.innerText()); await x.click().catch(() => {}) } }
  const waitFor = async (t: any, m: string) => until(async () => { await confirm(); return t.isVisible() }, m)
  await waitFor(p.getByLabel('Team code'), 'privy login, embedded wallet created and signed'); await snap('3')
  await p.getByLabel('Team code').fill(codeOf('Northstar')); await p.getByRole('button', { name: 'Take your seat' }).click(); await waitFor(p.getByText("You're in."), 'seat claimed')
  const me = q(`SELECT did,address FROM people WHERE name='Northstar'`); console.log('user', me.did, 'embedded', me.address, 'differs from external:', me.address !== acct.address)
  const A = await staff('Superadmin'), B = await staff('Admin')
  await A('save_cfg', { s1: 1, s2: 1 }); await A('bots', { on: true }); await Bun.sleep(1500); await A('start_r1', {}); await A('close_r1', {})
  const round = async () => { await until(async () => (await A('state')).slots.filter((s: any) => s.state !== 'scored').every((s: any) => s.ready), 'question ready'); await A('reveal_all', { num: 1 }); const f = p.getByLabel('Your answer'); await f.fill('Name one lead, freeze payouts in 30 minutes, tell all customers by 10:00 and refund the worst hit 200 accounts today.'); await p.getByRole('button', { name: 'Submit final answer' }).click(); await Bun.sleep(1500); await A('lock_all', { num: 1 }) }
  await A('start_s1', {}); await round(); await A('close_s1', {}); await A('request', { kind: 'publish_selection', payload: { ids: [1, 2] } }); await B('decide', { id: (await B('state')).approvals[0].id, approve: true }); await A('start_s2', {}); await round(); await A('lock_s2', {})
  await until(async () => (await A('state')).queue.done >= 2, 'EC minted to the Privy wallet'); await A('start_r3', {}); const next = (await A('state')).pitches.find((x: any) => x.id !== 1).id
  await A('pitch_order', { ids: [next, 1] }).catch(() => {}); await A('open_bidding', { team: (await A('state')).upNext }); await p.getByRole('button', { name: 'Seal bid', exact: true }).click(); await p.waitForTimeout(2500); await snap('4')
  await waitFor(p.getByText('Sealed on chain'), 'bid signed by Privy wallet and sealed on Monad'); console.log('tx', q('SELECT seal_tx FROM bids WHERE investor=1').seal_tx); await snap('5')
} catch (e: any) { console.log('FAILED', e.message.slice(0, 400)); await snap('fail'); console.log((await p.innerText('body')).slice(0, 700)) }
await b.close(); process.exit(0)
