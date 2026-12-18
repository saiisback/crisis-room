import { useEffect, useRef, useState, type ReactNode } from 'react'
import { encodeAbiParameters, keccak256, toHex, type Hex as Bytes } from 'viem'
import { Buildings, DownloadSimple, Fire, HandCoins, MagnifyingGlass, Minus, Play, Plus, Scales, SealCheck, SignOut, Trophy, UsersThree, Wallet as WalletIcon } from '@phosphor-icons/react'
import { api, useLive, useNow } from './api'
import { FACTS } from './facts'
import { attempt, Btn, Contract, dur, ec, Growth, nth, Podium, Skeleton, Timer, toast, Tx } from './ui'
import { useWallet } from './wallet'
import { Standing } from './Standing'
import { Card, domainIcon, Hex, Hive, Tabs, Track, type Leg, type Tab } from './kit'

type Role = 'team' | 'judge'
type Status = { tone: 'go' | 'wait' | 'done'; text: string; to?: number; from?: number }
/** A wild card with nothing to do until round 3: it never hunts and has no questions. */
const idle = (s: any) => s.me.wild != null && AT[s.phase] < 2 && !s.hunt?.start && !s.questions?.length
const AT: Record<string, number> = { not_started: -1, r1_live: 0, r1_closed: 0, s1_live: 1, s1_closed: 1, qualified: 1, s2_live: 1, s2_locked: 2, r3_live: 2, r3_revealed: 2, published: 3 }
/** The three rounds, with this player's own progress in each. */
function legsOf(s: any, st: Status): Leg[] {
  const member = s.me.role === 'team', team = member && !(s.me.wild != null && !s.hunt?.start), at = AT[s.phase], state = (i: number): Leg['state'] => i < at ? 'done' : i === at ? 'now' : 'next', mine = s.growth.find((t: any) => t.id === s.me.id)?.rounds ?? [], i = s.invest, h = s.hunt, q = s.question
  const live = s.questions?.find((x: any) => x.state === 'live'), asked = s.questions?.filter((x: any) => x.answer).length ?? 0, out = s.phase === 's2_live' && team && !s.me.qualified, rank = (r: number) => mine[r] ? nth(mine[r].rank) : 'Done'
  const fin = s.r1?.filter((t: any) => t.time).length ?? 0
  return [
    { name: 'Hunt', icon: MagnifyingGlass, state: state(0), label: at > 0 ? team ? 'You placed' : 'Treasure hunt' : at < 0 ? 'Solve every clue, fastest team wins' : team ? st.text : 'Teams through the treasure hunt', of: team ? h.total : s.teams.length, done: at > 0 ? team ? h.total : s.teams.length : team ? h.finish ? h.total : h.index : fin, count: at > 0 ? 'Complete' : undefined,
      big: at > 0 ? team ? rank(0) : 'Done' : team && h.finish ? dur(h.finish - h.start) : team && h.start && s.phase === 'r1_live' ? <Timer from={h.start} /> : team ? '0:00' : `${fin} / ${s.teams.length}` },
    { name: 'Crisis', icon: Fire, state: state(1), label: at > 1 ? team ? 'You placed' : 'Business crisis' : at < 1 ? team ? 'Answer well to win up to' : 'Teams win a budget up to' : team ? out ? 'Session 2 is for qualifiers' : st.text : 'Teams are answering', of: at === 1 && team && !out ? s.questions?.length || 1 : q?.total || 1, done: at > 1 ? q?.total || 1 : at < 1 ? 0 : team && !out ? s.questions?.length ? asked : 1 : q?.num ?? 1, count: at > 1 ? 'Complete' : at < 1 ? '15,000 EC' : undefined,
      big: at > 1 ? team ? rank(1) : 'Done' : at < 1 ? '15,000' : live && !live.answer ? <Timer to={live.closes_at} /> : s.phase === 'qualified' && s.me.qualified ? 'Qualified' : !team && q?.closes_at ? <Timer to={q.closes_at} /> : 'Stand by' },
    { name: 'Invest', icon: HandCoins, state: state(2), label: at > 2 ? member && mine[2] ? 'You placed' : 'You invested' : at === 2 ? 'EC left to invest' : 'Back at least three teams', of: 3, done: Math.min(3, i?.backed ?? 0), big: at > 2 ? member && mine[2] ? rank(2) : 'Done' : i?.remaining != null ? ec(i.remaining) : at === 2 ? '0' : '3 teams', count: at > 2 ? 'Complete' : at === 2 && i ? <>{i.backed}<em> / 3 backed</em></> : undefined }]
}
const bidStatus = (s: any): Status => {
  const i = s.invest, on = s.pitches?.find((p: any) => p.id === s.onStage), has = i?.bids?.some((b: any) => b.target === s.onStage)
  if (!on) return { tone: 'wait', text: s.upNext ? 'Listen to the next pitch' : 'All pitches are done' }
  if (on.id === s.me.id) return { tone: 'go', text: "You're pitching" }
  if (has) return { tone: 'done', text: `Your bid on ${on.name} is sealed` }
  return i?.canBid && !i.coi.includes(on.id) ? { tone: 'go', text: `Bid on ${on.name} now` } : { tone: 'wait', text: `${on.name} is on stage` }
}
function statusOf(s: any): Status {
  if (s.phase === 'published') return { tone: 'done', text: 'The results are in' }
  if (s.phase === 'r3_revealed') return { tone: 'done', text: 'Bidding is over' }
  if (s.me.role === 'judge' && !s.invest?.coiDeclared) return { tone: 'go', text: 'Declare your conflicts of interest' }
  if (s.phase === 'r3_live') return bidStatus(s)
  if (s.me.role === 'judge') return { tone: 'wait', text: 'Nothing for you to do yet' }
  if (idle(s)) return { tone: 'wait', text: 'You join in round 3' }
  if (s.phase === 'r1_live') return s.hunt.finish ? { tone: 'done', text: 'You finished the hunt' } : s.hunt.start ? { tone: 'go', text: 'Solve the clue', from: s.hunt.start } : { tone: 'go', text: 'Your turn: start the hunt' }
  const q = s.questions?.find((q: any) => q.state === 'live')
  if (q) return q.answer ? { tone: 'done', text: 'Your answer is in' } : { tone: 'go', text: 'Answer before time runs out', to: q.closes_at }
  return { tone: 'wait', text: 'Waiting for the organisers' }
}

export function Portal({ role }: { role: Role }) {
  const { state: s, live, reload } = useLive('state'), w = useWallet(), [tab, set] = useState('now')
  const wrong = s && s.me.role !== role, st = s && !wrong ? statusOf(s) : null, cue = st?.tone === 'go' ? st.text : ''
  // When it becomes your turn, bring you to the task.
  useEffect(() => { if (cue) set('now') }, [cue])
  useEffect(() => { document.title = (cue ? '● ' : '') + (role === 'team' ? 'Team' : 'Judge') + ' | The Crisis Room' }, [cue, role])
  if (s === undefined || (!s && !w.ready)) return <div data-room={role} className="room sky"><Skeleton /></div>
  const mismatch = s && w.address && s.me.address?.toLowerCase() !== w.address.toLowerCase()
  if (!s || mismatch) return <Join role={role} reload={reload} />
  // Signing out only closes this device's session. The account stays, so coming back is one tap with no code.
  const out = async () => { await api('logout', {}).catch(() => {}); try { sessionStorage.setItem('cr_out', '1') } catch {} await reload() }
  if (wrong) return <Door role={role}><Card tab="gold" head="Already signed in"><h2>This browser is signed in as {s.me.role === 'team' ? `team ${s.me.name}` : s.me.name}</h2><p>To use the {role} portal here, sign out first, then sign in with a different account and your {role} code.</p><div className="row"><a className="btn primary" href={'/' + s.me.role}>Go to the {s.me.role} portal</a><Btn onClick={out}>Sign out</Btn></div></Card></Door>
  const go = st!.tone === 'go', I = role === 'team' ? domainIcon(s.me.domain) : Scales, last = s.growth.find((t: any) => t.id === s.me.id)?.rounds.findLast((r: any) => r)
  const tabs: [string, string, any, boolean?][] = role === 'team' ? [['now', 'Now', Play, go && tab !== 'now'], ...(s.business ? [['business', 'My business', Buildings] as [string, string, any]] : []), ['standings', 'Standings', Trophy], ['wallet', 'My bids', WalletIcon]] : [['now', 'Now', Play, go && tab !== 'now'], ['wallet', 'My bids', WalletIcon], ['standings', 'Standings', Trophy], ['conflicts', 'Conflicts', Scales]]
  return <div data-room={role} className="room sky">
    <header className="plate"><p className="title">{tab === 'now' ? s.phase === 'published' ? 'Results' : 'The Crisis Room' : tabs.find(t => t[0] === tab)![1]}</p><div className="who"><b>{s.me.name}</b><span>{role === 'team' ? `Team, ${s.me.domain}` : 'Judge'}</span>{s.me.qualified && <span className="tag gold">Qualified</span>}</div>{!live && <span className="tag gold">Reconnecting</span>}<Hex className="me" ring={last ? last.score / 100 : 0}><I weight="fill" aria-hidden /></Hex></header>
    <Tabs list={tabs} at={tab} go={set} />
    <p className="sr" role="status">{st!.text}</p>
    <main key={tab}>{tab === 'now' ? <><Track legs={legsOf(s, st!)} /><Device s={s} reload={reload} /><Now s={s} /></> : tab === 'business' && s.business ? <Business s={s} /> : tab === 'standings' ? <Standings s={s} /> : tab === 'conflicts' ? <Coi s={s} /> : <MyBids s={s} />}</main>
    <footer className="foot"><button className="link" onClick={out}><SignOut weight="bold" aria-hidden />Sign out</button><Contract chain={s.chain} /></footer></div>
}

/** Shown to teammates and second devices: they see everything, one device answers. */
const Device = ({ s, reload }: { s: any; reload: () => Promise<void> }) => s.me.role !== 'team' || s.me.driver || idle(s) || !['r1_live', 's1_live', 's2_live'].includes(s.phase) || s.hunt.finish && s.phase === 'r1_live' ? null : <div className="alert ask"><div className="grow"><b>You are following along.</b> Another device is answering for {s.me.name}.</div><Btn kind="primary" onClick={() => attempt(async () => { await api('drive', {}); await reload() }, 'This device answers for your team now.')}>Answer from this device</Btn></div>

const Door = ({ role, children }: { role: Role; children: ReactNode }) => <div data-room={role} className="door sky"><section className="door-side"><a href="/">The Crisis Room</a><Hex>{role === 'team' ? <UsersThree weight="fill" aria-hidden /> : <Scales weight="fill" aria-hidden />}</Hex><h1>{role === 'team' ? 'Team portal' : 'Judge portal'}</h1><p>{role === 'team' ? 'Solve the hunt, survive the crisis, then invest in the teams you believe in.' : 'Hear every pitch, then put your credits behind the teams you would back.'}</p></section><main>{children}</main></div>
// Signing back in happens by itself, but never over and over: after two tries in a minute it waits for a tap.
let autoJoins: number[] = []
const mayAutoJoin = () => { autoJoins = autoJoins.filter(t => Date.now() - t < 60_000); if (autoJoins.length >= 2) return false; autoJoins.push(Date.now()); return true }
function Join({ role, reload }: { role: Role; reload: () => Promise<void> }) {
  const w = useWallet(), tried = useRef(''), [needsCode, setNeeds] = useState(false), [paused, setPaused] = useState(false), [other, setOther] = useState('')
  const left = () => { try { return !!sessionStorage.getItem('cr_out') } catch { return false } }, back = () => { try { sessionStorage.removeItem('cr_out') } catch {} }
  const [code, set] = useState(() => { const c = new URLSearchParams(location.search).get('code'); try { if (c) sessionStorage.setItem('cr_code', c); return (c ?? sessionStorage.getItem('cr_code') ?? '').toUpperCase() } catch { return (c ?? '').toUpperCase() } })
  const join = async (c: string) => {
    const { nonce } = await api('nonce'), sig = await w.signMessage(`Crisis Room\n\nConfirm this wallet for your seat at the event.\n\nWallet: ${w.address}\nNonce: ${nonce}`)
    const r = await api('join', { address: w.address, nonce, sig, code: c, portal: role, token: await w.token() })
    back(); if (r.needsCode) return setNeeds(true)
    try { sessionStorage.removeItem('cr_code') } catch {}
    history.replaceState(null, '', '/' + role); await reload()
  }
  // A returning player is recognised by account, so the code is only asked for once.
  useEffect(() => { if (w.address && tried.current !== w.address) { tried.current = w.address; if (left() || !mayAutoJoin()) return setPaused(true); join('').catch(e => { setNeeds(true); toast(e.message, true) }) } }, [w.address])
  const submit = async () => { try { await join(code) } catch (e: any) { if (e.data?.portal) setOther(e.data.portal); else toast(e.message, true) } }
  const step = !w.signedIn ? 1 : needsCode && w.address ? 2 : 0, again = paused && !needsCode && w.address
  return <Door role={role}><Card tab="live" head={step === 1 ? 'Sign in' : step === 2 ? `Your ${role} code` : 'Wallet'} side={step ? `${step} / 2` : ''}>
      {step === 1 ? <><h2>First, sign in</h2><p>{w.kind === 'privy' ? 'Use your email. We will send you a code to confirm it.' : 'Rehearsal mode: this browser keeps its own test wallet.'}</p><Btn kind="primary lg" onClick={w.login}>{w.kind === 'privy' ? 'Sign in with email' : 'Continue with a test wallet'}</Btn></>
        : again ? <><h2>You are signed out</h2><p>Your progress is safe. Sign back in to carry on from where you stopped. You do not need your code again.</p><Btn kind="primary lg" onClick={() => attempt(async () => { await join(''); setPaused(false) })}>Sign back in</Btn></>
        : step === 0 ? <><h2>Setting up your wallet</h2><p>This takes a few seconds. If a window asks you to confirm, approve it.</p><Skeleton small /></>
        : <form onSubmit={e => { e.preventDefault(); void submit() }}><h2>Take your seat with your code</h2><p>It has 6 characters. {role === 'team' ? 'Teammates can use the same code to follow along.' : 'The organisers gave it to you.'}</p><label className="field">{role === 'team' ? 'Team code' : 'Judge code'}<input className="code" autoFocus autoComplete="off" maxLength={8} value={code} onChange={e => { set(e.target.value.toUpperCase().trim()); setOther('') }} /></label>{other && <p className="err" role="alert">That is a {other} code. <a href={`/${other}?code=${code}`}>Go to the {other} portal</a></p>}<button className="btn primary lg" disabled={code.length < 6}>Take your seat</button></form>}
      {w.signedIn && <button className="link" onClick={() => { back(); setPaused(false); setNeeds(false); tried.current = ''; void w.logout() }}>Use a different {w.kind === 'privy' ? 'email' : 'wallet'}</button>}</Card></Door>
}

const Wait = ({ t, children }: { t: string; children?: ReactNode }) => <section className="wait"><h1>{t}</h1>{children && <p className="lead">{children}</p>}</section>
const How = ({ role }: { role: Role }) => <ol className="cards">{([['Hunt', MagnifyingGlass, role === 'team' ? 'Solve clues one at a time' : 'Watch the race', role === 'team' ? 'Solve every clue to score, and the fastest team scores the most. A team that does not finish scores 0. The fastest teams go on to round 2.' : 'Follow every team from Standings.'], ['Crisis', Fire, role === 'team' ? 'Answer under a timer' : 'Teams earn their budget', role === 'team' ? 'Questions about your own business. The best teams go through to a second session.' : 'They answer timed questions about their own business.'], ['Invest', HandCoins, role === 'team' ? 'Pitch, then back three teams' : 'Back at least three teams', role === 'team' ? 'Every bid is sealed until the last pitch is over.' : 'Seal one bid after each pitch. Judges decide 60% of the final score.']] as const).map(([n, I, t, d]) => <li key={n}><Card tab="lock" head={n}><I className="glyph" weight="fill" aria-hidden /><h2>{t}</h2></Card><p>{d}</p></li>)}</ol>
function Now({ s }: { s: any }) {
  const team = s.me.role === 'team'
  if (!team && !s.invest?.coiDeclared && !['r3_revealed', 'published'].includes(s.phase)) return <Coi s={s} />
  if (idle(s)) return <Wait t="You are in round 3 as a wild card.">You skip the treasure hunt and the questions. In round 3 you pitch your business, and you invest {ec(s.me.wild)} EC in the other teams. This screen changes when round 3 starts, so keep it open.</Wait>
  if (s.me.cut && !['s2_locked', 'r3_live', 'r3_revealed', 'published'].includes(s.phase)) return <Wait t="Your event ends with round 1.">The fastest teams in the treasure hunt went on to round 2, and your team was not one of them. Thank you for playing. You can still follow the event in Standings.</Wait>
  if (s.me.cut && ['s2_locked', 'r3_live'].includes(s.phase)) return <Wait t="Round 3 is on.">Your team is not in this round. Results appear here when bidding is over.</Wait>
  switch (s.phase) {
    case 'not_started': return <><Wait t="You're in.">{team ? 'Round 1 opens here as soon as the organisers start it.' : 'This screen changes when it is your turn.'}</Wait><How role={s.me.role} /></>
    case 'r1_live': return <>{s.r1Ends && <div className="alert"><b>Round 1 ends in <Timer to={s.r1Ends} /></b>. It closes for everyone at that moment, finished or not.</div>}{team ? <Hunt s={s} /> : <Board s={s} />}</>
    case 'r1_closed': return <Wait t="Round 1 is closed.">{team && s.hunt.finish ? `You finished in ${dur(s.hunt.finish - s.hunt.start)}. ` : ''}{team && !s.hunt.finish ? 'You did not finish every clue, so this round scores 0. ' : ''}See how everyone did in Standings. The organisers are confirming which teams go on to round 2.</Wait>
    case 's1_live': case 's2_live':
      if (!team) return <><Wait t="Teams are in a crisis.">They are answering timed questions. You invest after they pitch.</Wait><How role="judge" /></>
      return s.phase === 's2_live' && !s.me.qualified ? <Wait t="You are not in session 2.">You keep your round 2 score. {s.everyoneInvests ? 'You will have a budget to invest in round 3.' : 'Your round 3 budget depends on your session 1 answers. The lowest teams may not get one.'}</Wait> : <Questions s={s} />
    case 's1_closed': return <Wait t="Session 1 is closed.">The organisers are confirming who goes through to session 2.</Wait>
    case 'qualified': return <><Wait t={!team ? 'The qualifiers are in.' : s.me.qualified ? 'You qualified for session 2.' : 'You did not qualify for session 2.'}>{team ? s.me.qualified ? `More questions are coming.${s.adaptive ? ' They build on your last answer.' : ''}` : s.everyoneInvests ? 'You still invest in round 3.' : 'Your round 3 budget depends on your session 1 answers.' : ''}</Wait><Ranks s={s} /></>
    case 's2_locked': case 'r3_live': return <Invest s={s} />
    case 'r3_revealed': return <><Wait t="Bidding is over.">This is the provisional result. The organisers confirm it on the podium.</Wait><Standing rows={s.standing} me={s.me.id} /><Bids s={s} /></>
    default: return <><Podium r={s.results} teams={s.teams} me={s.me.id} /><p><Tx chain={s.chain} hash={s.results.tx}>Result recorded on {s.chain.name}</Tx></p><Standing rows={s.results.ranked} me={s.me.id} /><Bids s={s} /></>
  }
}
const Standings = ({ s }: { s: any }) => <><section><Growth teams={s.growth} me={s.me.id} /></section>{s.r1 && <Board s={s} />}</>
function MyBids({ s }: { s: any }) {
  const i = s.invest
  return <><section>{i?.budget != null ? <Purse i={i} /> : <p>{s.me.wild != null ? `You have ${ec(s.me.wild)} EC to invest in round 3. It arrives when round 2 ends.` : s.me.role === 'team' ? 'Your budget arrives after round 2. The better you answer, the more you can invest.' : 'Your credits arrive when round 2 ends.'}</p>}</section>
    {i?.bids?.length > 0 ? <section><table><thead><tr><th>Team</th><th>Amount</th><th>Status</th></tr></thead><tbody>{i.bids.map((b: any) => <tr key={b.target}><td><b>{s.teams.find((t: any) => t.id === b.target)?.name}</b></td><td className="num">{ec(b.amount)} EC</td><td>{b.seal_tx ? <Tx chain={s.chain} hash={b.seal_tx}>Sealed on chain</Tx> : 'Sealing…'}</td></tr>)}</tbody></table></section> : i?.budget != null && <p>Your sealed bids will be listed here.</p>}
    {s.me.seat && <p>Wallet <span className="num">{s.me.seat.slice(0, 6)}…{s.me.seat.slice(-4)}</span></p>}</>
}
const Purse = ({ i }: { i: any }) => <dl className="purse"><div><dt>Left to invest</dt><dd className="num">{ec(i.remaining)} EC</dd></div><div><dt>Starting budget</dt><dd className="num">{ec(i.budget)} EC</dd></div><div><dt>Teams backed</dt><dd className="num">{i.backed}{i.needs > 0 && <small>{i.needs} more needed</small>}</dd></div></dl>
const Ranks = ({ s }: { s: any }) => <section><h2>Session 1 ranking</h2><Hive cells={s.s1.map((t: any) => ({ ...t, domain: s.teams.find((x: any) => x.id === t.id)?.domain, tone: t.qualified ? 'mint' : 'lock', pick: t.id === s.me.id, note: nth(t.rank), label: t.qualified ? 'qualified' : '' }))} /></section>
export const Board = ({ s }: { s: any }) => <section><h2>Treasure hunt</h2><table><thead><tr><th>Rank</th><th>Team</th><th>Clue</th><th>Time</th></tr></thead><tbody>{s.r1.map((t: any) => <tr key={t.id} className={t.id === s.me?.id ? 'mine' : ''}><td className="num">{nth(t.rank)}</td><td><b>{t.name}</b></td><td className="num">{t.time ? 'Done' : t.start ? `${t.index + 1} of ${s.clues}` : 'Not started'}</td><td className="num">{t.time ? dur(t.time) : t.start && s.phase === 'r1_live' ? <Timer from={t.start} /> : '–'}</td></tr>)}</tbody></table></section>

function Hunt({ s }: { s: any }) {
  const h = s.hunt, [v, set] = useState(''), [wrong, setWrong] = useState(false), c = h.clue, now = useNow(), wait = c?.wait ? Math.ceil((c.wait - now) / 1000) : 0
  useEffect(() => { set(''); setWrong(false) }, [c?.id])
  const steps = Array.from({ length: h.total }, (_, i) => i), side = (i: number) => h.finish || i < h.index
  const mini = (i: number) => <li key={i} className="mini"><Card tab={side(i) ? 'done' : 'lock'} head={side(i) ? 'Solved' : 'Locked'}><h2>Clue {i + 1}</h2></Card></li>
  if (!h.start) return <><section className="wait"><h1>Find it first</h1><p className="lead">{h.total} clues, one at a time. Your clock starts when you open the first clue and stops on the last correct answer.{s.r1Deadline > now && <> If you have not opened it, it starts by itself in <Timer to={s.r1Deadline} />.</>}</p><p>Finish every clue to score. A wrong answer makes you wait a few seconds, longer each time. Capital letters, punctuation and units do not matter.</p><Btn kind="primary lg" disabled={!s.me.driver} onClick={() => attempt(() => api('hunt/start', {}))}>Open the first clue</Btn></section><ol className="cards run">{steps.map(mini)}</ol></>
  if (h.finish) return <><Wait t={`Finished in ${dur(h.finish - h.start)}.`}>Hold tight while the other teams finish.</Wait><ol className="cards run">{steps.map(mini)}</ol><Board s={s} /></>
  if (!c) return <Wait t="Loading your clue…" />
  return <ol className="cards run">{steps.map(i => i !== h.index ? mini(i) : <li key={i} className="big"><Card tab="live" head={`Clue ${h.index + 1} of ${h.total}`} side={<Timer from={h.start} />}><div className="task"><h1>{c.title}</h1><p className="lead">{c.text}</p>{c.files.length > 0 && <div className="row files">{c.files.map((f: string, n: number) => <a key={f} className="btn" href={`/api/resource/${c.id}/${n}`} download={f}><DownloadSimple weight="bold" aria-hidden />{c.files.length > 1 ? f : 'Download the file'}</a>)}</div>}{c.hint && <p className="hint"><b>Hint from the organisers:</b> {c.hint}</p>}</div>
    <form className="row" onSubmit={e => { e.preventDefault(); void attempt(async () => { const r = await api('hunt/answer', { clue: c.id, text: v }); setWrong(!r.correct) }) }}><label className="field grow">Your answer<input autoFocus autoComplete="off" value={v} onChange={e => { set(e.target.value); setWrong(false) }} aria-invalid={wrong} /></label><button className="btn primary" disabled={!v.trim() || wait > 0 || !s.me.driver}>{wait > 0 ? `Wait ${wait} s` : 'Submit'}</button></form>{(wrong || wait > 0) && <p className="err" role="alert">Not that. {wait > 0 ? `Try again in ${wait} seconds.` : 'Try again.'}</p>}</Card></li>)}</ol>
}

function beep() { try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 740; g.gain.value = .12; o.connect(g).connect(c.destination); o.start(); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .6); o.stop(c.currentTime + .6) } catch {} }
/** Every limit the judge applies, shown before and while a team answers. */
const Limits = ({ w, open }: { w: any; open?: boolean }) => <details className="limits" open={open}><summary>How answers are scored</summary><ul><li>Accuracy counts {Math.round(w.accuracy * 100)}%, creativity {Math.round(w.creativity * 100)}% and conciseness {Math.round(w.conciseness * 100)}%.</li><li>Under 10 words, accuracy and creativity score 2 out of 10 at most.</li><li>Over 250 words, conciseness scores 3 out of 10 at most. Only the first 400 words are read.</li><li>An answer that misses the question or has a severe factual error scores 2 out of 10 at most for accuracy.</li><li>No answer scores 0. Text written to the judge instead of an answer is checked by an organiser and can score 0.</li></ul></details>
function Preview({ text }: { text: string }) {
  const [open, set] = useState(false), [long, setLong] = useState(false), r = useRef<HTMLParagraphElement>(null)
  useEffect(() => { const f = () => { const p = r.current; if (p && !open) setLong(p.scrollHeight > p.clientHeight + 2) }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [text, open])
  return <div><p ref={r} className={open ? '' : 'clip'}>{text}</p>{(long || open) && <button className="link" aria-expanded={open} onClick={() => set(!open)}>{open ? 'Show less' : 'Show more'}</button>}</div>
}
const Facts = ({ from }: { from: number }) => <section><h2>While you wait</h2><ul className="facts-row">{[0, 1, 2].map(i => FACTS[(from * 3 + i) % FACTS.length]).map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ul></section>
const noPaste = (e: { preventDefault: () => void }) => { e.preventDefault(); toast('Copy and paste are off here. Type your answer.', true) }
const block = { onPaste: noPaste, onCopy: noPaste, onCut: noPaste, onDrop: noPaste, onDragOver: (e: any) => e.preventDefault(), onContextMenu: (e: any) => e.preventDefault(), onBeforeInput: (e: any) => { if (/insertFrom(Paste|Drop)/.test(e.nativeEvent.inputType ?? '')) noPaste(e) } }
function Questions({ s }: { s: any }) {
  const q = s.questions.find((q: any) => q.state === 'live') ?? s.questions.findLast((q: any) => q.state !== 'waiting'), next = s.questions.find((x: any) => x.state === 'waiting'), [v, set] = useState(''), drive = s.me.driver
  const draft = `cr_draft_${s.epoch}_${q?.id}`, open = q?.state === 'live' && !q.answer, text = useRef(''), sent = useRef('')
  useEffect(() => { if (q?.state === 'live') { beep(); void api('ack', { slot: q.id }).catch(() => {}) } }, [q?.id, q?.state, q?.push])
  // Start from what this device typed, or from what the team's other device had typed.
  useEffect(() => { if (!open) return; let mine = ''; try { mine = sessionStorage.getItem(draft) ?? '' } catch {} const start = drive && mine ? mine : q.draft ?? ''; text.current = start; sent.current = q.draft ?? ''; set(start) }, [q?.id, open, drive])
  // The server keeps the draft and submits it when the window closes.
  useEffect(() => { if (!open || !drive) return
    const t = setInterval(() => { const now = text.current; if (now === sent.current) return; sent.current = now; api('draft', { slot: q.id, text: now }).catch(() => { sent.current = '\0' }) }, 800)
    return () => clearInterval(t) }, [q?.id, open, drive])
  const type = (x: string) => { text.current = x; set(x); try { sessionStorage.setItem(draft, x) } catch {} }, shown = drive ? v : q?.draft ?? ''
  const n = shown.trim().split(/\s+/).filter(Boolean).length
  const mini = (x: any) => { const t: Tab = x.answer ? 'done' : 'lock'; return <li key={x.id} className="mini"><Card tab={t} head={x.answer ? x.answer.status === 'scored' ? 'Scored' : 'Scoring…' : x.state === 'waiting' ? 'Locked' : 'Missed'}><h2>Crisis {x.num}</h2></Card></li> }
  if (!q) return <><section className="wait"><h1>Stand by.</h1><p className="lead">Your first crisis will land on this screen. Read up in My business while you wait.{next?.auto_at && <> Arriving in <Timer to={next.auto_at} />.</>}</p></section><Limits w={s.weights} open /><ol className="cards run">{s.questions.map(mini)}</ol></>
  return <><ol className="cards run">{s.questions.map((x: any) => x.id !== q.id ? mini(x) : <li key={x.id} className="big"><Card tab={open ? 'live' : q.answer?.text ? 'done' : 'lock'} head={`Crisis ${q.num} of ${s.questions.length}`} side={open ? <Timer to={q.closes_at} /> : q.answer?.text ? q.answer.status === 'scored' ? 'Scored' : 'Scoring…' : 'Missed'}><p className="question">{q.text}</p>
    {open ? <form onSubmit={e => { e.preventDefault(); void attempt(async () => { await api('answer', { slot: q.id, text: v }); try { sessionStorage.removeItem(draft) } catch {} }, 'Answer submitted.') }}><label className="field">{drive ? 'Your answer' : 'Your team is typing'}<textarea rows={6} {...block} value={shown} readOnly={!drive} onChange={e => type(e.target.value)} /></label>
      <Closing to={q.closes_at} any={n > 0} />
      <div className="row"><span className={'num ' + (n > 250 || n > 0 && n < 10 ? 'err' : 'muted')}>{n} words{n > 400 ? ', only the first 400 are read' : n > 250 ? ', over 250 limits conciseness' : n > 0 && n < 10 ? ', under 10 limits your score' : '. One submission only'}</span><span className="grow" /><button className="btn primary" disabled={!n || !drive}>Submit final answer</button></div><Limits w={s.weights} /></form>
      : <div className="answer">{q.answer?.text ? <><Preview key={q.id} text={q.answer.text} />{q.answer.auto && <p className="muted">Time ran out, so what you had typed was submitted.</p>}</> : <p>No answer was submitted in time.</p>}<p className="muted">{next ? <>{s.adaptive ? 'The next question follows from your answer.' : 'The next question is on its way.'}{next.auto_at && <> Arriving in <Timer to={next.auto_at} />.</>}</> : 'That was the last question of this session.'}</p></div>}</Card></li>)}</ol>{!open && q.answer?.text && <Facts from={q.num - 1 + (s.phase === 's2_live' ? 2 : 0)} />}</>
}
const Closing = ({ to, any }: { to: number; any: boolean }) => { const left = to - useNow(); return left > 30_000 ? null : <p className="err" role="alert">{any ? 'Time is almost up. Whatever is in the box is submitted when it ends.' : 'Time is almost up and you have not typed an answer.'}</p> }
function Business({ s }: { s: any }) {
  const [tab, set] = useState(0), b = s.business, max = Math.max(...b.growth), W = 560, H = 150, pts = b.growth.map((g: number, i: number) => [30 + (i * (W - 60)) / (b.growth.length - 1), H - 24 - (g / max) * (H - 50)])
  return <><section className="wait"><h1>{b.company}</h1></section><Card tab="live" head={s.me.domain} className="wide"><div className="tabs" role="tablist">{['Business context', 'Business growth'].map((t, i) => <button key={t} role="tab" aria-selected={tab === i} onClick={() => set(i)}>{t}</button>)}</div>
    {tab === 0 ? <><p>{b.context}</p><dl className="facts">{b.numbers.map(([k, v]: any) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl></> : <figure><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Monthly revenue index: ${b.growth.join(', ')}`}><polyline points={pts.map((p: any) => p.join()).join(' ')} fill="none" stroke="var(--ink)" strokeWidth="4" />{pts.map(([x, y]: any, i: number) => <g key={i}><circle cx={x} cy={y} r="4" fill="var(--ink)" /><text x={x} y={y - 11} textAnchor="middle">{b.growth[i]}</text><text x={x} y={H - 4} textAnchor="middle" className="ax">M{i + 1}</text></g>)}</svg><figcaption className="muted">Revenue index over the last six months</figcaption></figure>}</Card></>
}

function Coi({ s }: { s: any }) {
  const i = s.invest, [pick, set] = useState<number[]>(i?.coi ?? []), [edit, setEdit] = useState(false)
  if (i?.coiDeclared && !edit) return <section><h1>Conflicts of interest</h1><p>{i.coi.length ? `You are recused from ${i.coi.map((id: number) => s.teams.find((t: any) => t.id === id)?.name).join(', ')}.` : 'You declared no conflicts.'}</p><Btn onClick={() => setEdit(true)}>Change declaration</Btn></section>
  return <section className="wait mid"><h1>Are you connected to any team?</h1><p className="lead">Select them. You will not be able to invest in those teams.</p><Hive onPick={id => set(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id])} cells={s.teams.map((t: any) => ({ ...t, tone: pick.includes(t.id) ? 'ink' : 'white', pressed: pick.includes(t.id), note: pick.includes(t.id) ? 'Recused' : undefined }))} /><Btn kind="primary lg" onClick={async () => { if (await attempt(() => api('coi', { ids: pick }), 'Declaration saved.')) setEdit(false) }}>{pick.length ? `Recuse from ${pick.length}` : 'I have no conflicts'}</Btn></section>
}
function Invest({ s }: { s: any }) {
  const i = s.invest, on = s.pitches.find((p: any) => p.id === s.onStage), next = s.pitches.find((p: any) => p.id === s.upNext), [amt, setAmt] = useState(0)
  const has = (id: number) => i?.bids?.find((b: any) => b.target === id), bidding = on && on.id !== s.me.id
  return <>{s.phase === 's2_locked' ? <section className="wait mid"><h1>Budgets are frozen.</h1><p className="lead">{i?.budget ? i.funded ? <>Your credits are in your wallet on {s.chain.name}. Pitches start soon.</> : <>Sending your credits to your wallet on {s.chain.name}…</> : 'Pitches start soon.'}</p></section>
      : on && !bidding ? <Wait t="You're on.">Other teams and the judges are bidding on you now. Bids stay sealed until every pitch is done.</Wait>
      : on ? <BidForm key={on.id} s={s} t={on} ring={setAmt} /> : <Wait t={next ? `Next pitch: ${next.name}` : 'All pitches are done.'}>{next ? 'Bidding opens after the pitch. You can invest in any team, from any domain, while it is on stage.' : 'The organisers will open the bids together.'}</Wait>}
    <Hive cells={s.pitches.map((p: any) => ({ ...p, tone: has(p.id) ? 'mint' : p.id === s.onStage ? 'white' : p.state === 'queued' ? 'lock' : 'white', pick: p.id === s.onStage, ring: p.id === s.onStage && bidding && !has(p.id) ? amt : undefined, note: has(p.id) ? `${ec(has(p.id).amount)} EC` : p.id === s.me.id ? 'You' : p.state === 'locked' ? 'No bid' : undefined }))} /></>
}
function BidForm({ s, t, ring }: { s: any; t: any; ring: (n: number) => void }) {
  const w = useWallet(), i = s.invest, old = i?.bids?.find((b: any) => b.target === t.id), free = (i?.remaining ?? 0) + (old?.amount ?? 0), cap = Math.floor(free * 3 / 1000) * 100
  const [v, set] = useState<number>(old?.amount ?? Math.min(cap, Math.max(500, Math.floor(cap / 200) * 100)))
  useEffect(() => ring(cap >= 500 ? v / cap : 0), [v, cap])
  if (!i?.budget) return <Wait t={`${t.name} is on.`}>You have no budget to invest this round.</Wait>
  if (i.coi.includes(t.id)) return <Wait t={`${t.name} is on.`}>You recused yourself from this team.</Wait>
  if (!s.me.lead) return <Wait t={`${t.name} is on.`}>Bids are signed by the account that took your team's seat first. Ask that teammate to place it.</Wait>
  if (!w.address) return <section className="wait"><h1>{t.name} is on.</h1><p className="lead">Reconnect your wallet to bid. Your seat and credits are safe.</p><Btn kind="primary lg" onClick={w.login}>Reconnect wallet</Btn></section>
  if (cap < 500) return <Wait t={`${t.name} is on.`}>Your remaining budget is too small for another bid. The minimum is 500 EC and the cap is 30% of what you have left.</Wait>
  const bad = !Number.isInteger(v) || v % 100 ? 'Use multiples of 100.' : v < 500 ? 'The minimum is 500 EC.' : v > cap ? `The most you can bid here is ${ec(cap)} EC.` : ''
  const go = async () => {
    const c = s.chain.contract as Bytes; if (!c) throw new Error('The contract is still being deployed. Try again in a moment.')
    const salt = toHex(crypto.getRandomValues(new Uint8Array(32))), nonce = (old?.nonce ?? 0) + 1, investor = s.me.seat as Bytes
    const commitment = keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'uint16' }, { type: 'uint64' }, { type: 'bytes32' }], [c, investor, t.id, BigInt(v), salt]))
    const sig = await w.signBid({ domain: { name: 'CrisisRoom', version: '1', chainId: s.chain.id, verifyingContract: c }, types: { SealedBid: [{ name: 'investor', type: 'address' }, { name: 'target', type: 'uint16' }, { name: 'commitment', type: 'bytes32' }, { name: 'nonce', type: 'uint64' }] }, primaryType: 'SealedBid', message: { investor, target: t.id, commitment, nonce } })
    await api('bid', { target: t.id, amount: v, salt, nonce, sig })
  }
  return <section className="bid"><h1>Invest in {t.name}</h1>{t.state === 'closing' && <p className="err"><b>Bidding is closing now.</b></p>}
    <div className="amount"><button aria-label="Less" onClick={() => set(x => Math.max(500, x - 100))}><Minus weight="bold" aria-hidden /></button><label><input className="num" inputMode="numeric" value={v ? ec(v) : ''} aria-label="Bid in EC" onChange={e => set(Number(e.target.value.replace(/\D/g, '')))} /><span>EC</span></label><button aria-label="More" onClick={() => set(x => Math.min(cap, x + 100))}><Plus weight="bold" aria-hidden /></button></div>
    <input type="range" className="slide" style={{ '--p': Math.min(100, Math.max(0, (v - 500) / Math.max(1, cap - 500) * 100)) + '%' } as any} min={500} max={cap} step={100} value={Math.min(cap, Math.max(500, v))} onChange={e => set(+e.target.value)} aria-label="Bid amount" /><div className="row muted num"><span>500</span><span className="grow" /><span>{ec(cap)} max</span></div>
    {bad && <p className="err">{bad}</p>}<Btn kind="primary lg" disabled={!!bad || v === old?.amount} onClick={() => attempt(go, 'Bid sealed. You can change it until bidding closes.')}><SealCheck weight="fill" aria-hidden />{old ? 'Replace sealed bid' : 'Seal bid'}</Btn><p>One bid per team, sealed with your wallet. Other teams and judges cannot see the amount until all pitches are done. The organisers can.</p></section>
}
const Bids = ({ s }: { s: any }) => <section><h2>All bids</h2><div className="scroll"><table><thead><tr><th>Investor</th><th>Team</th><th>EC</th><th></th></tr></thead><tbody>{s.allBids.map((b: any) => <tr key={b.id} className={b.voided ? 'void' : ''}><td>{b.investor}{b.judge && <span className="tag">Judge</span>}</td><td>{b.targetName}</td><td className="num">{ec(b.amount)}</td><td>{b.voided ? `Voided: ${b.reason}` : b.tx ? <Tx chain={s.chain} hash={b.tx}>Verified</Tx> : 'Recording…'}</td></tr>)}</tbody></table></div></section>
