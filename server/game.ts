import { keccak256, toHex, isHex, type Hex, type Address } from 'viem'
import { all, one, run, get, set, db, audit, changed, need, Err, withActor } from './db'
import { cfg, domain, domainsInUse, template, code, DOMAINS, resource, DEFAULTS } from './seed'
import * as R from './rules'
import * as ai from './ai'
import * as C from './chain'

const GRACE = 5000
const now = () => Date.now()
export type Person = any
export type Phase = 'not_started' | 'r1_live' | 'r1_closed' | 's1_live' | 's1_closed' | 'qualified' | 's2_live' | 's2_locked' | 'r3_live' | 'r3_revealing' | 'r3_revealed' | 'published'
export const phase = () => get<Phase>('phase')
const inPhase = (...p: Phase[]) => need(p.includes(phase()), `Not available at this stage (${phase().replace(/_/g, ' ')}).`)
const go = (p: Phase) => { const b = phase(); set('phase', p); audit('phase', 'event', b, p); changed() }
const teams = () => all<Person>(`SELECT * FROM people WHERE role='team' ORDER BY id`)
export const person = (id: number) => one<Person>('SELECT * FROM people WHERE id=?', id)
const nameOf = (id: number) => person(id)?.name ?? `#${id}`
const snap = (round: number, rows: { id: number; score: number; rank: number }[]) => rows.forEach(r => run('INSERT OR IGNORE INTO snapshots VALUES(?,?,?,?)', round, r.id, r.score, r.rank))

/* ───────── Round 1 ───────── */
const clueList = () => all('SELECT * FROM clues ORDER BY ord,id')
export function r1Start(p: Person) {
  inPhase('r1_live'); if (p.r1_start) return
  run('UPDATE people SET r1_start=? WHERE id=? AND r1_start IS NULL', now(), p.id); changed()
}
export function r1Answer(p: Person, clueId: number, text: string) {
  inPhase('r1_live'); need(p.r1_start && !p.r1_finish, 'The hunt is not running for your team.')
  const cs = clueList(), c = cs[p.r1_index]
  need(c && c.id === clueId, 'That is not your current clue.', 403)
  const ok = c.answer.split('|').some((a: string) => R.normAnswer(a) === R.normAnswer(text))
  if (!ok) return { correct: false }
  const last = p.r1_index + 1 >= cs.length
  run('UPDATE people SET r1_index=r1_index+1, r1_finish=? WHERE id=? AND r1_index=?', last ? now() : null, p.id, p.r1_index)
  changed(); return { correct: true, finished: last }
}
export function clueResource(p: Person, clueId: number) {
  const i = clueList().findIndex(c => c.id === clueId), c = clueList()[i]
  need(c?.resource && p.r1_start && i <= p.r1_index, 'Not found', 404)
  return { name: c.resource, ...resource(c.resource)! }
}
const r1Board = () => teams().map(t => ({ id: t.id, name: t.name, time: t.r1_finish ? t.r1_finish - t.r1_start : null, index: t.r1_index, start: t.r1_start }))
  .sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity) || b.index - a.index || (a.start ?? Infinity) - (b.start ?? Infinity) || a.id - b.id)

/* ───────── Round 2 ───────── */
const session = () => (phase() === 's2_live' ? 2 : 1)
const eligible = (s: any) => teams().filter(t => t.domain === s.domain && (s.session === 1 || t.qualified))
const slot = (id: number) => { const s = one('SELECT * FROM slots WHERE id=?', id); need(s, 'Question not found', 404); return s }
const makeSlots = (ses: number, n: number, doms: string[]) => { for (const d of doms) for (let i = 1; i <= n; i++) run('INSERT INTO slots(session,num,domain) VALUES(?,?,?)', ses, i, d) }
async function generate(s: any) {
  const epoch = get('epoch')
  await Promise.all(eligible(s).map(async t => {
    const prev = one(`SELECT a.* FROM answers a JOIN slots s ON s.id=a.slot WHERE a.team=? ORDER BY s.session DESC, s.num DESC LIMIT 1`, t.id)
    const q = await ai.nextQuestion(t.domain, s.session, s.num, prev?.text ?? '', prev?.xp ?? 0)
    if (get('epoch') === epoch) run('INSERT OR IGNORE INTO prompts(slot,team,text,source) VALUES(?,?,?,?)', s.id, t.id, q.text, q.source)
  }))
  changed()
}
const ready = (s: any) => { const e = eligible(s), n = one('SELECT count(*) n FROM prompts WHERE slot=?', s.id).n; return e.length > 0 && n >= e.length }
function reveal(s: any) {
  need(['draft', 'armed'].includes(s.state), 'Already revealed.')
  need(ready(s), 'This question is still being prepared.')
  need(!one(`SELECT 1 FROM slots WHERE session=? AND domain=? AND num<? AND state<>'scored'`, s.session, s.domain, s.num), 'Score the previous question first.')
  run(`UPDATE slots SET state='live', auto_at=NULL, revealed_at=?, closes_at=? WHERE id=?`, now(), now() + cfg().window * 1000, s.id)
  audit('question.reveal', `S${s.session} Q${s.num} ${s.domain}`, s.state, 'live'); changed()
}
function lockSlot(s: any) {
  need(s.state === 'live', 'The question is not live.')
  run(`UPDATE slots SET state='answer_locked' WHERE id=?`, s.id)
  for (const t of eligible(s)) run(`INSERT OR IGNORE INTO answers(slot,team,text,at,status,accuracy,creativity,conciseness,xp,flags,scorer) VALUES(?,?,'',?,'scored',0,0,0,0,'["no_answer"]','rule')`, s.id, t.id, s.closes_at)
  audit('question.lock', `S${s.session} Q${s.num} ${s.domain}`, 'live', 'answer_locked'); settle(s.id); changed()
}
function settle(id: number) {
  const s = slot(id)
  if (s.state !== 'answer_locked' || one(`SELECT 1 FROM answers WHERE slot=? AND status<>'scored'`, id)) return
  run(`UPDATE slots SET state='scored' WHERE id=?`, id)
  const n = one('SELECT * FROM slots WHERE session=? AND domain=? AND num=?', s.session, s.domain, s.num + 1)
  if (n) void generate(n)
  changed()
}
export function submitAnswer(p: Person, slotId: number, text: string) {
  inPhase('s1_live', 's2_live')
  const s = slot(slotId)
  need(p.domain === s.domain && (s.session === 1 || p.qualified), 'Your team is not in this session.', 403)
  need(s.state === 'live' && now() <= s.closes_at + GRACE, 'The answer window has closed.')
  need(text.trim(), 'Write an answer first.', 400); need(text.length <= 8000, 'That answer is too long.', 400)
  need(!one('SELECT 1 FROM answers WHERE slot=? AND team=?', slotId, p.id), 'Your team has already answered this question.')
  const r = run(`INSERT INTO answers(slot,team,text,at,status,spot) VALUES(?,?,?,?,'scoring',?)`, slotId, p.id, text.trim(), Math.min(now(), s.closes_at), Math.random() < .1 ? 1 : 0)
  changed(); void score(Number(r.lastInsertRowid)); return { ok: true }
}
function putScore(a: any, raw: R.Scores, meta: { rationale: string; flags: string[]; by: string }) {
  const zero = R.looksInjected(a.text) || meta.flags.includes('injection')
  const s = zero ? { accuracy: 0, creativity: 0, conciseness: 0 } : R.applyCaps(a.text, raw)
  const flags = [...new Set([...meta.flags, ...(zero ? ['injection'] : [])])]
  run(`UPDATE answers SET status='scored',accuracy=?,creativity=?,conciseness=?,xp=?,rationale=?,flags=?,scorer=? WHERE id=?`, s.accuracy, s.creativity, s.conciseness, R.xpOf(s, cfg().weights), meta.rationale, JSON.stringify(flags), meta.by, a.id)
  settle(a.slot); changed()
}
async function score(id: number) {
  const a = one('SELECT a.*, s.domain, s.session, s.num FROM answers a JOIN slots s ON s.id=a.slot WHERE a.id=?', id); if (!a) return
  if (R.looksInjected(a.text)) return putScore(a, { accuracy: 0, creativity: 0, conciseness: 0 }, { rationale: 'Tried to instruct the judge.', flags: ['injection'], by: 'rule' })
  const prev = one(`SELECT a.text FROM answers a JOIN slots s ON s.id=a.slot WHERE a.team=? AND (s.session<? OR (s.session=? AND s.num<?)) ORDER BY s.session DESC,s.num DESC LIMIT 1`, a.team, a.session, a.session, a.num)
  const q = one('SELECT text FROM prompts WHERE slot=? AND team=?', a.slot, a.team)
  try {
    const j = await ai.judge(a.team, a.domain, q.text, prev?.text ?? '', a.text)
    if (one(`SELECT 1 FROM answers WHERE id=? AND status='scoring' AND text=?`, id, a.text)) putScore(a, j, j)
  } catch (e) { run(`UPDATE answers SET status='manual', rationale=? WHERE id=? AND status='scoring'`, (e as Error).message.slice(0, 200), id); changed() }
}
const xp = (team: number, ses?: number) => one(`SELECT coalesce(sum(a.xp),0) x, coalesce(sum(a.at-s.revealed_at),0) t FROM answers a JOIN slots s ON s.id=a.slot WHERE a.team=? ${ses ? `AND s.session=${ses}` : ''}`, team) as { x: number; t: number }
const s1Board = () => teams().map(t => { const v = xp(t.id, 1); return { id: t.id, name: t.name, domain: t.domain, xp: v.x, time: v.t } }).sort((a, b) => b.xp - a.xp || a.time - b.time || a.id - b.id)
const noneLive = (ses: number) => { need(!one(`SELECT 1 FROM slots WHERE session=? AND state IN ('live','answer_locked')`, ses), 'Lock and score the open questions first.'); run(`UPDATE slots SET state='draft', auto_at=NULL WHERE session=? AND state='armed'`, ses) }

/* ───────── Round 3 ───────── */
const pitches = () => teams().filter(t => t.pitch_order != null).sort((a, b) => a.pitch_order - b.pitch_order)
const investors = () => all<Person>(`SELECT * FROM people WHERE role IN ('team','judge') AND wallet IS NOT NULL`)
const coi = (p: Person): number[] => JSON.parse(p.coi)
const targetsFor = (p: Person) => pitches().filter(t => t.id !== p.id && !coi(p).includes(t.id))
const backed = (id: number) => one('SELECT count(*) n FROM bids WHERE investor=?', id).n as number
const needs = (p: Person) => Math.max(0, Math.min(R.MIN_BACKS, targetsFor(p).length) - backed(p.id))
const canBid = (p: Person) => !!p.address && R.maxBid(p.remaining ?? 0) >= R.MIN_BID
export function fund(ids: number[]) {
  const ps = ids.map(person).filter(p => p.address && p.wallet > 0)
  if (ps.length) C.enqueue('fund', { who: ps.map(p => p.address), teams: ps.map(p => (p.role === 'team' ? p.id : 0)), amounts: ps.map(p => p.wallet) })
}
export function declareCoi(p: Person, ids: number[]) {
  need(p.role === 'judge', 'Judges only', 403); inPhase('not_started', 'r1_live', 'r1_closed', 's1_live', 's1_closed', 'qualified', 's2_live', 's2_locked', 'r3_live')
  need(ids.every(i => person(i)?.role === 'team'), 'Unknown team', 400)
  need(!ids.some(i => one('SELECT 1 FROM bids WHERE investor=? AND target=?', p.id, i)), 'You have already invested in that team. Ask an admin to void the bid.')
  run('UPDATE people SET coi=?, coi_declared=1 WHERE id=?', JSON.stringify(ids), p.id); audit('judge.coi', p.name, coi(p), ids); changed()
}
export async function placeBid(p0: Person, b: { target: number; amount: number; salt: Hex; nonce: number; sig: Hex }) {
  inPhase('r3_live')
  const c = C.contract(); need(c, 'The bid contract is still being deployed. Try again in a moment.')
  need(isHex(b.salt) && b.salt.length === 66 && isHex(b.sig), 'Bad bid', 400)
  const commitment = C.commitmentOf(c, p0.address, b.target, Number(b.amount) || 0, b.salt)
  const signer = await C.bidSigner(C.bidTypedData(c, { investor: p0.address, target: b.target, commitment, nonce: b.nonce }), b.sig).catch(() => null)
  need(signer?.toLowerCase() === p0.address?.toLowerCase(), 'This bid was not signed by your team wallet.', 403)
  db.transaction(() => {
    const p = person(p0.id), t = person(b.target)
    need(p.wallet, 'You have no investment budget.', 403)
    need(t?.role === 'team' && t.pitch_order != null, 'That team is not pitching.', 404)
    need(t.id !== p.id, 'You cannot invest in your own team.', 403)
    need(!coi(p).includes(t.id), 'You recused yourself from this team.', 403)
    need(p.role !== 'judge' || p.coi_declared, 'Declare conflicts of interest before bidding.')
    const closes = get<number | null>('pitch_closing', null)
    need(t.pitch_state === 'open' || (t.pitch_state === 'closing' && closes && now() <= closes), 'Bidding on this team is closed.')
    const old = one('SELECT * FROM bids WHERE investor=? AND target=?', p.id, t.id)
    need(b.nonce === (old?.nonce ?? 0) + 1, 'This bid was already replaced. Refresh and try again.')
    const free = p.remaining + (old?.amount ?? 0), bad = R.bidError(b.amount, free)
    need(!bad, bad ?? '', 422)
    need(run('UPDATE people SET remaining=remaining+?-? WHERE id=? AND remaining+?>=?', old?.amount ?? 0, b.amount, p.id, old?.amount ?? 0, b.amount).changes === 1, 'Not enough budget.', 422)
    run(`INSERT INTO bids(investor,target,amount,salt,commitment,nonce,at) VALUES(?,?,?,?,?,?,?)
      ON CONFLICT(investor,target) DO UPDATE SET amount=excluded.amount,salt=excluded.salt,commitment=excluded.commitment,nonce=excluded.nonce,at=excluded.at,seal_tx=NULL`, p.id, t.id, b.amount, b.salt, commitment, b.nonce, now())
    C.enqueue('commit', { investor: p.address, target: t.id, commitment, nonce: b.nonce, sig: b.sig, id: p.id })
  })()
  changed(); return { ok: true }
}
const rows = (): R.BidRow[] => all(`SELECT b.*, p.role, p.wallet FROM bids b JOIN people p ON p.id=b.investor WHERE voided=0`).map(b => ({ investor: b.investor, target: b.target, amount: b.amount, judge: b.role === 'judge', start: b.wallet }))
const standings = () => R.finalScores(pitches().map(t => t.id), rows(), Object.fromEntries(teams().filter(t => t.tiebreak != null).map(t => [t.id, t.tiebreak])))
const results = () => {
  const { ranked, unresolved } = standings(), rankOf = Object.fromEntries(ranked.map(r => [r.id, r.rank]))
  const finalist = new Set(pitches().map(t => t.id))
  return { ranked: ranked.map(r => ({ ...r, name: nameOf(r.id) })), unresolved,
    investors: R.bestInvestor(rows().filter(b => b.judge || finalist.has(b.investor)), rankOf).map(i => ({ ...i, name: nameOf(i.id), role: person(i.id).role })) }
}
C.onDone('commit', (p, h) => void run('UPDATE bids SET seal_tx=? WHERE investor=? AND target=? AND nonce=?', h, p.id, p.target, p.nonce))
C.onDone('open_bids', (p, h) => {
  for (const i of p.items) run('UPDATE bids SET open_tx=? WHERE investor=(SELECT id FROM people WHERE address=?) AND target=?', h, i.investor, i.target)
  if (p.last) void verifyReveal()
})
C.onDone('void', p => { void run('UPDATE bids SET pending=0 WHERE investor=? AND target=?', p.id, p.target); changed() })
C.onDone('result', (_, h) => set('result_tx', h))
export async function verifyReveal() {
  // Do not open the results until the chain agrees with the server on every total.
  for (let i = 0; i < 8; i++) {
    const { ranked } = standings()
    const on = await C.chainRaised(ranked.map(r => r.id)).catch(() => [])
    if (on.length === ranked.length && ranked.every(r => { const x = on.find(o => o.id === r.id)!; return x.judgeEC === r.judgeEC && x.teamEC === r.teamEC })) {
      if (phase() === 'r3_revealing') { set('chain_match', true); go('r3_revealed') }
      return
    }
    await new Promise(r => setTimeout(r, 1500))
  }
  set('chain_match', false); changed()
}

/* ───────── Admin ───────── */
type A = Record<string, any>
const KINDS: Record<string, { superadmin: boolean; run: (p: A, reason: string) => void }> = {
  publish_selection: { superadmin: false, run: p => {
    inPhase('s1_closed'); run(`UPDATE people SET qualified=0`)
    for (const id of p.ids) run(`UPDATE people SET qualified=1 WHERE id=? AND role='team'`, id)
    audit('selection.publish', 'session 2', s1Board().slice(0, cfg().K).map(t => t.name), p.ids.map(nameOf)); go('qualified')
  } },
  unlock_selection: { superadmin: true, run: (_, reason) => { inPhase('qualified'); audit('selection.unlock', 'session 2', teams().filter(t => t.qualified).map(t => t.name), null, reason); run('UPDATE people SET qualified=0'); go('s1_closed') } },
  void_bid: { superadmin: true, run: (p, reason) => voidBid(p.id, true, reason) },
  reinstate_bid: { superadmin: true, run: (p, reason) => voidBid(p.id, false, reason) },
}
function voidBid(id: number, v: boolean, reason: string) {
  inPhase('r3_revealed')
  const b = one('SELECT * FROM bids WHERE id=?', id); need(b && !!b.voided !== v && !b.pending, 'That bid cannot be changed.')
  db.transaction(() => {
    need(run('UPDATE people SET remaining=remaining+? WHERE id=? AND remaining+?>=0', v ? b.amount : -b.amount, b.investor, v ? b.amount : -b.amount).changes, 'Not enough budget left to reinstate this bid.')
    run('UPDATE bids SET voided=?, void_reason=?, pending=1 WHERE id=?', v ? 1 : 0, reason, id)
  })()
  audit(v ? 'bid.void' : 'bid.reinstate', `${nameOf(b.investor)} → ${nameOf(b.target)}`, { amount: b.amount, voided: !v }, { voided: v }, reason)
  C.enqueue('void', { investor: person(b.investor).address, target: b.target, voided: v, reason, id: b.investor }); changed()
}
const reason = (b: A) => { need(String(b.reason ?? '').trim().length >= 3, 'Give a reason.', 400); return String(b.reason).trim().slice(0, 300) }
const setup = () => inPhase('not_started')
const str = (v: any, max = 200) => { const s = String(v ?? '').trim(); need(s && s.length <= max, 'Fill in every field.', 400); return s }
const inRange = (v: any, lo: number, hi: number, label: string) => { const n = Number(v); need(Number.isFinite(n) && n >= lo && n <= hi, `${label} must be between ${lo.toLocaleString('en-US')} and ${hi.toLocaleString('en-US')}.`, 400); return n }

export const ADMIN: Record<string, (b: A, me: Person) => any> = {
  start_r1() { setup(); need(teams().length >= 2, 'Add at least two teams.'); need(clueList().length, 'Add at least one clue.'); go('r1_live') },
  close_r1() {
    inPhase('r1_live'); const b = r1Board(), min = b[0]?.time ?? 1
    snap(1, b.map((t, i) => ({ id: t.id, score: R.growth1(min, t.time), rank: i + 1 }))); go('r1_closed')
  },
  start_s1() {
    inPhase('r1_closed'); makeSlots(1, cfg().s1, domainsInUse())
    for (const s of all('SELECT * FROM slots WHERE session=1 AND num=1')) for (const t of eligible(s)) run('INSERT INTO prompts(slot,team,text,source) VALUES(?,?,?,?)', s.id, t.id, template(s.domain, 1, 1), 'template')
    go('s1_live')
  },
  close_s1() { inPhase('s1_live'); noneLive(1); need(one(`SELECT 1 FROM slots WHERE session=1 AND state='scored'`), 'Ask at least one question first.'); go('s1_closed') },
  start_s2() { inPhase('qualified'); makeSlots(2, cfg().s2, [...new Set(teams().filter(t => t.qualified).map(t => t.domain as string))]); go('s2_live'); for (const s of all('SELECT * FROM slots WHERE session=2 AND num=1')) void generate(s) },
  lock_s2(b) {
    inPhase('s2_live'); noneLive(2)
    const floor = b.floor == null ? cfg().floor : inRange(b.floor, 6000, 10_000, 'The floor'), xs = teams().map(t => ({ id: t.id, xp: xp(t.id).x, qualified: !!t.qualified }))
    const out = R.normalize(xs, floor)
    for (const o of out) { const q = !!person(o.id).qualified; need(o.budget >= 0 && o.budget <= R.CAP && (q || o.budget < 6000), 'Budget invariant failed', 500); run('UPDATE people SET wallet=?, remaining=? WHERE id=?', o.budget, o.budget, o.id) }
    run(`UPDATE people SET wallet=?, remaining=? WHERE role='judge'`, cfg().judgeWallet, cfg().judgeWallet)
    const order = [...out].sort((a, c) => c.score - a.score || xs.find(x => x.id === c.id)!.xp - xs.find(x => x.id === a.id)!.xp)
    snap(2, order.map((o, i) => ({ id: o.id, score: o.score, rank: i + 1 })))
    ;[...order].reverse().forEach((o, i) => run('UPDATE people SET pitch_order=? WHERE id=?', i, o.id))
    audit('budgets.freeze', 'round 3', { floor }, out.map(o => ({ team: nameOf(o.id), budget: o.budget })))
    C.enqueue('deploy'); fund(investors().map(i => i.id)); go('s2_locked')
  },
  start_r3() { inPhase('s2_locked'); need(pitches().length >= 2, 'At least two teams must pitch.'); go('r3_live') },
  pitch_order(b) {
    inPhase('s2_locked', 'r3_live'); const ids: number[] = b.ids
    need(Array.isArray(ids) && new Set(ids).size === ids.length && ids.every(i => person(i)?.role === 'team'), 'Bad order', 400)
    const past = pitches().filter(t => t.pitch_state !== 'queued').map(t => t.id)
    need(past.every((id, i) => ids[i] === id), 'Teams that already pitched keep their place.')
    need(ids.length >= 2, 'At least two teams must pitch.')
    audit('pitch.order', 'round 3', pitches().map(t => t.name), ids.map(nameOf))
    run('UPDATE people SET pitch_order=NULL'); ids.forEach((id, i) => run('UPDATE people SET pitch_order=? WHERE id=?', i, id)); changed()
  },
  open_bidding(b) {
    inPhase('r3_live'); need(!pitches().some(t => ['open', 'closing'].includes(t.pitch_state)), 'Another bidding window is open.')
    const t = pitches().find(t => t.pitch_state === 'queued'); need(t && t.id === b.team, 'That team is not next.')
    run(`UPDATE people SET pitch_state='open' WHERE id=?`, t.id); audit('bidding.open', t.name); C.enqueue('window_open', { team: t.id }); changed()
  },
  lock_bids(b) {
    inPhase('r3_live'); const t = person(b.team); need(t?.pitch_state === 'open', 'Bidding is not open for that team.')
    const left = pitches().filter(x => x.pitch_state === 'queued').map(x => x.id)
    const short = investors().filter(i => canBid(i) && needs(i) > targetsFor(i).filter(x => left.includes(x.id)).length)
    if (short.length && !b.force) throw new Err(409, `${short.map(s => s.name).join(', ')} can no longer reach 3 backed teams if you lock now.`, { needsForce: true })
    const why = short.length ? reason(b) : ''
    set('pitch_closing', now() + GRACE); run(`UPDATE people SET pitch_state='closing' WHERE id=?`, t.id)
    audit('bidding.lock', t.name, 'open', 'locked', why); changed()
  },
  reveal_bids() {
    inPhase('r3_live'); need(pitches().every(t => t.pitch_state === 'locked'), 'Close every bidding window first.')
    const items = all(`SELECT b.*, p.address FROM bids b JOIN people p ON p.id=b.investor JOIN people t ON t.id=b.target ORDER BY t.pitch_order, b.id`).map(b => ({ investor: b.address, target: b.target, amount: b.amount, salt: b.salt }))
    C.enqueue('close'); go('r3_revealing'); audit('bids.reveal', 'all', null, { bids: items.length })
    const n = Math.ceil(items.length / 20)
    for (let i = 0; i < n; i++) C.enqueue('open_bids', { items: items.slice(i * 20, i * 20 + 20), last: i === n - 1 })
    if (!n) go('r3_revealed')
  },
  recheck_chain() { inPhase('r3_revealing'); void verifyReveal() },
  tiebreak(b) {
    inPhase('r3_revealed'); const ids: number[] = b.ids; need(results().unresolved.some(g => g.length === ids?.length && g.every(i => ids.includes(i))), 'There is no tie between those teams.', 400)
    ids.forEach((id, i) => run('UPDATE people SET tiebreak=? WHERE id=?', i, id)); audit('tiebreak', 'judge question', null, ids.map(nameOf), reason(b)); changed()
  },
  publish() {
    inPhase('r3_revealed'); const r = results(); need(!r.unresolved.length, 'Settle the tie with a judge question first.'); need(!one('SELECT 1 FROM bids WHERE pending=1'), 'A voided bid is still being confirmed.')
    snap(3, r.ranked.map(x => ({ id: x.id, score: x.total, rank: x.rank }))); set('results', r)
    C.enqueue('result', { hash: keccak256(toHex(JSON.stringify(r.ranked))), ranking: r.ranked.map(x => x.id) }); go('published')
  },

  arm(b) { const s = slot(b.slot); need(s.state === 'draft', 'Already prepared.'); need(ready(s), 'Still being written.')
    need(b.auto_at == null || (Number(b.auto_at) > now() && Number(b.auto_at) < now() + 864e5), 'Pick a time in the next 24 hours.', 400)
    run(`UPDATE slots SET state='armed', auto_at=? WHERE id=?`, b.auto_at ?? null, s.id); audit('question.arm', `S${s.session} Q${s.num} ${s.domain}`, 'draft', { auto_at: b.auto_at ?? null }); changed() },
  disarm(b) { const s = slot(b.slot); need(s.state === 'armed', 'Not prepared.'); run(`UPDATE slots SET state='draft', auto_at=NULL WHERE id=?`, s.id); audit('question.cancel', `S${s.session} Q${s.num} ${s.domain}`, 'armed', 'draft'); changed() },
  reveal(b) { inPhase('s1_live', 's2_live'); const s = slot(b.slot); need(s.session === session(), 'Wrong session.'); reveal(s) },
  reveal_all(b) { inPhase('s1_live', 's2_live'); const ss = all(`SELECT * FROM slots WHERE session=? AND num=? AND state IN ('draft','armed')`, session(), b.num); need(ss.length, 'Nothing to reveal.'); db.transaction(() => ss.forEach(reveal))() },
  extend(b) { const s = slot(b.slot); need(s.state === 'live', 'The question is not live.'); const sec = b.seconds === 120 ? 120 : 60; run('UPDATE slots SET closes_at=max(closes_at,?)+? WHERE id=?', now(), sec * 1000, s.id); audit('question.extend', `S${s.session} Q${s.num} ${s.domain}`, null, `+${sec}s`); changed() },
  lock(b) { lockSlot(slot(b.slot)) },
  lock_all(b) { const ss = all(`SELECT * FROM slots WHERE session=? AND num=? AND state='live'`, session(), b.num); need(ss.length, 'Nothing is live.'); ss.forEach(lockSlot) },
  reopen(b) {
    inPhase('s1_live', 's2_live'); const s = slot(b.slot), why = reason(b); need(['answer_locked', 'scored'].includes(s.state) && s.session === session(), 'Only a locked question can be reopened.')
    const n = one('SELECT * FROM slots WHERE session=? AND domain=? AND num=?', s.session, s.domain, s.num + 1); need(!n || ['draft', 'armed'].includes(n.state), 'The next question is already out.')
    if (n) { run('DELETE FROM prompts WHERE slot=?', n.id); run(`UPDATE slots SET state='draft',auto_at=NULL WHERE id=?`, n.id) }
    run(`DELETE FROM answers WHERE slot=? AND flags LIKE '%no_answer%'`, s.id); run(`UPDATE slots SET state='live', closes_at=? WHERE id=?`, now() + 60_000, s.id); audit('question.reopen', `S${s.session} Q${s.num} ${s.domain}`, s.state, 'live', why); changed()
  },
  repush(b) { const s = slot(b.slot); need(s.state === 'live', 'The question is not live.'); run('UPDATE slots SET push=push+1 WHERE id=?', s.id); audit('question.repush', `S${s.session} Q${s.num} ${s.domain}`); changed() },
  edit_prompt(b) { const s = slot(b.slot); need(['draft', 'armed'].includes(s.state), 'Already revealed.'); const t = str(b.text, 1200), o = one('SELECT text FROM prompts WHERE slot=? AND team=?', s.id, b.team); need(o, 'Not found', 404); run(`UPDATE prompts SET text=?, source='admin' WHERE slot=? AND team=?`, t, s.id, b.team); audit('question.edit', `S${s.session} Q${s.num} ${nameOf(b.team)}`, o.text, t); changed() },
  score(b, me) {
    inPhase('s1_live', 's1_closed', 's2_live'); const a = one('SELECT * FROM answers WHERE id=?', b.answer); need(a, 'Not found', 404)
    const s = { accuracy: inRange(b.accuracy, 0, 10, 'Accuracy'), creativity: inRange(b.creativity, 0, 10, 'Creativity'), conciseness: inRange(b.conciseness, 0, 10, 'Conciseness') }
    const over = a.status === 'scored', why = over ? reason(b) : String(b.reason ?? ''); run('UPDATE answers SET spot=0 WHERE id=?', a.id)
    putScore(a, s, { rationale: why || 'Scored by hand.', flags: over ? ['override'] : [], by: me.name })
    audit(over ? 'answer.override' : 'answer.score', nameOf(a.team), over ? a.xp : null, one('SELECT xp FROM answers WHERE id=?', a.id).xp, why)
  },
  reset_answer(b) { const a = one('SELECT * FROM answers WHERE id=?', b.answer); need(a, 'Not found', 404); const s = slot(a.slot); need(s.state === 'live', 'Reopen the question first.'); run('DELETE FROM answers WHERE id=?', a.id); audit('answer.reset', nameOf(a.team), a.text, null, reason(b)); changed() },

  request(b, me) {
    const k = KINDS[b.kind]; need(k, 'Unknown request', 400); let summary = '', payload: A = {}, why = ''
    need(!one(`SELECT 1 FROM approvals WHERE kind=? AND status='pending' AND payload=?`, b.kind, JSON.stringify(b.payload ?? {})), 'Already waiting for approval.')
    if (b.kind === 'publish_selection') { inPhase('s1_closed'); const ids = b.payload?.ids; need(Array.isArray(ids) && ids.length && new Set(ids).size === ids.length && ids.every((i: number) => person(i)?.role === 'team'), 'Select at least one team.', 400); need(ids.length <= 8, 'At most 8 teams can qualify.', 400); payload = { ids }; summary = `Publish qualifiers: ${ids.map(nameOf).join(', ')}` }
    else { why = reason(b); if (b.kind === 'unlock_selection') { inPhase('qualified'); summary = 'Unlock the published qualifier list' } else { inPhase('r3_revealed'); const x = one('SELECT * FROM bids WHERE id=?', b.payload?.id); need(x, 'Bid not found', 404); payload = { id: x.id }; summary = `${b.kind === 'void_bid' ? 'Void' : 'Reinstate'} ${x.amount} EC, ${nameOf(x.investor)} → ${nameOf(x.target)}` } }
    run('INSERT INTO approvals(kind,payload,summary,reason,by,at) VALUES(?,?,?,?,?,?)', b.kind, JSON.stringify(payload), summary, why, me.id, now()); audit('approval.request', summary, null, null, why); changed()
  },
  decide(b, me) {
    const a = one(`SELECT * FROM approvals WHERE id=? AND status='pending'`, b.id); need(a, 'Already decided.'); const k = KINDS[a.kind]
    if (b.approve) {
      need(a.by !== me.id, 'A different admin has to approve this.', 403)
      need(!k.superadmin || me.role === 'superadmin' || person(a.by)?.role === 'superadmin', 'One of the two people must be a superadmin.', 403)
      k.run(JSON.parse(a.payload), a.reason)
    }
    run('UPDATE approvals SET status=?, decided_by=? WHERE id=?', b.approve ? 'approved' : 'rejected', me.id, a.id); audit(b.approve ? 'approval.approve' : 'approval.reject', a.summary); changed()
  },

  save_person(b) {
    const p = b.id ? person(b.id) : null, name = str(b.name, 40)
    if (p) { need(['team', 'judge'].includes(p.role), 'Not editable', 403); if (p.role === 'team' && b.domain !== p.domain) setup(); run('UPDATE people SET name=?, domain=? WHERE id=?', name, p.role === 'team' ? str(b.domain, 40) : null, p.id); audit('people.edit', p.name, { name: p.name, domain: p.domain }, { name, domain: b.domain }) }
    else { setup(); const role = b.role === 'judge' ? 'judge' : 'team'; run('INSERT INTO people(role,name,domain,code) VALUES(?,?,?,?)', role, name, role === 'team' ? str(b.domain, 40) : null, code()); audit('people.add', name, null, { role, domain: b.domain }) }
    changed()
  },
  remove_person(b) { setup(); const p = person(b.id); need(p && ['team', 'judge'].includes(p.role), 'Not found', 404); run('DELETE FROM people WHERE id=?', p.id); for (const j of all(`SELECT id,coi FROM people WHERE role='judge'`)) run('UPDATE people SET coi=? WHERE id=?', JSON.stringify(JSON.parse(j.coi).filter((x: number) => x !== p.id)), j.id); audit('people.remove', p.name); changed() },
  reset_code(b) {
    const p = person(b.id); need(p && ['team', 'judge'].includes(p.role), 'Not found', 404)
    // Once credits are minted they belong to that wallet, so only the session is dropped.
    if (p.wallet != null && p.address) run('UPDATE people SET session=NULL WHERE id=?', p.id)
    else run('UPDATE people SET session=NULL, did=NULL, address=NULL, bot_key=NULL, code=? WHERE id=?', code(), p.id)
    audit('people.reset', p.name, null, p.wallet != null ? 'signed out, wallet kept' : 'new code'); changed()
  },
  save_clue(b) { setup(); const v = [str(b.title), str(b.text, 1000), str(b.answer)]; if (b.id) { const o = one('SELECT * FROM clues WHERE id=?', b.id); run('UPDATE clues SET title=?,text=?,answer=? WHERE id=?', ...v, b.id); audit('clue.edit', v[0], o, b) } else { run('INSERT INTO clues(ord,title,text,answer) VALUES((SELECT coalesce(max(ord),0)+1 FROM clues),?,?,?)', ...v); audit('clue.add', v[0]) } changed() },
  remove_clue(b) { setup(); const c = one('SELECT * FROM clues WHERE id=?', b.id); run('DELETE FROM clues WHERE id=?', b.id); audit('clue.remove', c?.title, c); changed() },
  save_cfg(b, me) {
    const o = cfg(), n: any = {}
    const range: Record<string, [number, number, string]> = { K: [1, 8, 'Qualifiers'], floor: [6000, 10000, 'The premium floor'], s1: [1, 7, 'Session 1 questions'], s2: [1, 7, 'Session 2 questions'], window: [15, 1800, 'The answer window'], judgeWallet: [2700, 15000, 'The judge wallet'] }
    for (const k in range) if (b[k] != null) n[k] = Math.round(inRange(b[k], ...range[k]))
    if (n.judgeWallet) need(n.judgeWallet % 100 === 0, 'The judge wallet must be a multiple of 100.', 400)
    if (b.scorer) { need(['auto', 'claude', 'manual', 'rehearsal'].includes(b.scorer), 'Bad scorer', 400); need(b.scorer !== 'claude' || ai.hasKey(), 'Claude is not connected on this server.'); n.scorer = b.scorer }
    const rubric = ['judgePrompt', 'questionPrompt', 'weights', 'model'].filter(k => b[k] != null && JSON.stringify(b[k]) !== JSON.stringify((o as any)[k]))
    if (rubric.length) {
      need(me.role === 'superadmin', 'Only a superadmin can change the rubric or prompts.', 403)
      if (b.weights) { const w = b.weights; need([w.accuracy, w.creativity, w.conciseness].every((x: any) => typeof x === 'number' && x >= 0) && Math.abs(w.accuracy + w.creativity + w.conciseness - 1) < 1e-6, 'Weights must add up to 100%.', 400) }
      for (const k of rubric) n[k] = k === 'weights' ? b.weights : str(b[k], 6000)
    }
    set('cfg', { ...get('cfg', {}), ...n }); audit('config', Object.keys(n).join(', '), Object.fromEntries(Object.keys(n).map(k => [k, (o as any)[k]])), n); changed()
  },
  bots(b) { set('bots', !!b.on); audit('rehearsal', 'simulated players', !b.on, !!b.on); if (b.on && cfg().scorer === 'auto' && !ai.hasKey()) { set('cfg', { ...get('cfg', {}), scorer: 'rehearsal' }); audit('config', 'scorer', 'auto', 'rehearsal') } changed() },
  retry_chain() { C.retry(); audit('chain.retry', 'queue'); changed() },
  reset_event(b, me) {
    need(me.role === 'superadmin', 'Only a superadmin can reset the event.', 403); need(b.confirm === 'RESET', 'Type RESET to confirm.', 400)
    db.transaction(() => {
      for (const t of ['slots', 'prompts', 'answers', 'bids', 'snapshots', 'approvals', 'jobs', 'idem']) run(`DELETE FROM ${t}`)
      run(`UPDATE people SET r1_index=0,r1_start=NULL,r1_finish=NULL,qualified=0,wallet=NULL,remaining=NULL,coi='[]',coi_declared=0,pitch_order=NULL,pitch_state='queued',tiebreak=NULL`)
      for (const k of ['contract', 'results', 'result_tx', 'chain_match', 'pitch_closing']) run('DELETE FROM kv WHERE k=?', k)
      set('epoch', get('epoch', 1) + 1); audit('event.reset', 'event', phase(), 'not_started'); set('phase', 'not_started')
    })(); changed()
  },
}

export function tick() {
  const t = now()
  withActor({ actor: 'system', device: 'timer' }, () => {
    for (const s of all(`SELECT * FROM slots WHERE state='armed' AND auto_at<=?`, t)) try { reveal(s) } catch (e) { run('UPDATE slots SET auto_at=NULL WHERE id=?', s.id); audit('question.auto_failed', `S${s.session} Q${s.num} ${s.domain}`, null, (e as Error).message); changed() }
    for (const s of all(`SELECT * FROM slots WHERE state='live' AND closes_at+${GRACE}<?`, t)) lockSlot(s)
    const c = teams().find(x => x.pitch_state === 'closing')
    if (c && t > get('pitch_closing', 0)) { run(`UPDATE people SET pitch_state='locked' WHERE id=?`, c.id); C.enqueue('window_lock', { team: c.id }); changed() }
  })
}
/** Pick up work that was in flight when the process stopped. */
export function resume() {
  for (const a of all(`SELECT id FROM answers WHERE status='scoring'`)) void score(a.id)
  for (const s of all(`SELECT * FROM slots s WHERE state='draft' AND (num=1 OR EXISTS(SELECT 1 FROM slots p WHERE p.session=s.session AND p.domain=s.domain AND p.num=s.num-1 AND p.state='scored'))`)) if (!ready(s)) void generate(s)
  if (phase() === 'r3_revealing' && !one(`SELECT 1 FROM jobs WHERE status<>'done'`)) void verifyReveal()
}

/* ───────── Views ───────── */
const ackOf = (slotId: number, team: number) => one('SELECT acked FROM prompts WHERE slot=? AND team=?', slotId, team)?.acked
export const ack = (p: Person, slotId: number) => { if (slot(slotId).state !== 'live') return; if (run('UPDATE prompts SET acked=? WHERE slot=? AND team=? AND acked IS NULL', now(), slotId, p.id).changes) changed() }
const growth = () => { const s = all('SELECT * FROM snapshots'); return teams().map(t => ({ id: t.id, name: t.name, qualified: !!t.qualified, rounds: [1, 2, 3].map(r => { const x = s.find(y => y.round === r && y.team === t.id); return x ? { score: x.score, rank: x.rank } : null }) })) }
const chainView = () => ({ id: C.chain.id, name: C.chain.name, contract: C.contract(), explorer: C.chain.blockExplorers.default.url })
const published = () => !['not_started', 'r1_live', 'r1_closed', 's1_live', 's1_closed'].includes(phase())

export function publicView() {
  const ph = phase(), live = pitches().find(t => ['open', 'closing'].includes(t.pitch_state)), next = pitches().find(t => t.pitch_state === 'queued')
  return {
    now: now(), phase: ph, epoch: get('epoch'), chain: chainView(), clues: clueList().length, growth: growth(),
    r1: ['r1_live', 'r1_closed'].includes(ph) ? r1Board().map((t, i) => ({ ...t, rank: i + 1 })) : null,
    // Ranks only. Raw XP never leaves the admin view.
    s1: published() ? s1Board().map((t, i) => ({ id: t.id, name: t.name, rank: i + 1, qualified: !!person(t.id).qualified })) : null,
    pitches: ['s2_locked', 'r3_live', 'r3_revealing', 'r3_revealed', 'published'].includes(ph) ? pitches().map(t => ({ id: t.id, name: t.name, domain: t.domain, state: t.pitch_state, sealed: one('SELECT count(*) n FROM bids WHERE target=?', t.id).n })) : null,
    onStage: live?.id ?? null, upNext: next?.id ?? null, results: ph === 'published' ? { ...get('results'), tx: get('result_tx', null) } : null, teams: teams().map(t => ({ id: t.id, name: t.name, domain: t.domain, joined: !!t.did })),
    question: ['s1_live', 's2_live'].includes(ph) ? onScreen() : null,
  }
}
/** Who has answered, never what they answered or scored. */
function onScreen() {
  const ses = session(), ss = all('SELECT * FROM slots WHERE session=? ORDER BY num', ses), live = ss.filter(s => s.state === 'live')
  const num = live[0]?.num ?? ss.findLast(s => ['answer_locked', 'scored'].includes(s.state))?.num ?? 0, here = ss.filter(s => s.num === num)
  return { session: ses, num, total: Math.max(0, ...ss.map(s => s.num)), closes_at: live.length ? Math.max(...live.map(s => s.closes_at)) : null, scoring: here.some(s => s.state === 'answer_locked'),
    teams: here.flatMap(s => eligible(s).map(t => ({ id: t.id, name: t.name, live: s.state === 'live', answered: !!one(`SELECT 1 FROM answers WHERE slot=? AND team=? AND text<>''`, s.id, t.id) }))) }
}
export function playerView(p: Person) {
  const ph = phase(), cs = clueList(), cur = p.r1_start && !p.r1_finish && ph === 'r1_live' ? cs[p.r1_index] : null
  const ses = session(), inSes = p.role === 'team' && ((ph === 's1_live') || (ph === 's2_live' && p.qualified))
  const ss = inSes ? all('SELECT * FROM slots WHERE session=? AND domain=? ORDER BY num', ses, p.domain) : []
  const d = p.role === 'team' ? domain(p.domain) : null, r3 = ['s2_locked', 'r3_live', 'r3_revealing', 'r3_revealed', 'published'].includes(ph)
  const funded = p.address && one(`SELECT 1 FROM jobs WHERE kind='fund' AND status='done' AND payload LIKE ?`, `%${p.address}%`)
  return {
    ...publicView(),
    me: { id: p.id, role: p.role, name: p.name, domain: p.domain, address: p.address, qualified: published() ? !!p.qualified : null },
    hunt: p.role === 'team' ? { start: p.r1_start, finish: p.r1_finish, index: p.r1_index, total: cs.length, clue: cur ? { id: cur.id, title: cur.title, text: cur.text, resource: cur.resource } : null } : null,
    business: d ? { company: d.company, context: d.context, numbers: d.numbers, growth: d.growth } : null,
    questions: ss.map(s => {
      const open = !['draft', 'armed'].includes(s.state), a = open ? one('SELECT status,text,flags FROM answers WHERE slot=? AND team=?', s.id, p.id) : null
      return { id: s.id, num: s.num, state: open ? s.state : 'waiting', push: s.push, auto_at: s.state === 'armed' ? s.auto_at : null, closes_at: open ? s.closes_at : null, text: open ? one('SELECT text FROM prompts WHERE slot=? AND team=?', s.id, p.id)?.text : null, answer: a ? { status: a.status === 'scored' ? 'scored' : 'scoring', text: a.text } : null }
    }),
    invest: r3 && p.wallet != null ? {
      budget: p.wallet, remaining: p.remaining, funded: !!funded, coi: coi(p), coiDeclared: !!p.coi_declared, needs: canBid(p) ? needs(p) : 0, backed: backed(p.id), canBid: canBid(p),
      bids: all('SELECT target,amount,nonce,seal_tx,open_tx,voided FROM bids WHERE investor=?', p.id),
    } : p.role === 'judge' ? { coi: coi(p), coiDeclared: !!p.coi_declared, budget: null } : null,
    allBids: ['r3_revealed', 'published'].includes(ph) ? bidList() : null,
  }
}
const bidList = () => all('SELECT * FROM bids ORDER BY target, amount DESC').map(b => ({ id: b.id, investor: nameOf(b.investor), target: b.target, targetName: nameOf(b.target), amount: b.amount, judge: person(b.investor).role === 'judge', voided: !!b.voided, reason: b.void_reason, pending: !!b.pending, tx: b.open_tx }))
export function adminView(me: Person) {
  const ph = phase(), q = one(`SELECT count(*) total, sum(status='done') done, max(CASE WHEN status='failed' THEN kind||': '||error END) error FROM jobs`)
  const inv = ['r3_live', 's2_locked', 'r3_revealing', 'r3_revealed'].includes(ph)
  return {
    ...publicView(), me: { id: me.id, name: me.name, role: me.role }, cfg: cfg(), bots: get('bots', false), scorer: ai.scorer(), hasKey: ai.hasKey(), via: ai.via(), domains: [...new Set([...DOMAINS.map(d => d.key), ...domainsInUse()])],
    people: all('SELECT * FROM people ORDER BY id').filter(p => ['team', 'judge'].includes(p.role)).map(p => ({ id: p.id, role: p.role, name: p.name, domain: p.domain, code: p.code, claimed: !!p.did, bot: !!p.bot_key, address: p.address, online: p.bot_key ? true : now() - (p.last_seen ?? 0) < 12_000, qualified: !!p.qualified, hunt: p.r1_index, coi: coi(p).map(nameOf), coiDeclared: !!p.coi_declared, wallet: p.wallet, ...(inv && p.wallet != null ? { canBid: canBid(p), needs: needs(p), backed: backed(p.id) } : {}) })),
    clueList: clueList(), xp: s1Board().map(t => ({ ...t, total: xp(t.id).x })),
    slots: all('SELECT * FROM slots ORDER BY session DESC,num,domain').map(s => ({ ...s, ready: ready(s), teams: eligible(s).map(t => { const a = one('SELECT * FROM answers WHERE slot=? AND team=?', s.id, t.id), pr = one('SELECT * FROM prompts WHERE slot=? AND team=?', s.id, t.id); return { id: t.id, name: t.name, prompt: pr?.text, source: pr?.source, acked: !!ackOf(s.id, t.id), answer: a ? { ...a, flags: JSON.parse(a.flags) } : null } }) })),
    approvals: all(`SELECT * FROM approvals WHERE status='pending'`).map(a => ({ ...a, byName: nameOf(a.by), payload: undefined })),
    // Amounts and partial totals are withheld from admins too until the reveal.
    final: ['r3_revealed', 'published'].includes(ph) ? { ...results(), bids: bidList(), chainMatch: get('chain_match', null) } : null, chainMatch: get('chain_match', null),
    queue: { total: q.total, done: q.done ?? 0, error: q.error }, gas: C.gasBalance(), relayer: C.relayer.address, symbol: C.chain.nativeCurrency.symbol,
    audit: all('SELECT * FROM audit ORDER BY id DESC LIMIT 60'),
  }
}
export const exportAll = () => ({ exported_at: new Date().toISOString(), phase: phase(), contract: C.contract(), results: get('results', null), growth: growth(),
  answers: all(`SELECT a.*, p.name team_name, s.session, s.num, s.domain FROM answers a JOIN people p ON p.id=a.team JOIN slots s ON s.id=a.slot`),
  bids: ['r3_revealed', 'published'].includes(phase()) ? bidList() : 'sealed', transactions: all('SELECT id,kind,status,hash FROM jobs'), audit: all('SELECT * FROM audit ORDER BY id') })
