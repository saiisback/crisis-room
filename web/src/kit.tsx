// The game-menu kit: hexagons, the event track, and tabbed cards.
import { useEffect, useState, type ReactNode } from 'react'
import { Bank, Buildings, CheckFat, FirstAidKit, ForkKnife, GraduationCap, Leaf, Lightning, LockSimple, Scales, ShoppingBag, Truck, WarningDiamond, type Icon } from '@phosphor-icons/react'
import { useNow } from './api'
import { dur } from './ui'

const DOMAIN: [RegExp, Icon][] = [[/fin|bank|pay/i, Bank], [/food|rest/i, ForkKnife], [/health|med/i, FirstAidKit], [/logis|transport|deliver/i, Truck], [/edu|learn/i, GraduationCap], [/retail|commerce|shop/i, ShoppingBag], [/climate|green|agri/i, Leaf], [/energy|power/i, Lightning], [/^judge$/, Scales]]
export const domainIcon = (d?: string | null): Icon => DOMAIN.find(([r]) => r.test(d ?? ''))?.[1] ?? Buildings

const PTS = '50,7 91,31 91,79 50,103 9,79 9,31', RING = 'M50 7 91 31 91 79 50 103 9 79 9 31Z'
export type Tone = 'white' | 'mint' | 'lock' | 'ink' | 'gold'
/** A rounded hexagon. `ring` (0 to 1) draws progress around the edge, `pick` adds the gold selection outline. */
export const Hex = ({ tone = 'white', ring, pick, children, className = '' }: { tone?: Tone; ring?: number; pick?: boolean; children?: ReactNode; className?: string }) =>
  <span className={`hex ${tone} ${pick ? 'pick' : ''} ${className}`}><svg viewBox="0 0 100 110" aria-hidden>{pick && <polygon className="hex-pick" points={PTS} />}<polygon className="hex-fill" points={PTS} />{tone === "mint" && <polygon className="hex-line" points="50,13 86,34 86,76 50,97 14,76 14,34" />}{ring != null && <><path className="hex-track" d={RING} /><path className="hex-ring" d={RING} pathLength={1} strokeDasharray={`${Math.max(0, Math.min(1, ring))} 2`} style={ring <= 0 ? { opacity: 0 } : undefined} /></>}</svg><span className="hex-in">{children}</span></span>

const useNarrow = () => { const q = '(max-width:720px)', [n, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, []); return n }
export type Cell = { id: number; name: string; domain?: string; tone?: Tone; ring?: number; pick?: boolean; note?: ReactNode; pressed?: boolean; label?: string }
/** Staggered honeycomb of teams. With onPick every cell is a toggle. */
export function Hive({ cells, onPick }: { cells: Cell[]; onPick?: (id: number) => void }) {
  const thin = useNarrow(), n = cells.length, per = thin ? n <= 4 ? Math.max(1, n) : 3 : Math.max(2, Math.min(6, Math.ceil(n / 2))), rows = Array.from({ length: Math.ceil(cells.length / per) }, (_, i) => cells.slice(i * per, i * per + per))
  return <div className="hive" style={{ '--per': per } as any}>{rows.map((r, i) => <ul key={i}>{r.map(c => { const I = c.tone === 'lock' && !onPick ? LockSimple : domainIcon(c.domain), body = <Hex tone={c.tone} ring={c.ring} pick={c.pick}><I weight="fill" aria-hidden /><b>{c.name}</b>{c.note && <small className="num">{c.note}</small>}</Hex>
    return <li key={c.id}>{onPick ? <button aria-pressed={c.pressed} onClick={() => onPick(c.id)}>{body}</button> : body}{c.label && <span className="sr">{c.label}</span>}</li> })}</ul>)}</div>
}

export type Leg = { name: string; label: string; big: ReactNode; icon: Icon; of: number; done: number; state: 'done' | 'now' | 'next'; count?: ReactNode }
/** The event as one segmented bar. The current round is large, the others are dimmed. */
export const Track = ({ legs }: { legs: Leg[] }) => { const lead = Math.max(0, legs.findIndex(l => l.state === 'now')), any = legs.some(l => l.state === 'now')
  return <ol className="legs">{legs.map((l, i) => { const I = l.icon, on = any ? i === lead : false; return <li key={l.name} className={`leg ${l.state} ${on ? 'front' : ''}`} aria-current={on ? 'step' : undefined}>
    <p className="leg-label">{l.label}</p><p className="leg-big num"><I weight="fill" aria-hidden />{l.big}</p>
    <div className="leg-bar"><i style={{ width: `${l.of ? Math.min(100, (l.done / l.of) * 100) : 0}%` }} /><span><b>{l.name}</b><b className="num">{l.count ?? (l.of ? <>{l.done}<em> / {l.of}</em></> : '')}</b></span></div></li> })}</ol> }

export type Tab = 'done' | 'live' | 'lock' | 'gold'
/** A white card sitting in a coloured tab: mint is complete, black is live, pale is locked. */
export const Card = ({ tab, head, side, children, className = '' }: { tab: Tab; head: ReactNode; side?: ReactNode; children?: ReactNode; className?: string }) =>
  <section className={`card ${tab} ${className}`}><header>{tab === 'done' ? <CheckFat weight="fill" aria-hidden /> : tab === 'lock' ? <LockSimple weight="fill" aria-hidden /> : tab === 'gold' ? <WarningDiamond weight="fill" aria-hidden /> : <span className="pulse" aria-hidden />}<b>{head}</b><span className="side num">{side}</span></header><div className="card-in">{children}</div></section>

export const Alert = () => <WarningDiamond className="bang" weight="fill" aria-label="needs you" />
/** Q and E move between tabs, like shoulder buttons. Ignored while typing. */
export function useTabKeys(keys: string[], at: string, go: (k: string) => void) {
  useEffect(() => { const f = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(t.tagName) || document.querySelector('dialog[open]')) return; const d = e.key.toLowerCase() === 'q' ? -1 : e.key.toLowerCase() === 'e' ? 1 : 0; if (d) go(keys[(keys.indexOf(at) + d + keys.length) % keys.length]) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [keys.join(), at, go])
}
export const Tabs = ({ list, at, go }: { list: [string, string, Icon, boolean?][]; at: string; go: (k: string) => void }) => { useTabKeys(list.map(l => l[0]), at, go)
  return <nav className="menu"><kbd aria-hidden>Q</kbd>{list.map(([k, l, I, bang]) => <button key={k} aria-current={at === k ? 'page' : undefined} onClick={() => go(k)}><I weight="fill" aria-hidden /><span>{l}</span>{bang && <Alert />}</button>)}<kbd aria-hidden>E</kbd></nav> }
export const Elapsed = ({ from }: { from: number }) => <>{dur(useNow() - from)}</>
