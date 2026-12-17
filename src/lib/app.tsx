import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { source } from './data'
import { translate, type Key } from './i18n'
import { applyTheme } from './theme'
import type { Catalog, Company, Lang, Price, Profile } from './types'

type Cart = Record<number, number>
interface Ctx {
  lang: Lang; setLang: (l: Lang) => void; t: (k: Key, v?: Record<string, string | number>) => string
  catalog: Catalog | null; error: boolean; company: Company | null
  /** campo del testo aziendale nella lingua corrente (usa `<campo>_en` se esiste) */
  co: (k: keyof Company) => string
  profile: Profile | null; prices: Record<number, Price>; showPrices: boolean; isCustomer: boolean
  cart: Cart; setQty: (id: number, q: number) => void; clearCart: () => void; cartCount: number
  toast: string; notify: (m: string) => void
  eur: (n: number) => string; fdate: (d: string) => string
  demo: boolean
  /** ricarica catalogo e prezzi (dopo modifiche dall'area admin) */
  reload: () => Promise<void>
  isAdmin: boolean
}
const C = createContext<Ctx>(null as never)
export const useApp = () => useContext(C)

const ls = {
  get(k: string) { try { return localStorage.getItem(k) } catch { return null } },
  set(k: string, v: string) { try { localStorage.setItem(k, v) } catch { /* ignora */ } },
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (ls.get('ms-lang') as Lang) || (navigator.language?.startsWith('en') ? 'en' : 'it'))
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [error, setError] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [prices, setPrices] = useState<Record<number, Price>>({})
  const [cart, setCart] = useState<Cart>(() => { try { return JSON.parse(ls.get('ms-cart') || '{}') } catch { return {} } })
  const [toast, setToast] = useState('')
  const tt = useRef<number>()

  const setLang = (l: Lang) => { setLangState(l); ls.set('ms-lang', l) }
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  useEffect(() => { ls.set('ms-cart', JSON.stringify(cart)) }, [cart])

  useEffect(() => { if (catalog) applyTheme(catalog.theme) }, [catalog])
  useEffect(() => { source.loadCatalog().then(setCatalog).catch(() => setError(true)) }, [])
  const refreshUser = useCallback(async () => {
    try {
      const p = await source.getProfile(); setProfile(p)
      setPrices(await source.loadPrices())
    } catch { setProfile(null); setPrices({}) }
  }, [])
  useEffect(() => { refreshUser(); return source.onAuthChange(refreshUser) }, [refreshUser])

  const reload = useCallback(async () => { try { setCatalog(await source.loadCatalog()); setPrices(await source.loadPrices()) } catch { /* resta la versione precedente */ } }, [])
  const t = useCallback((k: Key, v?: Record<string, string | number>) => translate(lang, k, v), [lang])
  const notify = useCallback((m: string) => { setToast(m); window.clearTimeout(tt.current); tt.current = window.setTimeout(() => setToast(''), 2600) }, [])
  const setQty = useCallback((id: number, q: number) => setCart(c => { const n = { ...c }; if (q > 0) n[id] = Math.min(q, 9999); else delete n[id]; return n }), [])
  const nf = useMemo(() => new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'it-IT', { style: 'currency', currency: 'EUR' }), [lang])
  const df = useMemo(() => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'it-IT', { day: 'numeric', month: 'long', year: 'numeric' }), [lang])
  const company = catalog?.company ?? null
  const co = useCallback((k: keyof Company) => {
    if (!company) return ''
    const en = lang === 'en' ? (company as any)[k + '_en'] : ''
    return String(en || (company as any)[k] || '')
  }, [company, lang])
  const showPrices = !!catalog && (Object.keys(prices).length > 0)

  const value: Ctx = {
    lang, setLang, t, catalog, error, company, co, profile, prices, showPrices,
    isCustomer: profile?.role === 'customer' && profile.status === 'approved',
    cart, setQty, clearCart: () => setCart({}), cartCount: Object.values(cart).reduce((a, b) => a + b, 0),
    toast, notify, eur: n => nf.format(n), fdate: d => df.format(new Date(d + 'T12:00:00')), demo: source.mode === 'demo', reload, isAdmin: profile?.role === 'admin',
  }
  return <C.Provider value={value}>{children}</C.Provider>
}
