import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { z } from 'zod'
import { createHash } from 'crypto'
import { mkdirSync } from 'fs'
import { resolve } from 'path'
import { cfg, domain, template } from './seed'
import { missed, words, type Scores } from './rules'

const useCli = () => !process.env.ANTHROPIC_API_KEY && process.env.CLAUDE_CLI === '1'
/** Claude is reachable, through an API key or the Claude account signed in on this server. */
export const hasKey = () => !!process.env.ANTHROPIC_API_KEY || useCli()
export const via = () => (process.env.ANTHROPIC_API_KEY ? 'API key' : useCli() ? 'the Claude account on this server' : null)

/* Runs the Claude command line as a plain text model. Contestants write the input, so it gets no tools, no MCP
   servers, no settings, no saved session, an empty folder and none of this server's environment. */
const cwd = resolve(process.env.DATA_DIR ?? 'data', 'claude-empty')
let running = 0
const waiting: (() => void)[] = []
async function cliOnce(system: string, input: string, schema: object) {
  mkdirSync(cwd, { recursive: true })
  const p = Bun.spawn([process.env.CLAUDE_BIN ?? `${process.env.HOME}/.local/bin/claude`, '-p', '--model', cfg().model, '--effort', 'low', '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--disable-slash-commands',
    '--no-session-persistence', '--output-format', 'json', '--system-prompt', system, '--json-schema', JSON.stringify(schema)],
    { cwd, env: { HOME: process.env.HOME!, PATH: process.env.PATH! }, stdin: new Blob([input]), stdout: 'pipe', stderr: 'ignore', timeout: 60_000 })
  const o = JSON.parse((await new Response(p.stdout).text()) || '{}')
  if (o.is_error || !o.structured_output) throw new Error(`Claude did not answer (${String(o.result ?? o.subtype ?? 'timed out').slice(0, 120)})`)
  return o.structured_output
}
async function cli(system: string, input: string, schema: object) {
  if (running >= 3) await new Promise<void>(r => waiting.push(r)); else running++
  try { try { return await cliOnce(system, input, schema) } catch { return await cliOnce(system, input, schema) } }
  finally { const next = waiting.shift(); if (next) next(); else running-- }
}
export const scorer = () => { const s = cfg().scorer; return s === 'auto' ? (hasKey() ? 'claude' : 'manual') : s }
let client: Anthropic | undefined
const ai = () => (client ??= new Anthropic({ timeout: 15_000, maxRetries: 2 }))
const blind = (team: number) => createHash('sha256').update(`${process.env.SESSION_SALT ?? 'crisis'}:${team}`).digest('hex').slice(0, 12)

const Score = z.object({ accuracy: z.number(), creativity: z.number(), conciseness: z.number(), rationale: z.string(), flags: z.array(z.string()), confidence: z.number(),
  misses_question: z.boolean().describe('true if the answer does not address the question that was asked'), severe_factual_error: z.boolean() })
export type Judged = Scores & { rationale: string; flags: string[]; by: string }

export async function judge(team: number, dom: string, question: string, previous: string, answer: string): Promise<Judged> {
  const mode = scorer(), text = words(answer).slice(0, 400).join(' ')
  if (mode === 'rehearsal') return rehearsal(text)
  if (mode !== 'claude') throw new Error('Manual scoring is on')
  const c = cfg()
  // Sampling parameters are no longer accepted by current Claude models, so the spec's temperature 0 is replaced by a fixed schema and low effort.
  const input = JSON.stringify({ team: blind(team), domain: domain(dom).context, question, previous_answer: previous, word_count: words(answer).length, answer: text })
  let o: z.infer<typeof Score>
  if (useCli()) o = Score.parse(await cli(c.judgePrompt, input, z.toJSONSchema(Score, { target: 'draft-7' })))
  else {
    const r = await ai().messages.parse({ model: c.model, max_tokens: 4000, system: c.judgePrompt, output_config: { effort: 'low', format: zodOutputFormat(Score) }, messages: [{ role: 'user', content: input }] })
    if (r.stop_reason === 'refusal' || !r.parsed_output) throw new Error(`No usable score (${r.stop_reason})`)
    o = r.parsed_output
  }
  for (const k of ['accuracy', 'creativity', 'conciseness'] as const) if (!(o[k] >= 0 && o[k] <= 10)) throw new Error('Score out of range')
  const said = missed(o.flags)
  return { ...o, flags: [...o.flags, ...(o.misses_question && !said ? ['misses_question'] : []), ...(o.severe_factual_error && !said ? ['severe_factual_error'] : [])], by: c.model }
}

export async function nextQuestion(dom: string, session: number, num: number, previous: string, xp: number): Promise<{ text: string; source: string }> {
  const fallback = { text: template(dom, session, num), source: 'template' }
  if (!hasKey() || scorer() !== 'claude' || !previous) return fallback
  try {
    const c = cfg()
    const input = JSON.stringify({ domain: domain(dom).context, previous_answer: previous, previous_score: xp, question_number: num })
    if (useCli()) {
      const q = z.object({ question: z.string().min(10).max(1200) }).parse(await cli(c.questionPrompt, input, z.toJSONSchema(z.object({ question: z.string() }), { target: 'draft-7' })))
      return { text: q.question.trim(), source: 'claude' }
    }
    const r = await ai().messages.create({ model: c.model, max_tokens: 3000, system: c.questionPrompt, output_config: { effort: 'low' }, messages: [{ role: 'user', content: input }] })
    const text = r.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('').trim()
    return r.stop_reason === 'end_turn' && text ? { text, source: 'claude' } : fallback
  } catch (e) { console.error('question generation failed:', (e as Error).message); return fallback }
}

// Not a judge of quality: a repeatable stand-in so a rehearsal can run without an API key.
function rehearsal(t: string): Judged {
  const w = words(t), uniq = new Set(w.map(x => x.toLowerCase())).size, nums = (t.match(/\d+/g) ?? []).length
  const h = createHash('sha256').update(t).digest()[0] / 255
  return { accuracy: Math.min(10, 4 + w.length / 25 + h * 2), creativity: Math.min(10, 3 + uniq / 20 + nums * .5 + h * 2), conciseness: w.length > 120 ? 5 : 8, rationale: 'Rehearsal score based on length and detail only.', flags: ['rehearsal'], by: 'rehearsal' }
}
