import { useEffect, useState } from 'react'
import { ArrowRight, MonitorPlay, Scales, SlidersHorizontal, UsersThree, type Icon } from '@phosphor-icons/react'
import { api } from './api'
import { Hex } from './kit'
const DOORS: [string, string, string, Icon][] = [['team', 'Team', 'Play the hunt, the crisis and the pitch round', UsersThree], ['judge', 'Judge', 'Hear the pitches and invest your credits', Scales], ['admin', 'Organiser', 'Run the event', SlidersHorizontal], ['screen', 'Big screen', 'For the projector', MonitorPlay]]
export function Entry() {
  const [me, set] = useState<any>(null)
  useEffect(() => { document.title = 'The Crisis Room'; api('state').then(s => set(s.me), () => {}) }, [])
  return <main className="entry sky"><header><h1>The Crisis Room</h1><p>Choose your portal</p></header>
    <nav>{DOORS.map(([k, n, d, I]) => <a key={k} data-room={k} href={'/' + k}><Hex><I weight="fill" aria-hidden /></Hex><b>{n}</b><span>{d}</span></a>)}</nav>
    <footer>{me && <a className="btn primary lg" href={'/' + me.role}>Continue as {me.name}<ArrowRight weight="bold" aria-hidden /></a>}</footer></main>
}
