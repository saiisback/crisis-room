import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth.css'
import './style.css'
import { api } from './api'
import { Skeleton, Toasts } from './ui'
import { WalletProvider } from './wallet'
import { Portal } from './Player'
import { Admin } from './Admin'
import { Screen } from './Screen'
import { Entry } from './Entry'
const path = location.pathname.split('/')[1]
function Play({ role }: { role: 'team' | 'judge' }) {
  const [cfg, set] = useState<any>(null), [bad, setBad] = useState(false)
  useEffect(() => { api('config').then(set, () => setBad(true)) }, [])
  if (!cfg) return <div data-room={role} className="room sky">{bad ? <main><h1>The server is not responding</h1><p>Check your connection, then reload the page.</p></main> : <Skeleton />}</div>
  return <WalletProvider config={cfg}><Portal role={role} /></WalletProvider>
}
const page = path === 'admin' ? <Admin /> : path === 'screen' ? <Screen /> : path === 'team' || path === 'judge' ? <Play role={path} /> : <Entry />
createRoot(document.getElementById('root')!).render(<StrictMode>{page}<Toasts /></StrictMode>)
