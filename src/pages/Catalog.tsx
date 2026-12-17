import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../lib/app'
import { Pager } from '../components/Pager'
import { ProductCard, ProductRows, catName, useDialog } from '../components/Product'
import type { Product } from '../lib/types'

type Sort = 'name' | 'brand' | 'new' | 'pa' | 'pd'
type Layout = 'grid' | 'list'
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

interface F { q: string; cat: string; brands: string[]; promo: boolean; nw: boolean; partner: boolean; pmin: string; pmax: string }

export default function Catalog() {
  const { catalog, t, lang, prices, showPrices, eur, company, notify } = useApp(); const [pdfBusy, setPdfBusy] = useState(false)
  const [sp, setSp] = useSearchParams()
  const dlg = useDialog()
  const [sort, setSort] = useState<Sort>('name'); const [layout, setLayout] = useState<Layout>('grid')
  const [page, setPage] = useState(1); const [size, setSize] = useState(24)
  const [railOpen, setRailOpen] = useState(false); const [bq, setBq] = useState(''); const [allBrands, setAllBrands] = useState(false)
  const top = useRef<HTMLDivElement>(null)

  const f: F = { q: sp.get('q') || '', cat: sp.get('cat') || '', brands: sp.getAll('brand'), promo: sp.has('promo'), nw: sp.has('new'), partner: sp.has('partner'), pmin: sp.get('pmin') || '', pmax: sp.get('pmax') || '' }
  const set = (patch: Partial<F>) => {
    const n = { ...f, ...patch }; const p = new URLSearchParams()
    if (n.q) p.set('q', n.q); if (n.cat) p.set('cat', n.cat); n.brands.forEach(b => p.append('brand', b))
    if (n.promo) p.set('promo', '1'); if (n.nw) p.set('new', '1'); if (n.partner) p.set('partner', '1')
    if (n.pmin) p.set('pmin', n.pmin); if (n.pmax) p.set('pmax', n.pmax)
    setSp(p, { replace: true }); setPage(1)
  }
  const key = sp.toString() + sort + layout
  useEffect(() => { setPage(1) }, [key])

  const all = catalog?.products ?? []
  const match = (p: Product, skip?: 'cat' | 'brands'): boolean => {
    if (f.q) { const hay = norm(`${p.name} ${p.brand} ${p.code} ${p.ean} ${p.category}`); if (!norm(f.q).split(/\s+/).every(w => hay.includes(w))) return false }
    if (skip !== 'cat' && f.cat && p.category !== f.cat) return false
    if (skip !== 'brands' && f.brands.length && !f.brands.includes(p.brand)) return false
    const pr = prices[p.id]
    if (f.promo && !pr?.onPromo) return false
    if (f.nw && !p.isNew) return false
    if (f.partner && !p.isPartner) return false
    if (f.pmin && (!pr || pr.final < +f.pmin)) return false
    if (f.pmax && (!pr || pr.final > +f.pmax)) return false
    return true
  }
  const list = useMemo(() => {
    const l = all.filter(p => match(p))
    const cmp: Record<Sort, (a: Product, b: Product) => number> = {
      name: (a, b) => a.name.localeCompare(b.name, 'it'), brand: (a, b) => a.brand.localeCompare(b.brand, 'it') || a.name.localeCompare(b.name, 'it'),
      new: (a, b) => +b.isNew - +a.isNew || a.name.localeCompare(b.name, 'it'),
      pa: (a, b) => (prices[a.id]?.final ?? 1e9) - (prices[b.id]?.final ?? 1e9), pd: (a, b) => (prices[b.id]?.final ?? -1) - (prices[a.id]?.final ?? -1),
    }
    return l.sort(cmp[sort])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, sp, sort, prices])

  // conteggi "a faccette": ogni gruppo ignora il proprio filtro, così si vede cosa si ottiene cambiando scelta
  const catCounts = new Map<string, number>(); const brandCounts = new Map<string, number>()
  for (const p of all) {
    if (match(p, 'cat')) catCounts.set(p.category, (catCounts.get(p.category) || 0) + 1)
    if (match(p, 'brands')) brandCounts.set(p.brand, (brandCounts.get(p.brand) || 0) + 1)
  }
  const catsAll = [...new Set(all.map(p => p.category))]
  const brandsAll = [...new Set(all.map(p => p.brand))]
  const catLabel = (c: string) => (lang === 'en' ? all.find(p => p.category === c)?.categoryEn : c) || c
  const bqn = norm(bq.trim())
  let bs = brandsAll.filter(b => f.brands.includes(b) || !bqn || norm(b).includes(bqn))
    .sort((a, b) => (+f.brands.includes(b) - +f.brands.includes(a)) || ((brandCounts.get(b) || 0) - (brandCounts.get(a) || 0)) || a.localeCompare(b, 'it'))
  const bsv = bs.length > 8 && !bqn && !allBrands ? bs.slice(0, 8) : bs
  const cs = catsAll.sort((a, b) => ((catCounts.get(b) || 0) > 0 ? 1 : 0) - ((catCounts.get(a) || 0) > 0 ? 1 : 0) || (catCounts.get(b) || 0) - (catCounts.get(a) || 0) || a.localeCompare(b, 'it'))

  const chips: [string, string, () => void][] = []
  if (f.q) chips.push([`“${f.q}”`, 'q', () => set({ q: '' })])
  if (f.cat) chips.push([catLabel(f.cat), 'c', () => set({ cat: '' })])
  f.brands.forEach(b => chips.push([b, 'b' + b, () => set({ brands: f.brands.filter(x => x !== b) })]))
  if (f.promo) chips.push([t('cat.promo'), 'p', () => set({ promo: false })])
  if (f.nw) chips.push([t('cat.novelty'), 'n', () => set({ nw: false })])
  if (f.partner) chips.push([t('cat.partner'), 'pt', () => set({ partner: false })])
  if (f.pmin || f.pmax) chips.push([`${eur(+f.pmin || 0)}–${f.pmax ? eur(+f.pmax) : '∞'}`, 'pr', () => set({ pmin: '', pmax: '' })])

  const pageItems = list.slice((page - 1) * size, page * size)
  const goPage = (p: number) => { setPage(p); top.current?.scrollIntoView({ block: 'start' }) }
  const promoCount = all.filter(p => match(p) || true).filter(p => prices[p.id]?.onPromo).length
  const opt = (k: 'promo' | 'nw' | 'partner', label: string, n: number) => (
    <label className="chk"><input type="checkbox" checked={k === 'promo' ? f.promo : k === 'nw' ? f.nw : f.partner} onChange={e => set({ [k]: e.target.checked } as Partial<F>)} />{label}<em>{n}</em></label>)
  const sorts: [Sort, string][] = [['name', 'cat.sort.name'], ['brand', 'cat.sort.brand'], ['new', 'cat.sort.new'], ...(showPrices ? [['pa', 'cat.sort.pa'], ['pd', 'cat.sort.pd']] as [Sort, string][] : [])] as [Sort, string][]
  const reset = () => { setSp({}, { replace: true }); setBq('') }

  return (
    <div className="page-wide">
      <h2 className="h2">{t('cat.title')}</h2>
      <div className="cols">
        <aside className={'rail' + (railOpen ? ' open' : '')} aria-label={t('cat.filters')}>
          <div className="rhead"><b>{t('cat.filters')}</b>{chips.length > 0 && <button className="lnk" onClick={reset}>{t('cat.reset')}</button>}</div>
          <details className="fs" open><summary>{t('cat.category')}</summary>
            <button className="catline" aria-pressed={!f.cat} onClick={() => set({ cat: '' })}>{t('cat.all')}<em>{[...catCounts.values()].reduce((a, b) => a + b, 0)}</em></button>
            {cs.map(c => { const n = catCounts.get(c) || 0; return <button key={c} className="catline" aria-pressed={f.cat === c} disabled={!n && f.cat !== c} onClick={() => set({ cat: c })}>{catLabel(c)}<em>{n}</em></button> })}
          </details>
          <details className="fs" open><summary>{t('cat.brand')}</summary>
            {brandsAll.length > 8 && <input type="search" placeholder={t('cat.brandSearch')} value={bq} onChange={e => setBq(e.target.value)} aria-label={t('cat.brandSearch')} style={{ marginBottom: 6 }} />}
            {bsv.map(b => { const n = brandCounts.get(b) || 0; return <label key={b} className={'chk' + (n || f.brands.includes(b) ? '' : ' off')}><input type="checkbox" checked={f.brands.includes(b)} onChange={e => set({ brands: e.target.checked ? [...f.brands, b] : f.brands.filter(x => x !== b) })} />{b}<em>{n}</em></label> })}
            {bs.length > 8 && !bqn && <button className="lnk" onClick={() => setAllBrands(a => !a)}>{allBrands ? '−' : `+${bs.length - 8}`}</button>}
          </details>
          <details className="fs" open><summary>{t('home.offers')}</summary>
            {opt('promo', t('cat.promo'), all.filter(p => match(p) || !f.promo ? prices[p.id]?.onPromo : false).length || promoCount)}
            {opt('nw', t('cat.novelty'), all.filter(p => p.isNew).length)}
            {opt('partner', t('cat.partner'), all.filter(p => p.isPartner).length)}
          </details>
          {showPrices && <details className="fs" open><summary>{t('cat.price')} (€)</summary>
            <div className="prow"><input type="number" min={0} step={0.5} placeholder={t('cat.from')} value={f.pmin} onChange={e => set({ pmin: e.target.value })} aria-label={t('cat.from')} /><span>–</span><input type="number" min={0} step={0.5} placeholder={t('cat.to')} value={f.pmax} onChange={e => set({ pmax: e.target.value })} aria-label={t('cat.to')} /></div></details>}
          <button className="btn rclose" onClick={() => { setRailOpen(false); window.scrollTo(0, 0) }}>{t('cat.show', { n: list.length })}</button>
        </aside>
        <section ref={top} style={{ scrollMarginTop: 80 }}>
          <div className="tools">
            <button className="btn sec mfilter" onClick={() => setRailOpen(o => !o)}>{t('cat.filters')}{chips.length ? ` (${chips.length})` : ''}</button>
            <input type="search" placeholder={t('cat.search')} value={f.q} onChange={e => set({ q: e.target.value })} aria-label={t('cat.search')} />
            <label className="tsel">{t('cat.sort')}<select value={sort} onChange={e => setSort(e.target.value as Sort)}>{sorts.map(([k, l]) => <option key={k} value={k}>{t(l as never)}</option>)}</select></label>
            <button className="btn sm" disabled={pdfBusy || !company} onClick={async () => {
              setPdfBusy(true)
              try { const { catalogPdf } = await import('../lib/pdf'); await catalogPdf(all.map(p => { const pr = prices[p.id]; return { name: p.name, brand: p.brand, category: lang === 'en' ? p.categoryEn : p.category, fmt: p.fmt, code: p.code, image: p.image, price: pr?.final ?? null, oldPrice: pr?.onPromo ? pr.list : null } }), company!, lang, showPrices, lang === 'en' ? 'catalogue.pdf' : 'catalogo.pdf', catalog!.pdf, catalog!.theme) }
              catch { notify(t('cat.pdfErr')) } finally { setPdfBusy(false) }
            }}>{pdfBusy ? t('cat.pdfBusy') : t('cat.pdf')}</button>
            <div className="seg" role="group">{(['grid', 'list'] as const).map(l => <button key={l} aria-pressed={layout === l} onClick={() => setLayout(l)}>{t(l === 'grid' ? 'cat.grid' : 'cat.list')}</button>)}</div>
          </div>
          <div className="chips" aria-live="polite">
            <span className="count"><b>{list.length}</b> {t('cat.results', { n: '' }).trim()}</span>
            {chips.map(([l, k, rm]) => <button key={k} className="chip" onClick={rm} aria-label={`× ${l}`}>{l} ×</button>)}
            {chips.length > 0 && <button className="lnk" onClick={reset}>{t('cat.reset')}</button>}
          </div>
          {list.length === 0 ? <div className="empty">{t('cat.none')}{chips.length > 0 && <><br /><button className="btn sec sm" style={{ marginTop: 12 }} onClick={reset}>{t('cat.reset')}</button></>}</div>
            : <>{layout === 'list' ? <ProductRows items={pageItems} onOpen={dlg.open} /> : <div className="grid">{pageItems.map(p => <ProductCard key={p.id} p={p} onOpen={dlg.open} />)}</div>}
              <Pager page={page} size={size} total={list.length} onPage={goPage} onSize={n => { setSize(n); setPage(1) }} /></>}
        </section>
      </div>
      {dlg.node}
    </div>
  )
}
export { catName }
