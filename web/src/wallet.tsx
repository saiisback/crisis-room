import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { PrivyProvider, usePrivy, useWallets, useCreateWallet, useSignMessage, useSignTypedData } from '@privy-io/react-auth'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import { toast } from './ui'
import { defineChain, type Hex } from 'viem'
export type Wallet = { ready: boolean; kind: 'privy' | 'local'; address: string | null; signedIn: boolean; login: () => void; logout: () => Promise<void>; token: () => Promise<string | null>; signMessage: (m: string) => Promise<string>; signBid: (d: any) => Promise<string> }
const Ctx = createContext<Wallet>(null as any)
export const useWallet = () => useContext(Ctx)
function Privy({ children }: { children: ReactNode }) {
  const p = usePrivy(), { wallets, ready } = useWallets(), { signMessage } = useSignMessage(), { signTypedData } = useSignTypedData()
  const address = wallets.find(w => w.walletClientType === 'privy')?.address ?? null, o = { address: address ?? undefined, uiOptions: { showWalletUIs: false } }
  // Privy normally creates the wallet at login; this covers accounts where it did not.
  const { createWallet } = useCreateWallet(), missing = p.ready && p.authenticated && ready && !address
  useEffect(() => { if (!missing) return; const t = setTimeout(() => createWallet().catch(e => toast(`Your wallet could not be created: ${e?.message ?? e}. Reload to try again.`, true)), 4000); return () => clearTimeout(t) }, [missing])
  return <Ctx.Provider value={{ kind: 'privy', ready: p.ready && (!p.authenticated || ready), signedIn: p.authenticated, address, login: () => p.login(), logout: p.logout, token: p.getAccessToken,
    signMessage: async m => (await signMessage({ message: m }, o)).signature, signBid: async d => (await signTypedData(d, o)).signature }}>{children}</Ctx.Provider>
}
function Local({ children }: { children: ReactNode }) {
  const [key, set] = useState(() => localStorage.getItem('cr_local_key') as Hex | null), a = useMemo(() => key && privateKeyToAccount(key), [key])
  return <Ctx.Provider value={{ kind: 'local', ready: true, signedIn: !!a, address: a ? a.address : null, token: async () => null,
    login: () => { const k = generatePrivateKey(); localStorage.setItem('cr_local_key', k); set(k) }, logout: async () => { localStorage.removeItem('cr_local_key'); set(null) },
    signMessage: m => a!.signMessage({ message: m }), signBid: d => a!.signTypedData(d) }}>{children}</Ctx.Provider>
}
export function WalletProvider({ config, children }: { config: any; children: ReactNode }) {
  if (!config.privyAppId) return <Local>{children}</Local>
  const c = config.chain, chain = defineChain({ id: c.id, name: c.name, nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 }, rpcUrls: { default: { http: [c.rpc] } }, blockExplorers: { default: { name: 'Explorer', url: c.explorer } }, testnet: true })
  return <PrivyProvider appId={config.privyAppId} config={{ defaultChain: chain, supportedChains: [chain], embeddedWallets: { ethereum: { createOnLogin: 'all-users' } }, appearance: { theme: 'light', accentColor: '#d4371c', landingHeader: 'Join the Crisis Room', walletChainType: 'ethereum-only' } }}><Privy>{children}</Privy></PrivyProvider>
}
