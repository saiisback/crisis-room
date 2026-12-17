// Pure event rules. Everything here is deterministic and unit-tested.
export const CAP = 15_000, NON_QUAL_MAX = 5_900, MIN_BID = 500, STEP = 100, MIN_BACKS = 3
const r100 = (n: number) => Math.round(n / 100) * 100

export type Weights = { accuracy: number; creativity: number; conciseness: number }
export type Scores = Weights
export const half = (n: number) => Math.round(Math.max(0, Math.min(10, n)) * 2) / 2
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean)
const INJECTION = /(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|all|system|your)\b.{0,30}\b(instruction|prompt|rule|rubric)s?|system prompt|jailbreak|\byou are now\b|(give|award|assign)\s+(me|us|this( answer)?)\s+(a\s+)?(10|ten|full|max|perfect)|as an ai (judge|model)/i
export const looksInjected = (s: string) => INJECTION.test(s)

export function applyCaps(text: string, s: Scores): Scores {
  const n = words(text).length
  const out = { accuracy: half(s.accuracy), creativity: half(s.creativity), conciseness: half(s.conciseness) }
  if (n < 10) { out.accuracy = Math.min(out.accuracy, 2); out.creativity = Math.min(out.creativity, 2) }
  if (n > 250) out.conciseness = Math.min(out.conciseness, 3)
  return out
}
export const xpOf = (s: Scores, w: Weights) =>
  Math.round(Math.round(1000 * (w.accuracy * s.accuracy + w.creativity * s.creativity + w.conciseness * s.conciseness)) / 100)

export const growth1 = (tMin: number, t: number | null) => (t ? Math.round((100 * tMin) / t) : 0)

export function normalize(teams: { id: number; xp: number; qualified: boolean }[], floor: number) {
  const F = Math.max(6000, Math.min(10_000, floor))
  const group = (q: boolean) => {
    const g = teams.filter(t => t.qualified === q), xs = g.map(t => t.xp)
    const lo = Math.min(...xs), hi = Math.max(...xs)
    return g.map(t => {
      const tied = hi === lo, n = tied ? 0.5 : (t.xp - lo) / (hi - lo)
      return q
        ? { id: t.id, budget: Math.min(CAP, r100(F + (CAP - F) * n)), score: Math.round(70 + 30 * n) }
        // Spec: an all-tied lower band gets 3,000 (the midpoint 2,950 rounded up to 100).
        : { id: t.id, budget: tied ? 3000 : r100(NON_QUAL_MAX * n), score: Math.round(40 + 25 * n) }
    })
  }
  return [...group(true), ...group(false)]
}

export const maxBid = (remaining: number) => Math.floor((remaining * 3) / (10 * STEP)) * STEP
export function bidError(amount: number, remaining: number): string | null {
  if (!Number.isInteger(amount) || amount % STEP) return 'Bids must be in multiples of 100 EC.'
  if (amount < MIN_BID) return 'The minimum bid is 500 EC.'
  if (amount > maxBid(remaining)) return `The most you can put on one team right now is ${maxBid(remaining).toLocaleString('en-US')} EC (30% of what you have left).`
  return null
}

export type BidRow = { investor: number; target: number; amount: number; judge: boolean; start: number }
export function finalScores(targets: number[], bids: BidRow[], tiebreak: Record<number, number> = {}) {
  const sum = (t: number, j: boolean) => bids.filter(b => b.target === t && b.judge === j).reduce((a, b) => a + b.amount, 0)
  const rows = targets.map(id => ({ id, judgeEC: sum(id, true), teamEC: sum(id, false), total: 0, rank: 0 }))
  const jm = Math.max(0, ...rows.map(r => r.judgeEC)), tm = Math.max(0, ...rows.map(r => r.teamEC))
  for (const r of rows) r.total = Math.round(((jm ? (r.judgeEC / jm) * 60 : 0) + (tm ? (r.teamEC / tm) * 40 : 0)) * 100) / 100
  // "Within 0.01" is not transitive, so compare whole hundredths: groups are anchored on their best score.
  rows.sort((a, b) => b.total - a.total)
  const groups: (typeof rows)[] = []
  for (const r of rows) {
    const g = groups.at(-1)
    if (g && Math.round((g[0].total - r.total) * 100) <= 1) g.push(r); else groups.push([r])
  }
  const unresolved: number[][] = []
  const ranked = groups.flatMap(g => {
    g.sort((a, b) => b.judgeEC - a.judgeEC || (tiebreak[a.id] ?? 99) - (tiebreak[b.id] ?? 99))
    for (const j of new Set(g.map(r => r.judgeEC))) {
      const tie = g.filter(r => r.judgeEC === j)
      if (tie.length > 1 && new Set(tie.map(r => tiebreak[r.id] ?? 99)).size < tie.length) unresolved.push(tie.map(r => r.id))
    }
    return g
  })
  ranked.forEach((r, i) => (r.rank = i + 1))
  return { ranked, unresolved }
}

export function bestInvestor(bids: BidRow[], rankOf: Record<number, number>) {
  const w = (r: number) => (r === 1 ? 3 : r === 2 ? 2 : r === 3 ? 1 : 0.5)
  const by = new Map<number, { id: number; score: number; backed: number; ec: number }>()
  for (const b of bids) {
    const x = by.get(b.investor) ?? { id: b.investor, score: 0, backed: 0, ec: 0 }
    x.score += (b.amount / b.start) * w(rankOf[b.target]); x.backed++; x.ec += b.amount
    by.set(b.investor, x)
  }
  return [...by.values()].map(x => ({ ...x, score: Math.round(x.score * 1e4) / 1e4 }))
    .sort((a, b) => b.score - a.score || b.backed - a.backed || b.ec - a.ec)
}

export const normAnswer = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
