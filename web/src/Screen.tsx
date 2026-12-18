import { useEffect, useState } from 'react'
import QR from 'qrcode'
import { CornersOut, Fire, HandCoins, MagnifyingGlass } from '@phosphor-icons/react'
import { useLive } from './api'
import { dur, Growth, nth, Podium, Timer } from './ui'
import { Elapsed, Hive, Track, type Cell, type Leg } from './kit'
const AT: Record<string, number> = { not_started: -1, r1_live: 0, r1_closed: 0, s1_live: 1, s1_closed: 1, qualified: 1, s2_live: 1, s2_locked: 1, published: 3 }
/** A team name sized to fit the leg it sits in. One word shrinks; several words take two even lines. */
function Fit({ name }: { name: string }) {
  const w = name.trim().split(/\s+/), cut = w.map((_, i) => [w.slice(0, i).join(' '), w.slice(i).join(' ')]).slice(1).sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0]
  const two = cut && name.length > 10, n = Math.max(6, ...(two ? cut : [name]).map(x => x.length))
  return <span className="fit" style={{ '--n': n } as any}>{two ? <>{cut[0]}<br />{cut[1]}</> : name}</span>
}
function Code({ url }: { url: string }) { const [svg, set] = useState(''); useEffect(() => { void QR.toString(url, { type: 'svg', margin: 1, color: { dark: '#07131f', light: '#ffffff' } }).then(set) }, [url]); return <div className="qr" role="img" aria-label={`QR code for ${url}`} dangerouslySetInnerHTML={{ __html: svg }} /> }
export function Screen() {
  const { state: s } = useLive('public')
  useEffect(() => { document.title = 'Big screen | The Crisis Room' }, [])
  if (!s) return <main data-room="screen" className="screen sky"><h1>The Crisis Room</h1></main>
  const p = s.phase, at = AT[p] ?? 2, on = s.pitches?.find((x: any) => x.id === s.onStage), next = s.pitches?.find((x: any) => x.id === s.upNext), q = s.question, full = document.fullscreenEnabled && !document.fullscreenElement
  const st = (i: number): Leg['state'] => i < at ? 'done' : i === at ? 'now' : 'next', fin = s.r1?.filter((t: any) => t.time).length ?? 0, sealed = s.pitches?.filter((t: any) => t.state === 'locked').length ?? 0, field = s.teams.filter((t: any) => !t.wild || s.r1?.some((x: any) => x.id === t.id)), n = field.length
  const first = s.r1Opened ?? Infinity
  const legs: Leg[] = [
    { name: 'Hunt', icon: MagnifyingGlass, state: st(0), of: n, done: at > 0 ? n : fin, label: at === 0 ? p === 'r1_live' ? s.r1Ends ? 'Time left in the treasure hunt' : 'The treasure hunt is on' : 'The hunt is closed' : 'Treasure hunt', big: p === 'r1_live' ? s.r1Ends ? <Timer to={s.r1Ends} /> : isFinite(first) ? <Elapsed from={first} /> : '0:00' : 'Hunt', count: at > 0 ? 'Complete' : undefined },
    { name: 'Crisis', icon: Fire, state: st(1), of: q?.total || 1, done: at > 1 ? q?.total || 1 : (q ? q.num ?? Math.min(...q.domains.map((d: any) => d.num)) : at === 1 ? 1 : 0), label: q ? q.live ? q.together ? 'Every team answers about its own business' : 'Each business is on its own clock' : q.scoring ? 'Scoring the answers' : q.num !== 0 ? 'The next crisis is coming' : 'The first crisis is coming' : 'Business crisis', big: q?.closes_at ? <Timer to={q.closes_at} /> : q?.live ? 'Live' : q ? 'Stand by' : 'Crisis', count: at > 1 ? 'Complete' : q ? undefined : ' ' },
    { name: 'Pitch', icon: HandCoins, state: st(2), of: s.pitches?.length || 1, done: at > 2 ? s.pitches?.length || 1 : sealed, label: on ? on.state === 'closing' ? 'Bidding is closing' : 'Bidding is open' : at === 2 ? next ? 'Up next' : 'All bids are in' : 'Pitch and invest', big: at === 2 && (on ?? next) ? <Fit name={(on ?? next).name} /> : 'Pitch', count: at > 2 ? 'Complete' : at === 2 ? undefined : ' ' }]
  const teams = (f: (t: any) => Partial<Cell>) => <Hive cells={(['r1_live', 's1_live', 's2_live'].includes(p) ? field : s.teams).map((t: any) => ({ ...t, ...f(t) }))} />
  const body = () => {
    switch (p) {
      case 'not_started': return <div className="split"><div><h1>Take your seat</h1><p className="lead">Scan the code, sign in, and enter your team code.</p><p className="url">{location.host}/team</p>{teams(t => ({ tone: t.joined ? 'mint' : 'lock', label: t.joined ? 'joined' : 'not joined' }))}</div><Code url={`${location.origin}/team`} /></div>
      case 'r1_live': return teams(t => { const r = s.r1.find((x: any) => x.id === t.id); return { tone: r?.time ? 'mint' : r?.start ? 'white' : 'lock', ring: r?.start && !r.time ? r.index / s.clues : undefined, note: r?.time ? dur(r.time) : r?.start ? `${r.index} / ${s.clues}` : undefined } })
      case 's1_live': case 's2_live': if (!q.together) return <ul className="clocks">{q.domains.map((d: any) => <li key={d.domain} className={d.state === 'live' ? 'live' : ''}><h2>{d.domain}</h2><p>{d.num ? `Question ${d.num} of ${q.total}` : 'First question is coming'}</p><p className="clock num">{d.closes_at ? <Timer to={d.closes_at} /> : d.state === 'answer_locked' ? 'Scoring' : d.state === 'scored' ? 'Done' : 'Stand by'}</p><p>{d.teams.map((t: any) => <span key={t.id} className={'tag ' + (t.answered ? 'mint' : '')}>{t.name}{t.answered && <span className="sr"> answered</span>}</span>)}</p></li>)}</ul>
        return teams(t => { const a = q.teams.find((x: any) => x.id === t.id); return { tone: a?.answered ? 'mint' : a ? 'white' : 'lock', label: a?.answered ? 'answered' : '' } })
      case 's1_closed': return <><h1>Who goes through?</h1>{teams(() => ({}))}</>
      case 'qualified': return <><h1>Through to session 2</h1>{teams(t => { const r = s.s1.find((x: any) => x.id === t.id); return { tone: r?.qualified ? 'mint' : 'lock', note: r && nth(r.rank), label: r?.qualified ? 'qualified' : '' } })}</>
      case 'r3_live': return <Hive cells={s.pitches.map((t: any) => ({ ...t, tone: t.id === s.onStage ? 'white' : t.state === 'locked' ? 'mint' : 'lock', pick: t.id === s.onStage, note: t.state === 'queued' ? undefined : `${t.sealed} ${t.sealed === 1 ? 'bid' : 'bids'}` }))} />
      case 'r3_revealed': return <><h1>Bidding is over</h1><p className="lead">The organisers are confirming the final ranking.</p><Hive cells={s.pitches.map((t: any) => ({ ...t, tone: 'mint' }))} /></>
      case 'published': return <><h1>{s.results.ranked[0].name} wins</h1><Podium r={s.results} teams={s.teams} /><Growth teams={s.growth} /></>
      default: return <><h1>{p === 'r1_closed' ? 'Round 1 results' : 'Round 2 results'}</h1><Growth teams={s.growth} /></>
    }
  }
  return <main data-room="screen" className="screen sky"><header><b className="brand">The Crisis Room</b>{full && <button className="link" onClick={() => document.documentElement.requestFullscreen().catch(() => {})}><CornersOut weight="bold" aria-hidden />Full screen</button>}</header>{['r1_live', 's1_live', 's2_live', 'r3_live'].includes(p) && <Track legs={legs} />}<div className="stage">{body()}</div></main>
}
