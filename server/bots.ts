// Rehearsal players. They fill unclaimed seats and go through the same functions as people do.
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { toHex, type Hex } from 'viem'
import { all, one, run, get, changed } from './db'
import * as G from './game'
import * as C from './chain'
import { maxBid } from './rules'
const due = new Map<string, number>()
const at = (k: string, lo: number, hi: number) => { const key = `${get('epoch')}:${k}`; if (!due.has(key)) due.set(key, Date.now() + (lo + Math.random() * (hi - lo)) * 1000); return Date.now() >= due.get(key)! }
const A = ['Freeze the affected service within 30 minutes, name one incident lead, and message every customer by 10:00 with what we know. Pay the worst affected 200 accounts from reserve today. Publish an update every two hours until it is fixed.',
  'Call the top 20 customers first, then post a public status page. Split the team in two: one fixes the cause, one handles people. Budget 40,000 for refunds and report the recovery rate daily.',
  'We refuse the quick deal. We will bring in an outside reviewer in 48 hours, keep staff paid, cut marketing by 60% for a quarter and track weekly retention against a 95% target.',
  'Tell the team the truth this morning, pause the rollout, and move orders to our backup partner even at 12% higher cost. If volume is not back to 80% by Thursday we trigger the second supplier.',
  'We would wait and see what happens and then talk to customers about it when things are more clear.']
let busy = false
export async function botTick() {
  if (busy || !get('bots', false)) return
  busy = true
  try {
    const ph = G.phase()
    for (const p of all(`SELECT * FROM people WHERE role IN ('team','judge') AND did IS NULL`)) {
      const k = generatePrivateKey(), address = privateKeyToAccount(k).address
      run('UPDATE people SET did=?, address=?, bot_key=?, bot=1, coi_declared=1 WHERE id=?', `bot:${address}`, address, k, p.id)
      if (p.wallet != null) G.fund([p.id]); changed()
    }
    run(`UPDATE people SET coi_declared=1 WHERE bot=1 AND coi_declared=0`)
    for (const p of all('SELECT * FROM people WHERE bot=1')) try {
      if (ph === 'r1_live' && p.role === 'team' && (p.wild == null || p.r1_start)) {
        if (!p.r1_start) G.r1Start(p)
        else if (!p.r1_finish && at(`r1:${p.id}:${p.r1_index}`, 3, 12)) { const c = all('SELECT * FROM clues ORDER BY ord,id')[p.r1_index]; G.r1Answer(p, c.id, c.answer.split('|')[0]) }
      } else if (p.r2 && (ph === 's1_live' || (ph === 's2_live' && p.qualified)) && p.role === 'team') {
        const s = one(`SELECT * FROM slots s WHERE domain=? AND session=? AND state='live' AND NOT EXISTS(SELECT 1 FROM answers WHERE slot=s.id AND team=?)`, p.domain, ph === 's2_live' ? 2 : 1, p.id)
        if (s) { G.ack(p, s.id); if (at(`q:${s.id}:${p.id}`, 2, 9)) G.submitAnswer(p, s.id, A[Math.floor(Math.random() * A.length)]) }
      } else if (ph === 'r3_live') {
        const t = one(`SELECT * FROM people WHERE pitch_state='open'`), c = C.contract(), cap = maxBid(p.remaining ?? 0)
        if (t && c && t.id !== p.id && cap >= 500 && !one('SELECT 1 FROM bids WHERE investor=? AND target=?', p.id, t.id) && at(`b:${t.id}:${p.id}`, 1, 7)) {
          const amount = Math.max(500, Math.floor((cap * (0.3 + Math.random() * 0.6)) / 100) * 100), salt = toHex(crypto.getRandomValues(new Uint8Array(32)))
          const commitment = C.commitmentOf(c, p.address, t.id, amount, salt), sig = await privateKeyToAccount(p.bot_key as Hex).signTypedData(C.bidTypedData(c, { investor: p.address, target: t.id, commitment, nonce: 1 }))
          await G.placeBid(p, { target: t.id, amount, salt, nonce: 1, sig })
        }
      }
    } catch (e) { console.error('bot', p.name, (e as Error).message) }
  } finally { busy = false }
}
