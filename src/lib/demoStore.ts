/* Archivio della modalità demo: tutto nel browser (localStorage), caricato la prima volta dai JSON statici.
   Imita le tabelle del database, così l'area admin si può provare senza Supabase. */
import { normPdf, normTheme } from './theme'
import type { AdminBrand, AdminCategory, AdminOrder, AdminProduct, AdminSource, Company, PdfSettings, Profile, Theme } from './types'

const BASE = import.meta.env.BASE_URL
const KEY = 'ms-demo-store-v1'
export interface Store {
  company: Company; products: AdminProduct[]; theme?: Theme; pdf?: PdfSettings
  brands: Record<string, boolean>; categories: Record<string, { nameEn: string; visible: boolean }>
  clients: (Profile & { password: string })[]; orders: AdminOrder[]; nextId: number; nextOrder: number
}
let mem: Store | null = null
let loading: Promise<Store> | null = null

export function loadStore(): Promise<Store> {
  if (mem) return Promise.resolve(mem)
  return (loading ??= (async () => {
    try { const raw = localStorage.getItem(KEY); if (raw) return (mem = JSON.parse(raw) as Store) } catch { /* riparte dai dati base */ }
    const d: any = await (await fetch(BASE + 'data/catalog.json')).json()
    const pr: Record<string, [number, number | null, string | null]> = await (await fetch(BASE + 'data/prices.json')).json()
    const products: AdminProduct[] = d.products.map((p: any) => ({
      id: p.id, code: p.code, ean: p.ean, name: p.name, description: p.description, fmt: p.fmt, unit: p.unit, brand: p.brand, category: p.category,
      isNew: p.isNew, isPartner: p.isPartner, abv: p.abv, shelfLife: p.shelfLife, pallet: p.pallet, source: p.source, image: p.image, active: true,
      price: pr[p.id]?.[0] ?? null, promoPrice: pr[p.id]?.[1] ?? null, promoEnd: pr[p.id]?.[2] ?? null,
    }))
    const brands: Store['brands'] = {}; products.forEach(p => (brands[p.brand] = true))
    const categories: Store['categories'] = Object.fromEntries(d.categories.map((c: any) => [c.name, { nameEn: c.nameEn || '', visible: true }]))
    return (mem = { company: d.settings, products, brands, categories, clients: [], orders: [], nextId: Math.max(...products.map(p => p.id!)) + 1, nextOrder: 1001 })
  })())
}
export function saveStore() { try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch { /* spazio finito: i dati restano in memoria */ } }
export function resetStore() { try { localStorage.removeItem(KEY) } catch { /* */ } mem = null; loading = null }

const err = (m: string) => { throw new Error(m) }

export const demoAdmin: AdminSource = {
  async listProducts() { return structuredClone((await loadStore()).products) },
  async saveProduct(p) {
    const s = await loadStore()
    if (!s.brands[p.brand] && !(p.brand in s.brands)) err('Marchio inesistente')
    if (!(p.category in s.categories)) err('Categoria inesistente')
    if (p.id == null) s.products.push({ ...p, id: s.nextId++ })
    else { const i = s.products.findIndex(x => x.id === p.id); if (i < 0) err('Articolo non trovato'); s.products[i] = { ...p } }
    saveStore()
  },
  async deleteProducts(ids) { const s = await loadStore(); const x = new Set(ids); s.products = s.products.filter(p => !x.has(p.id!)); saveStore() },
  async deleteProduct(id) { const s = await loadStore(); s.products = s.products.filter(p => p.id !== id); saveStore() },
  async listBrands(): Promise<AdminBrand[]> { const s = await loadStore(); return Object.entries(s.brands).map(([name, visible]) => ({ name, visible, count: s.products.filter(p => p.brand === name).length })).sort((a, b) => a.name.localeCompare(b.name, 'it')) },
  async saveBrand(old, name, visible) {
    const s = await loadStore(); name = name.trim(); if (!name) err('Nome obbligatorio')
    if (name !== old && name in s.brands) err('Esiste già')
    if (old && old !== name) { delete s.brands[old]; s.products.forEach(p => { if (p.brand === old) p.brand = name }) }
    s.brands[name] = visible; saveStore()
  },
  async deleteBrand(name) { const s = await loadStore(); if (s.products.some(p => p.brand === name)) err('Il marchio ha ancora articoli'); delete s.brands[name]; saveStore() },
  async listCategories(): Promise<AdminCategory[]> { const s = await loadStore(); return Object.entries(s.categories).map(([name, c]) => ({ name, nameEn: c.nameEn, visible: c.visible, count: s.products.filter(p => p.category === name).length })).sort((a, b) => a.name.localeCompare(b.name, 'it')) },
  async saveCategory(old, name, nameEn, visible) {
    const s = await loadStore(); name = name.trim(); if (!name) err('Nome obbligatorio')
    if (name !== old && name in s.categories) err('Esiste già')
    if (old && old !== name) { delete s.categories[old]; s.products.forEach(p => { if (p.category === old) p.category = name }) }
    s.categories[name] = { nameEn: nameEn.trim(), visible }; saveStore()
  },
  async deleteCategory(name) { const s = await loadStore(); if (s.products.some(p => p.category === name)) err('La categoria ha ancora articoli'); delete s.categories[name]; saveStore() },
  async listClients() { const s = await loadStore(); return s.clients.map(({ password: _p, ...c }) => c).reverse() },
  async updateClient(id, patch) {
    const s = await loadStore(); const c = s.clients.find(x => x.id === id); if (!c) err('Cliente non trovato')
    c!.status = patch.status; c!.discountPct = Math.min(90, Math.max(0, patch.discountPct)); saveStore()
  },
  async listOrders() { return structuredClone((await loadStore()).orders).reverse() },
  async uploadImage(file) {
    return new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('Lettura file non riuscita')); r.readAsDataURL(file) })
  },
  async setClientPassword(id, password) { const s = await loadStore(); const c = s.clients.find(x => x.id === id); if (!c) err('Cliente non trovato'); c!.password = password; saveStore() },
  async getLook() { const s = await loadStore(); return { theme: normTheme(s.theme), pdf: normPdf(s.pdf) } },
  async saveLook(theme, pdf) { const s = await loadStore(); s.theme = theme; s.pdf = pdf; saveStore() },
  async getCompany() { return structuredClone((await loadStore()).company) },
  async saveCompany(c) { const s = await loadStore(); s.company = c; saveStore() },
  async setOrderStatus(id, status) { const s = await loadStore(); const o = s.orders.find(x => x.id === id); if (o) o.status = status; saveStore() },
}
