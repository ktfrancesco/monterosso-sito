import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { AdminProduct, AdminSource, Catalog, Company, DataSource, OrderLine, Price, Product, Profile, RegisterInput } from './types'
import { demoAdmin, loadStore, saveStore } from './demoStore'
import { normPdf, normTheme } from './theme'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const BASE = import.meta.env.BASE_URL
/** Il link "password dimenticata" torna al sito con type=recovery nell'indirizzo: lo ricordiamo prima che il router lo veda. */
try { if (/type=recovery/.test(location.hash)) sessionStorage.setItem('ms-recovery', '1') } catch { /* ignora */ }

/** Percorso relativo al sito (public/…) oppure indirizzo completo (foto caricate su Storage / demo). */
export const imgUrl = (p: string | null | undefined) => (!p ? '' : /^(https?:|data:)/.test(p) ? p : BASE + p.replace(/^\//, ''))
const img = imgUrl

/* ───────────────────────── Modalità demo ─────────────────────────
   Nessun server: i dati (prezzi inventati) vengono dai JSON statici e poi vivono nel browser
   (vedi demoStore.ts), compresi account, ordini e modifiche fatte dall'area admin. */
const DEMO = { customer: { email: 'cliente@demo.it', password: 'demo' }, admin: { email: 'admin@demo.it', password: 'demo' } }
const LS_USER = 'ms-demo-user'
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T } catch { return d } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* storage non disponibile */ } }
const today = () => new Date().toISOString().slice(0, 10)
const finalOf = (p: { price: number | null; promoPrice: number | null; promoEnd: string | null }) => {
  const on = p.promoPrice != null && (!p.promoEnd || p.promoEnd >= today()); return { on, base: p.price ?? 0, eff: on ? p.promoPrice! : p.price ?? 0 }
}

function demoSource(): DataSource {
  const listeners = new Set<() => void>(); const fire = () => listeners.forEach(f => f())
  const self: DataSource = {
    mode: 'demo', admin: demoAdmin,
    async loadCatalog() {
      const s = await loadStore()
      const products: Product[] = s.products.filter(p => p.active && s.brands[p.brand] && s.categories[p.category]?.visible).map(p => ({
        id: p.id!, code: p.code, ean: p.ean, name: p.name, description: p.description, fmt: p.fmt, unit: p.unit, brand: p.brand, category: p.category,
        categoryEn: s.categories[p.category]?.nameEn || p.category, isNew: p.isNew, isPartner: p.isPartner, abv: p.abv, shelfLife: p.shelfLife, pallet: p.pallet, source: p.source,
        image: img(p.image),
      }))
      return { products, company: s.company, pricesPublic: false, theme: normTheme(s.theme), pdf: normPdf(s.pdf) }
    },
    async loadPrices() {
      const me = await self.getProfile()
      if (!me || (me.status !== 'approved' && me.role !== 'admin')) return {}
      const s = await loadStore(); const out: Record<number, Price> = {}; const k = 1 - me.discountPct / 100
      for (const p of s.products) { if (p.price == null) continue; const f = finalOf(p); out[p.id!] = { list: +(f.base * k).toFixed(2), final: +(f.eff * k).toFixed(2), onPromo: f.on, promoEnd: f.on ? p.promoEnd : null } }
      return out
    },
    async getProfile() {
      const email = read<string | null>(LS_USER, null); if (!email) return null
      if (email === DEMO.customer.email) return { id: 'demo', email, company: 'Bar Demo S.r.l.', vat: '01234567890', phone: '', role: 'customer', status: 'approved', discountPct: 0 }
      if (email === DEMO.admin.email) return { id: 'admin', email, company: 'Amministrazione', vat: '', phone: '', role: 'admin', status: 'approved', discountPct: 0 }
      const c = (await loadStore()).clients.find(x => x.email === email); if (!c) return null
      const { password: _p, ...rest } = c; return rest
    },
    onAuthChange(cb) { listeners.add(cb); return () => { listeners.delete(cb) } },
    async signIn(email, password) {
      email = email.trim().toLowerCase(); const c = (await loadStore()).clients.find(x => x.email === email)
      const ok = Object.values(DEMO).some(d => d.email === email && d.password === password) || (c && c.password === password)
      if (!ok) throw new Error('invalid'); write(LS_USER, email); fire()
    },
    async signUp(i: RegisterInput) {
      const email = i.email.trim().toLowerCase(); const s = await loadStore()
      if (s.clients.some(c => c.email === email) || Object.values(DEMO).some(d => d.email === email)) throw new Error('exists')
      s.clients.push({ id: email, email, company: i.company, vat: i.vat, phone: i.phone, role: 'customer', status: 'pending', discountPct: 0, password: i.password })
      saveStore(); write(LS_USER, email); fire(); return { needsConfirm: false }
    },
    async signOut() { write(LS_USER, null); fire() },
    async changePassword() { throw new Error('demo') },
    async resetPassword() { /* in demo non parte nessuna email */ },
    async myOrders() { const me = await self.getProfile(); return me ? structuredClone((await loadStore()).orders.filter(o => o.email === me.email)).reverse() : [] },
    async submitOrder(lines: OrderLine[], note: string) {
      const me = await self.getProfile(); if (!me || me.status !== 'approved' || me.role !== 'customer') throw new Error('not approved')
      if (!lines.length) throw new Error('empty')
      const s = await loadStore(); const k = 1 - me.discountPct / 100
      const items = lines.map(l => { const p = s.products.find(x => x.id === l.productId); if (!p || p.price == null) throw new Error('bad item')
        return { name: p.name, brand: p.brand, code: p.code, fmt: p.fmt, qty: l.qty, price: +(finalOf(p).eff * k).toFixed(2) } })
      const number = s.nextOrder++
      s.orders.push({ id: number, number, company: me.company, vat: me.vat, email: me.email, phone: me.phone, note, status: 'new', total: +items.reduce((a, i) => a + i.price * i.qty, 0).toFixed(2), createdAt: new Date().toISOString(), items })
      saveStore(); return { number }
    },
  }
  return self
}

/* ───────────────────────── Supabase ─────────────────────────
   Il prezzo non è nel catalogo: viene da `product_prices_me`, che il database
   restituisce solo a clienti approvati (o a tutti se `public_prices` è attivo). */
const must = <T,>(r: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> => {
  if (r.error) { const e = new Error(r.error.code === '23503' ? 'Elemento ancora in uso' : r.error.code === '23505' ? 'Esiste già' : r.error.message); throw e }
  return r.data as NonNullable<T>
}

function supabaseAdmin(sb: SupabaseClient): AdminSource {
  const ids = async (table: 'brands' | 'categories') => new Map<string, number>(must(await sb.from(table).select('id,name')).map((r: any) => [r.name, r.id]))
  return {
    async listProducts() {
      const rows: any[] = must(await sb.from('products').select('*, brands(name), categories(name), product_prices(price,promo_price,promo_end)').order('name').range(0, 9999))
      return rows.map(r => { const pp = Array.isArray(r.product_prices) ? r.product_prices[0] : r.product_prices
        return { id: r.id, code: r.code, ean: r.ean, name: r.name, description: r.description, fmt: r.fmt, unit: r.unit, brand: r.brands?.name ?? '', category: r.categories?.name ?? '',
          isNew: r.is_new, isPartner: r.is_partner, abv: r.abv || '', shelfLife: r.shelf_life || '', pallet: r.pallet || '', source: r.source || '', image: r.image_path || '', active: r.active,
          price: pp ? +pp.price : null, promoPrice: pp?.promo_price != null ? +pp.promo_price : null, promoEnd: pp?.promo_end ?? null } as AdminProduct })
    },
    async saveProduct(p) {
      const [b, c] = await Promise.all([ids('brands'), ids('categories')])
      const brand_id = b.get(p.brand), category_id = c.get(p.category); if (!brand_id || !category_id) throw new Error('Marchio o categoria inesistente')
      const row = { code: p.code, ean: p.ean, name: p.name, description: p.description, fmt: p.fmt, unit: p.unit, brand_id, category_id, is_new: p.isNew, is_partner: p.isPartner,
        abv: p.abv || null, shelf_life: p.shelfLife || null, pallet: p.pallet || null, source: p.source || null, image_path: p.image || null, active: p.active }
      let id = p.id
      if (id == null) id = (must(await sb.from('products').insert(row).select('id').single()) as any).id
      else must(await sb.from('products').update(row).eq('id', id))
      if (p.price == null) must(await sb.from('product_prices').delete().eq('product_id', id))
      else must(await sb.from('product_prices').upsert({ product_id: id, price: p.price, promo_price: p.promoPrice, promo_end: p.promoEnd || null }))
    },
    async deleteProducts(ids) { for (let i = 0; i < ids.length; i += 100) must(await sb.from('products').delete().in('id', ids.slice(i, i + 100))) },
    async deleteProduct(id) { must(await sb.from('products').delete().eq('id', id)) },
    async listBrands() {
      const [bs, ps]: any[] = await Promise.all([sb.from('brands').select('name,visible').order('name'), sb.from('products').select('brand_id,brands(name)').range(0, 9999)])
      const n = new Map<string, number>(); (must(ps) as any[]).forEach(r => n.set(r.brands?.name, (n.get(r.brands?.name) || 0) + 1))
      return (must(bs) as any[]).map(r => ({ name: r.name, visible: r.visible, count: n.get(r.name) || 0 }))
    },
    async saveBrand(old, name, visible) {
      name = name.trim(); if (!name) throw new Error('Nome obbligatorio')
      if (old) must(await sb.from('brands').update({ name, visible }).eq('name', old)); else must(await sb.from('brands').insert({ name, visible }))
    },
    async deleteBrand(name) { must(await sb.from('brands').delete().eq('name', name)) },
    async listCategories() {
      const [cs, ps]: any[] = await Promise.all([sb.from('categories').select('name,name_en,visible').order('name'), sb.from('products').select('category_id,categories(name)').range(0, 9999)])
      const n = new Map<string, number>(); (must(ps) as any[]).forEach(r => n.set(r.categories?.name, (n.get(r.categories?.name) || 0) + 1))
      return (must(cs) as any[]).map(r => ({ name: r.name, nameEn: r.name_en || '', visible: r.visible, count: n.get(r.name) || 0 }))
    },
    async saveCategory(old, name, nameEn, visible) {
      name = name.trim(); if (!name) throw new Error('Nome obbligatorio')
      const row = { name, name_en: nameEn.trim() || null, visible }
      if (old) must(await sb.from('categories').update(row).eq('name', old)); else must(await sb.from('categories').insert(row))
    },
    async deleteCategory(name) { must(await sb.from('categories').delete().eq('name', name)) },
    async listClients() {
      return (must(await sb.from('profiles').select('*').eq('role', 'customer').order('created_at', { ascending: false })) as any[]).map(d => ({ id: d.id, email: d.email, company: d.company, vat: d.vat, phone: d.phone, role: d.role, status: d.status, discountPct: +d.discount_pct }))
    },
    async updateClient(id, patch) { must(await sb.from('profiles').update({ status: patch.status, discount_pct: Math.min(90, Math.max(0, patch.discountPct)) }).eq('id', id)) },
    async listOrders() {
      return (must(await sb.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).range(0, 999)) as any[]).map(o => ({
        id: o.id, number: o.number, company: o.company, vat: o.vat, email: o.email, phone: o.phone, note: o.note, status: o.status, total: +o.total, createdAt: o.created_at,
        items: (o.order_items || []).map((i: any) => ({ name: i.name, brand: i.brand, code: i.code, fmt: i.fmt, qty: i.qty, price: +i.price })) }))
    },
    async setOrderStatus(id, status) { must(await sb.from('orders').update({ status }).eq('id', id)) },
    async uploadImage(file, baseName) {
      const slug = baseName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'foto'
      const path = `products/${Date.now()}-${slug}.webp`
      const up = await sb.storage.from('product-images').upload(path, file, { contentType: 'image/webp', upsert: false })
      if (up.error) throw new Error(up.error.message)
      return sb.storage.from('product-images').getPublicUrl(path).data.publicUrl
    },
    async setClientPassword(id, password) {
      const { data, error } = await sb.functions.invoke('admin-users', { body: { action: 'set_password', userId: id, password } })
      if (error) { let m = error.message; try { const j = await (error as any).context?.json?.(); if (j?.error) m = j.error } catch { /* ignora */ } throw new Error(m) }
      if ((data as any)?.error) throw new Error((data as any).error)
    },
    async getLook() {
      const rows = must(await sb.from('settings').select('key,value').in('key', ['theme', 'pdf'])) as any[]; const m = Object.fromEntries(rows.map(r => [r.key, r.value]))
      return { theme: normTheme(m.theme), pdf: normPdf(m.pdf) }
    },
    async saveLook(theme, pdf) { must(await sb.from('settings').upsert([{ key: 'theme', value: theme, public: true }, { key: 'pdf', value: pdf, public: true }])) },
    async getCompany() { return must(await sb.from('settings').select('value').eq('key', 'company').single()).value as Company },
    async saveCompany(c) { must(await sb.from('settings').upsert({ key: 'company', value: c, public: true })) },
  }
}

function supabaseSource(): DataSource {
  const sb = createClient(url!, anon!)
  return {
    mode: 'supabase', admin: supabaseAdmin(sb),
    async loadCatalog() {
      const [prods, sets] = await Promise.all([
        sb.from('products').select('*, brands(name), categories(name,name_en)').eq('active', true).order('name').range(0, 4999),
        sb.from('settings').select('key,value').eq('public', true),
      ])
      if (prods.error) throw prods.error
      if (sets.error) throw sets.error
      const s: Record<string, any> = Object.fromEntries((sets.data || []).map(r => [r.key, r.value]))
      const products: Product[] = (prods.data || []).map((p: any) => ({
        id: p.id, code: p.code, ean: p.ean, name: p.name, description: p.description, fmt: p.fmt, unit: p.unit,
        brand: p.brands?.name ?? '', category: p.categories?.name ?? '', categoryEn: p.categories?.name_en || p.categories?.name || '',
        isNew: p.is_new, isPartner: p.is_partner, abv: p.abv || '', shelfLife: p.shelf_life || '', pallet: p.pallet || '', source: p.source || '', image: img(p.image_path),
      }))
      return { products, company: s.company as Company, pricesPublic: s.public_prices === true, theme: normTheme(s.theme), pdf: normPdf(s.pdf) }
    },
    async loadPrices() {
      const { data, error } = await sb.from('product_prices_me').select('product_id,list_price,final_price,on_promo,promo_end').range(0, 4999)
      if (error) return {}
      const out: Record<number, Price> = {}
      for (const r of data || []) out[r.product_id] = { list: +r.list_price, final: +r.final_price, onPromo: !!r.on_promo, promoEnd: r.promo_end }
      return out
    },
    async getProfile() {
      const { data: { session } } = await sb.auth.getSession()
      if (!session) return null
      const { data } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle()
      if (!data) return null
      return { id: data.id, email: data.email, company: data.company, vat: data.vat, phone: data.phone, role: data.role, status: data.status, discountPct: +data.discount_pct }
    },
    onAuthChange(cb) { const { data } = sb.auth.onAuthStateChange(() => cb()); return () => data.subscription.unsubscribe() },
    async signIn(email, password) { const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password }); if (error) throw error },
    async signUp(i) {
      const { data, error } = await sb.auth.signUp({ email: i.email.trim(), password: i.password, options: { data: { company: i.company, vat: i.vat, phone: i.phone } } })
      if (error) throw error
      return { needsConfirm: !data.session }
    },
    async signOut() { await sb.auth.signOut() },
    async myOrders() {
      const { data: { session } } = await sb.auth.getSession(); if (!session) return []
      const rows = must(await sb.from('orders').select('*, order_items(*)').eq('customer_id', session.user.id).order('created_at', { ascending: false }).range(0, 199)) as any[]
      return rows.map(o => ({ id: o.id, number: o.number, company: o.company, vat: o.vat, email: o.email, phone: o.phone, note: o.note, status: o.status, total: +o.total, createdAt: o.created_at,
        items: (o.order_items || []).map((i: any) => ({ name: i.name, brand: i.brand, code: i.code, fmt: i.fmt, qty: i.qty, price: +i.price })) }))
    },
    async changePassword(password) { const { error } = await sb.auth.updateUser({ password }); if (error) throw error },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname }); if (error) throw error
    },
    async submitOrder(lines, note) {
      const { data, error } = await sb.rpc('create_order', { p_items: lines.map(l => ({ product_id: l.productId, qty: l.qty })), p_note: note })
      if (error) throw error
      return { number: data as number }
    },
  }
}

export const source: DataSource = url && anon ? supabaseSource() : demoSource()
