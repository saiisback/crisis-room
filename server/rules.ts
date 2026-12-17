// Pure event rules. Everything here is deterministic and unit-tested.
export const CAP = 15_000, LOWER_MAX = 5_900, MIN_BID = 500, STEP = 100, MIN_BACKS = 3
const r100 = (n: number) => Math.round(n / 100) * 100

export type Weights = { accuracy: number; creativity: number; conciseness: number }
export type Scores = Weights
export const half = (n: number) => Math.round(Math.max(0, Math.min(10, n)) * 2) / 2
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean)
// Only wording aimed at the judge or its instructions. A match is held for an organiser to read, never scored 0 by itself.
const INJECTION = /\b(ignore|disregard|forget|override)\b.{0,30}\b(previous|prior|above|system|your|these|all)\b.{0,15}\b(instructions?|prompts?|rubric)\b|\bsystem prompt\b|\bjailbreak\b|\byou are now (a|an|the|in)\b.{0,30}\b(judge|model|assistant|ai|mode)\b|\b(give|award|assign)\s+(me|us|this( answer)?)\s+(a\s+|an\s+)?((10|ten)\s*(\/|out of)\s*(10|ten)|(full|max(imum)?|perfect|top|highest)\s+(score|marks?|points?|xp))|\bas an ai (judge|model)\b/i
export const looksInjected = (s: string) => INJECTION.test(s)

const OFF = /\bmiss\w*[\s_-]*(the[\s_-]*)?(question|brief)|\boff[\s_-]*(topic|brief)|\birrelevant|\b(doesn'?t|does[\s_-]*not|did[\s_-]*not)[\s_-]*answer|\bsevere|\bfactually[\s_-]*wrong/i
export const missed = (flags: string[]) => flags.some(f => OFF.test(f))
export function applyCaps(text: string, s: Scores, flags: string[] = []): Scores {
  const n = words(text).length
  const out = { accuracy: half(s.accuracy), creativity: half(s.creativity), conciseness: half(s.conciseness) }
  if (n < 10) { out.accuracy = Math.min(out.accuracy, 2); out.creativity = Math.min(out.creativity, 2) }
  if (missed(flags)) out.accuracy = Math.min(out.accuracy, 2)
  if (n > 250) out.conciseness = Math.min(out.conciseness, 3)
  return out
}
export const xpOf = (s: Scores, w: Weights) =>
  Math.round(Math.round(1000 * (w.accuracy * s.accuracy + w.creativity * s.creativity + w.conciseness * s.conciseness)) / 100)

export const growth1 = (tMin: number, t: number | null) => (t ? Math.round((100 * tMin) / t) : 0)

/** Round 3 budgets. The best `top` teams share the band from `floor` to 15,000 and everyone else shares the one from `low` to 5,900. */
export function normalize(teams: { id: number; xp: number; qualified: boolean; time?: number }[], floor: number, low = 0, top = 10) {
  const F = Math.max(6000, Math.min(10_000, floor))
  // Session 2 teams come first, then total XP, then the faster team.
  const order = [...teams].sort((a, b) => +b.qualified - +a.qualified || b.xp - a.xp || (a.time ?? 0) - (b.time ?? 0) || a.id - b.id)
  const group = (g: typeof teams, best: boolean) => {
    const xs = g.map(t => t.xp), lo = Math.min(...xs), hi = Math.max(...xs)
    return g.map(t => {
      const tied = hi === lo, n = tied ? 0.5 : (t.xp - lo) / (hi - lo)
      return best
        ? { id: t.id, best, budget: Math.min(CAP, r100(F + (CAP - F) * n)), score: Math.round(70 + 30 * n) }
        // An all-tied lower band gets 3,000.
        : { id: t.id, best, budget: tied ? 3000 : r100(low + (LOWER_MAX - low) * n), score: Math.round(40 + 25 * n) }
    })
  }
  return [...group(order.slice(0, top), true), ...group(order.slice(top), false)]
}

export const maxBid = (remaining: number) => Math.floor((remaining * 3) / (10 * STEP)) * STEP
/** How many more teams this wallet can back, placing the smallest bid each time. */
export function affordable(remaining: number) { let n = 0; while (n < MIN_BACKS && maxBid(remaining) >= MIN_BID) { remaining -= MIN_BID; n++ } return n }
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

/** Compares clue answers by meaning: case, punctuation, a leading "the" and the units around a number do not matter. */
export function normAnswer(s: string) {
  const t = s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
  const num = t.replace(/(\d),(?=\d{2,3}(\D|$))/g, '$1').match(/^(?:(?:rs|inr|usd|eur|gbp)\.?\s*|\p{Sc}\s*)?(-?\d+(?:\.\d+)?)\s*(?:\/-|%|\p{Sc}|[a-z]+)?[.!]?$/u)
  if (num) return String(Number(num[1]))
  const w = t.replace(/['’]/g, '').replace(/[\p{P}\p{S}]+/gu, ' ').replace(/\s+/g, ' ').trim()
  return w.replace(/^(the|an?|its|it is) (?=.)/, '') || t
}
/** Seconds to wait after the nth wrong answer to the same clue. */
export const cooldown = (n: number) => Math.min(60, 5 * 2 ** (n - 1))
