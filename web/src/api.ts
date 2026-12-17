import { useCallback, useEffect, useRef, useState } from 'react'
export class ApiError extends Error { constructor(m: string, public status: number, public data: any) { super(m) } }
let offset = 0
export const serverNow = () => Date.now() + offset
export async function api(path: string, body?: object): Promise<any> {
  const key = crypto.randomUUID()
  for (let i = 0; ; i++) {
    let r: Response
    try { r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': key }, body: JSON.stringify(body) } : {}) }
    catch { if (i < 3) { await new Promise(r => setTimeout(r, 600 * (i + 1))); continue } throw new ApiError('No connection to the server. Check your network and try again.', 0, null) }
    const d = await r.json().catch(() => null)
    if (!r.ok) throw new ApiError(d?.error ?? 'Something went wrong.', r.status, d)
    return d
  }
}
/** Live state: push via SSE, 3 s polling when the stream drops, full resync on every reconnect. */
export function useLive(path: string) {
  const [state, setState] = useState<any>(undefined), [live, setLive] = useState(true), seq = useRef(0)
  const load = useCallback(async () => {
    const n = ++seq.current
    try { const s = await api(path); if (n === seq.current) { offset = s.now - Date.now(); setState(s) } }
    catch (e) { if (n === seq.current && (e as ApiError).status === 401) setState(null) }
  }, [path])
  useEffect(() => {
    let es: EventSource, beat = Date.now(), dead = false
    const open = () => { es = new EventSource('/api/events'); es.onmessage = () => { beat = Date.now(); setLive(true); void load() }; es.addEventListener('beat', () => { beat = Date.now(); setLive(true) }) }
    open(); void load()
    const t = setInterval(() => { if (Date.now() - beat > 12_000) { setLive(false); void load(); if (!dead) { es.close(); open() } } }, 3000)
    return () => { dead = true; clearInterval(t); es.close() }
  }, [load])
  return { state, live, reload: load }
}
export function useNow(ms = 250) { const [n, set] = useState(serverNow()); useEffect(() => { const t = setInterval(() => set(serverNow()), ms); return () => clearInterval(t) }, [ms]); return n }
