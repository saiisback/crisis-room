import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Crown } from '@phosphor-icons/react'
import { useNow } from './api'
import { domainIcon, Hex } from './kit'
export const ec = (n?: number | null) => (n ?? 0).toLocaleString('en-US')
export const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
export const dur = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
export const Timer = ({ from, to }: { from?: number; to?: number }) => { const n = useNow(); const left = to ? to - n : 0; return <span className={'num timer' + (to && left < 15_000 ? ' hot' : '')}>{dur(to ? left : n - from!)}</span> }
export function Btn({ onClick, children, kind = '', disabled, title }: { onClick: () => any; children: ReactNode; kind?: string; disabled?: boolean; title?: string }) {
  const [busy, set] = useState(false)
  return <button type="button" title={title} className={'btn ' + kind} disabled={disabled || busy} onClick={async () => { set(true); try { await onClick() } finally { set(false) } }}>{children}</button>
}
let push: (m: string, bad?: boolean) => void = () => {}
export const toast = (m: string, bad = false) => push(m, bad)
export function Toasts() {
  const [t, set] = useState<{ m: string; bad: boolean } | null>(null), timer = useRef<any>(null)
  push = (m, bad = false) => { clearTimeout(timer.current); set({ m, bad }); timer.current = setTimeout(() => set(null), bad ? 8000 : 4000) }
  return <div className="toasts" role="status">{t && <div className={'toast' + (t.bad ? ' bad' : '')}>{t.m}<button aria-label="Dismiss" onClick={() => set(null)}>×</button></div>}</div>
}
export const attempt = async (f: () => Promise<any>, done?: string) => { try { const r = await f(); if (done) toast(done); return r ?? true } catch (e: any) { toast(e?.message || 'Something went wrong.', true); return null } }
export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const r = useRef<HTMLDialogElement>(null); useEffect(() => { r.current?.showModal() }, [])
  return <dialog ref={r} onClose={onClose} onClick={e => e.target === r.current && onClose()}><div className="modal"><h2>{title}</h2>{children}</div></dialog>
}
export function Ask({ title, body, label = 'Reason', action, onDone, onClose, kind = 'primary', plain }: { title: string; body?: ReactNode; label?: string; action: string; onDone: (reason: string) => Promise<any>; onClose: () => void; kind?: string; plain?: boolean }) {
  const [v, set] = useState('')
  return <Modal title={title} onClose={onClose}>{body && <div className="muted">{body}</div>}
    {!plain && <label className="field">{label}<input autoFocus value={v} onChange={e => set(e.target.value)} /></label>}
    <div className="row end"><button className="btn" onClick={onClose}>Cancel</button><Btn kind={kind} disabled={!plain && v.trim().length < 3} onClick={async () => { if (await onDone(v)) onClose() }}>{action}</Btn></div></Modal>
}
export const Delta = ({ a, b }: { a?: number; b?: number }) => a == null || b == null ? null : <span className={'delta ' + (b > a ? 'up' : b < a ? 'down' : '')}>{b > a ? '▲' : b < a ? '▼' : '='}{b !== a && Math.round(Math.abs(b - a) * 10) / 10}</span>
export function Growth({ teams, me }: { teams: any[]; me?: number }) {
  const last = [2, 1, 0].find(i => teams.some(t => t.rounds[i])) ?? -1
  if (last < 0) return <p className="muted">Scores appear here when round 1 closes.</p>
  const s = [...teams].sort((a, b) => (a.rounds[last]?.rank ?? 99) - (b.rounds[last]?.rank ?? 99))
  return <div className="scroll"><table className="growth"><thead><tr><th>Rank</th><th>Team</th>{['Round 1', 'Round 2', 'Round 3'].map(r => <th key={r}>{r}</th>)}</tr></thead><tbody>
    {s.map(t => { const prev = t.rounds.slice(0, last).findLast((r: any) => r), cur = t.rounds[last], mv = prev && cur ? prev.rank - cur.rank : 0
      return <tr key={t.id} className={t.id === me ? 'mine' : ''}><td className="num rank">{cur ? nth(cur.rank) : '–'}{mv !== 0 && <small className={mv > 0 ? 'up' : 'down'}>{mv > 0 ? '▲' : '▼'}{Math.abs(mv)}</small>}</td><td><b>{t.name}</b>{t.qualified && <span className="tag gold">Qualified</span>}</td>
        {t.rounds.map((r: any, i: number) => <td key={i}>{r ? <div className="bar"><i style={{ width: r.score + '%' }} /><span className="num">{r.score}</span><Delta a={t.rounds[i - 1]?.score} b={r.score} /></div> : <span className="muted">{i <= last ? '–' : 'Pending'}</span>}</td>)}</tr> })}
  </tbody></table></div>
}
export const Tx = ({ chain, hash, children }: { chain: any; hash?: string | null; children: ReactNode }) => hash ? <a href={`${chain.explorer}/tx/${hash}`} target="_blank" rel="noreferrer">{children}</a> : null
export const Contract = ({ chain }: { chain: any }) => chain.contract ? <a href={`${chain.explorer}/address/${chain.contract}`} target="_blank" rel="noreferrer">Contract on {chain.name}</a> : null
export function Podium({ r, me, teams }: { r: any; me?: number; teams?: any[] }) {
  const title = ['Champion', 'Runner-up', 'Second runner-up'], top = r.ranked[0]?.total || 1
  return <div className="podium"><ol>{r.ranked.slice(0, 3).map((t: any, i: number) => { const I = domainIcon(teams?.find(x => x.id === t.id)?.domain); return <li key={t.id} className={`place p${i + 1}` + (t.id === me ? ' mine' : '')}><Hex tone={i ? 'white' : 'mint'} pick={!i} ring={i ? t.total / top : undefined}>{i ? <I weight="fill" aria-hidden /> : <Crown weight="fill" aria-hidden />}<b className="num">{nth(i + 1)}</b></Hex><h2 style={{ '--n': Math.max(5, ...t.name.split(/\s+/).map((w: string) => w.length)) } as any}>{t.name}</h2><p>{title[i]}</p><p className="num score">{t.total.toFixed(2)}</p></li> })}</ol>
    {r.ranked.length > 3 && <ol className="rest">{r.ranked.slice(3).map((t: any, i: number) => <li key={t.id}><span className="num">{nth(i + 4)}</span> <b>{t.name}</b> <span className="num">{t.total.toFixed(2)}</span></li>)}</ol>}
    {r.investors[0] && <p className="investor"><b>Best Investor: {r.investors[0].name}</b> backed {r.investors[0].backed} teams.</p>}</div>
}

export const Skeleton = ({ small }: { small?: boolean }) => <div className={'skeleton' + (small ? ' small' : '')} aria-label="Loading"><i /><i /><i /></div>
