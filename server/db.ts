import { Database } from 'bun:sqlite'
import { mkdirSync } from 'fs'
const dir = process.env.DATA_DIR ?? 'data'
mkdirSync(dir, { recursive: true })
export const db = new Database(`${dir}/crisis.sqlite`, { create: true, strict: true })
db.exec(`
PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS people(
  id INTEGER PRIMARY KEY, role TEXT NOT NULL, name TEXT NOT NULL, domain TEXT, code TEXT UNIQUE NOT NULL,
  did TEXT UNIQUE, address TEXT UNIQUE, bot_key TEXT, session TEXT UNIQUE, last_seen INTEGER,
  r1_index INTEGER NOT NULL DEFAULT 0, r1_start INTEGER, r1_finish INTEGER,
  qualified INTEGER NOT NULL DEFAULT 0, wallet INTEGER, remaining INTEGER CHECK(remaining>=0), coi TEXT NOT NULL DEFAULT '[]', coi_declared INTEGER NOT NULL DEFAULT 0,
  pitch_order INTEGER, pitch_state TEXT NOT NULL DEFAULT 'queued', tiebreak INTEGER);
CREATE TABLE IF NOT EXISTS clues(id INTEGER PRIMARY KEY, ord INTEGER NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL, answer TEXT NOT NULL, resource TEXT);
CREATE TABLE IF NOT EXISTS slots(id INTEGER PRIMARY KEY, session INTEGER, num INTEGER, domain TEXT, state TEXT NOT NULL DEFAULT 'draft',
  auto_at INTEGER, revealed_at INTEGER, closes_at INTEGER, push INTEGER NOT NULL DEFAULT 0, UNIQUE(session,num,domain));
CREATE TABLE IF NOT EXISTS prompts(slot INTEGER, team INTEGER, text TEXT NOT NULL, source TEXT NOT NULL, acked INTEGER, PRIMARY KEY(slot,team));
CREATE TABLE IF NOT EXISTS answers(id INTEGER PRIMARY KEY, slot INTEGER, team INTEGER, text TEXT NOT NULL, at INTEGER NOT NULL, status TEXT NOT NULL,
  accuracy REAL, creativity REAL, conciseness REAL, xp INTEGER, rationale TEXT, flags TEXT NOT NULL DEFAULT '[]', scorer TEXT, spot INTEGER NOT NULL DEFAULT 0, UNIQUE(slot,team));
CREATE TABLE IF NOT EXISTS bids(id INTEGER PRIMARY KEY, investor INTEGER, target INTEGER, amount INTEGER, salt TEXT, commitment TEXT, nonce INTEGER, at INTEGER,
  seal_tx TEXT, open_tx TEXT, voided INTEGER NOT NULL DEFAULT 0, void_reason TEXT, pending INTEGER NOT NULL DEFAULT 0, UNIQUE(investor,target));
CREATE TABLE IF NOT EXISTS snapshots(round INTEGER, team INTEGER, score REAL, rank INTEGER, PRIMARY KEY(round,team));
CREATE TABLE IF NOT EXISTS approvals(id INTEGER PRIMARY KEY, kind TEXT, payload TEXT, summary TEXT, reason TEXT, by INTEGER, at INTEGER, status TEXT DEFAULT 'pending', decided_by INTEGER);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at TEXT, actor TEXT, action TEXT, target TEXT, before TEXT, after TEXT, reason TEXT, device TEXT);
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'audit log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'audit log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS snap_no_update BEFORE UPDATE ON snapshots BEGIN SELECT RAISE(ABORT,'snapshots are immutable'); END;
CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY, kind TEXT, payload TEXT, status TEXT DEFAULT 'pending', hash TEXT, error TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS idem(k TEXT PRIMARY KEY, res TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS members(did TEXT PRIMARY KEY, person INTEGER NOT NULL, address TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, person INTEGER NOT NULL, did TEXT, address TEXT, at INTEGER NOT NULL, seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS drafts(slot INTEGER, team INTEGER, text TEXT NOT NULL, PRIMARY KEY(slot,team));
`)
// Databases from before these columns existed are upgraded in place.
const column = (t: string, c: string, type: string, fill?: string) => { if ((db.query(`PRAGMA table_info(${t})`).all() as any[]).some(x => x.name === c)) return; db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${type}`); if (fill) db.exec(fill) }
db.transaction(() => {
  // One seat can have several accounts and devices; people.did stays the account that took the seat.
  column('people', 'bot', 'INTEGER NOT NULL DEFAULT 0', `UPDATE people SET bot=1 WHERE bot_key IS NOT NULL;
    INSERT OR IGNORE INTO members SELECT did,id,address FROM people WHERE did IS NOT NULL AND bot=0;
    INSERT OR IGNORE INTO sessions SELECT session,id,did,address,coalesce(last_seen,0),coalesce(last_seen,0) FROM people WHERE session IS NOT NULL;
    UPDATE people SET session=NULL`)
  column('people', 'driver', 'TEXT'); column('people', 'r1_wrong', 'INTEGER NOT NULL DEFAULT 0'); column('people', 'r1_wait', 'INTEGER'); column('people', 'r1_hint', 'TEXT'); column('slots', 'auto_error', 'TEXT'); column('people', 'r2', 'INTEGER NOT NULL DEFAULT 1'); column('people', 'wild', 'INTEGER')
})()
export const all = <T = any>(sql: string, ...p: any[]) => db.query(sql).all(...p) as T[]
export const one = <T = any>(sql: string, ...p: any[]) => db.query(sql).get(...p) as T | null
export const run = (sql: string, ...p: any[]) => db.query(sql).run(...p)
export const get = <T = any>(k: string, d?: T): T => { const r = one('SELECT v FROM kv WHERE k=?', k); return r ? JSON.parse(r.v) : (d as T) }
export const set = (k: string, v: unknown) => void run('INSERT INTO kv VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v))
export class Err extends Error { constructor(public status: number, m: string, public extra?: object) { super(m) } }
export function need(c: unknown, m: string, s = 409): asserts c { if (!c) throw new Err(s, m) }
const ctx = { actor: 'system', device: 'server' }
export const withActor = <T>(a: typeof ctx, f: () => T): T => { const o = { ...ctx }; Object.assign(ctx, a); try { return f() } finally { Object.assign(ctx, o) } }
export const audit = (action: string, target: unknown = '', before: unknown = null, after: unknown = null, reason = '') =>
  void run('INSERT INTO audit(at,actor,action,target,before,after,reason,device) VALUES(?,?,?,?,?,?,?,?)', new Date().toISOString(), ctx.actor, action, String(target), JSON.stringify(before), JSON.stringify(after), reason, ctx.device)
const subs = new Set<() => void>()
export const onChange = (f: () => void) => { subs.add(f); return () => void subs.delete(f) }
let queued = false
export const changed = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; subs.forEach(f => f()) }, 40) }
