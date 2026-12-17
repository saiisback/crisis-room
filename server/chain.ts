import { createPublicClient, createWalletClient, http, defineChain, encodeAbiParameters, keccak256, encodeFunctionData, encodeDeployData, recoverTypedDataAddress, type Hex, type Address } from 'viem'
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import art from '../contracts/EquityWars.json'
import { all, one, run, get, set, changed } from './db'

export const chain = defineChain({
  id: Number(process.env.CHAIN_ID ?? 10143), name: process.env.CHAIN_NAME ?? 'Monad Testnet',
  nativeCurrency: { name: 'MON', symbol: process.env.CHAIN_SYMBOL ?? 'MON', decimals: 18 },
  rpcUrls: { default: { http: [process.env.RPC_URL ?? 'https://testnet-rpc.monad.xyz'] } },
  blockExplorers: { default: { name: 'Explorer', url: process.env.EXPLORER_URL ?? 'https://testnet.monadvision.com' } }, testnet: true })
const keyFile = `${process.env.DATA_DIR ?? 'data'}/relayer.key`
if (!process.env.RELAYER_KEY && !existsSync(keyFile)) writeFileSync(keyFile, generatePrivateKey(), { mode: 0o600 })
export const relayer = privateKeyToAccount((process.env.RELAYER_KEY ?? readFileSync(keyFile, 'utf8').trim()) as Hex)
const pub = createPublicClient({ chain, transport: http(undefined, { retryCount: 3, timeout: 15_000 }), pollingInterval: 500 })
const wal = createWalletClient({ chain, account: relayer, transport: http(undefined, { timeout: 15_000 }) })
const abi = art.abi as any
export const contract = () => get<Address | null>('contract', null)

export const commitmentOf = (c: Address, investor: Address, target: number, amount: number, salt: Hex) =>
  keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'uint16' }, { type: 'uint64' }, { type: 'bytes32' }], [c, investor, target, BigInt(amount), salt]))
export const bidTypedData = (verifyingContract: Address, m: { investor: Address; target: number; commitment: Hex; nonce: number }) => ({
  domain: { name: 'CrisisRoom', version: '1', chainId: chain.id, verifyingContract },
  types: { SealedBid: [{ name: 'investor', type: 'address' }, { name: 'target', type: 'uint16' }, { name: 'commitment', type: 'bytes32' }, { name: 'nonce', type: 'uint64' }] },
  primaryType: 'SealedBid' as const, message: { ...m, nonce: BigInt(m.nonce) } })
export const bidSigner = (d: ReturnType<typeof bidTypedData>, signature: Hex) => recoverTypedDataAddress({ ...d, signature })

/* One durable, strictly ordered queue: open → seals → lock → … reaches the chain in the order the event happened.
   A failed job stops the queue until an admin retries it, so nothing is ever skipped. */
export const enqueue = (kind: string, payload: object = {}) => { run('INSERT INTO jobs(kind,payload,at) VALUES(?,?,?)', kind, JSON.stringify(payload), Date.now()); void pump() }
const done: Record<string, (p: any, hash: Hex) => void> = {}
export const onDone = (kind: string, f: (p: any, hash: Hex) => void) => { done[kind] = f }
const big = (_: string, v: any) => v
const call = (fn: string, args: any[]) => ({ to: need2(contract()), data: encodeFunctionData({ abi, functionName: fn, args }) })
function need2(a: Address | null): Address { if (!a) throw new Error('Contract is not deployed'); return a }

function build(kind: string, ps: any[]): { to?: Address; data: Hex } {
  const p = ps[0]
  switch (kind) {
    case 'deploy': return { data: encodeDeployData({ abi, bytecode: art.bytecode as Hex, args: [] }) }
    case 'fund': return call('fund', [p.who, p.teams, p.amounts.map(BigInt)])
    case 'window_open': return call('openWindow', [p.team])
    case 'window_lock': return call('lockWindow', [p.team])
    case 'commit': return call('commit', [ps.map(x => ({ ...x, nonce: BigInt(x.nonce) }))])
    case 'close': return call('closeBidding', [])
    case 'open_bids': return call('open', [p.items.map((x: any) => ({ ...x, amount: BigInt(x.amount) }))])
    case 'void': return call('setVoided', [p.investor, p.target, p.voided, p.reason])
    case 'result': return call('publishResult', [p.hash, p.ranking])
  }
  throw new Error(`unknown job ${kind}`)
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let busy = false, nonce = 0, stopped = false
export const stop = () => { stopped = true }
export async function pump() {
  if (busy || stopped) return
  busy = true
  try {
    for (;;) {
      const j = one(`SELECT * FROM jobs WHERE status<>'done' ORDER BY id LIMIT 1`)
      if (!j || j.status === 'failed') break
      let batch = [j]
      if (j.kind === 'commit' && !j.hash) {
        for (const x of all(`SELECT * FROM jobs WHERE id>? AND status<>'done' ORDER BY id LIMIT 24`, j.id)) { if (x.kind !== 'commit' || x.hash) break; batch.push(x) }
      } else if (j.hash) batch = all(`SELECT * FROM jobs WHERE hash=? AND status<>'done' ORDER BY id`, j.hash)
      const ids = batch.map(x => x.id).join(','), ps = batch.map(x => JSON.parse(x.payload, big))
      try {
        const { hash, address } = await send(j.kind, ps, j.hash, h => run(`UPDATE jobs SET hash=?, status='sent' WHERE id IN (${ids})`, h))
        if (j.kind === 'deploy') set('contract', address)
        run(`UPDATE jobs SET status='done', error=NULL WHERE id IN (${ids})`)
        // A job removed by an event reset must not write into the new event.
        if (one('SELECT 1 FROM jobs WHERE id=?', j.id)) ps.forEach(p => done[j.kind]?.(p, hash))
      } catch (e: any) {
        gas = await pub.getBalance({ address: relayer.address }).catch(() => gas)
        const why = gas < 5n * 10n ** 16n ? `The relayer is out of gas (${(Number(gas) / 1e18).toFixed(3)} ${chain.nativeCurrency.symbol} left).` : String(e.details ?? e.shortMessage ?? e.message)
        console.error('chain job failed', j.kind, why)
        run(`UPDATE jobs SET status='failed', error=? WHERE id IN (${ids})`, why.slice(0, 300))
      }
      changed()
    }
  } finally { busy = false }
}
async function send(kind: string, ps: any[], prior: Hex | null, sent: (h: Hex) => void) {
  let hash = prior
  if (hash) {
    const r = await pub.waitForTransactionReceipt({ hash, timeout: 20_000 }).catch(() => null)
    if (r?.status === 'success') return { hash, address: r.contractAddress }
    hash = null
  }
  for (let attempt = 1; ; attempt++) {
    try {
      const tx = build(kind, ps)
      const gas = await pub.estimateGas({ account: relayer, ...tx })
      nonce = Math.max(nonce, await pub.getTransactionCount({ address: relayer.address, blockTag: 'pending' }))
      hash = await wal.sendTransaction({ ...tx, gas: (gas * 11n) / 10n, nonce } as any)
      nonce++; sent(hash!)
      const r = await pub.waitForTransactionReceipt({ hash: hash!, timeout: 45_000 })
      if (r.status !== 'success') throw new Error('transaction reverted')
      return { hash: hash!, address: r.contractAddress }
    } catch (e) {
      if (attempt >= 4) throw e
      nonce = 0
      await sleep(1200 * attempt) // public RPC nodes can lag a block behind each other
      if (hash) { const r = await pub.getTransactionReceipt({ hash }).catch(() => null); if (r?.status === 'success') return { hash, address: r.contractAddress } }
    }
  }
}
export const retry = () => { run(`UPDATE jobs SET status=CASE WHEN hash IS NULL THEN 'pending' ELSE 'sent' END, error=NULL WHERE status='failed'`); void pump() }
export const chainRaised = async (teams: number[]) => Promise.all(teams.map(async t => {
  const [j, m] = await Promise.all(['judgeRaised', 'teamRaised'].map(functionName => pub.readContract({ address: need2(contract()), abi, functionName, args: [t] })))
  return { id: t, judgeEC: Number(j), teamEC: Number(m) } }))

let gas = 0n
export const gasBalance = () => Number(gas) / 1e18
export async function refreshGas() {
  gas = await pub.getBalance({ address: relayer.address }).catch(() => gas)
  if (gas < 3n * 10n ** 18n && chain.id === 10143) await faucet().catch(e => console.error('faucet:', e.message))
  // Jobs are safe to repeat (the contract rejects duplicates), so a stopped queue heals itself once the cause is gone.
  if (gas > 5n * 10n ** 16n && one(`SELECT 1 FROM jobs WHERE status='failed'`)) retry()
}
let nextFaucet = 0
export async function faucet() {
  if (Date.now() < nextFaucet) return
  nextFaucet = Date.now() + 600_000
  const r = await fetch('https://agents.devnads.com/v1/faucet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chainId: chain.id, address: relayer.address }), signal: AbortSignal.timeout(20_000) })
  // Asking again every few minutes only keeps a rate limit alive.
  if (r.status === 429) nextFaucet = Date.now() + (Number(r.headers.get('retry-after')) * 1000 || 6 * 3_600_000)
  console.log('faucet', r.status, (await r.text()).slice(0, 200))
  gas = await pub.getBalance({ address: relayer.address })
}
