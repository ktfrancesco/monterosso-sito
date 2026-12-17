import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../lib/app'
import type { Product } from '../lib/types'

export function usePrice(p: Product) { const { prices } = useApp(); return prices[p.id] }
export const catName = (p: Product, lang: string) => (lang === 'en' ? p.categoryEn : p.category)

export function PriceTag({ p }: { p: Product }) {
  const { eur, t } = useApp(); const pr = usePrice(p)
  if (!pr) return <span className="lock">{t('card.locked')}</span>
  return <span>{pr.onPromo && <><s>{eur(pr.list)}</s>{' '}</>}<b>{eur(pr.final)}</b> <small>{p.unit}</small></span>
}

export function ProductCard({ p, onOpen }: { p: Product; onOpen: (p: Product) => void }) {
  const { t, company, prices } = useApp(); const pr = prices[p.id]
  const off = pr?.onPromo ? Math.round((1 - pr.final / pr.list) * 100) : 0
  return (
    <article className="card">
      <div className="ph"><img loading="lazy" src={p.image} alt={p.name} width={300} height={300} /></div>
      {p.isNew && <span className="newb">{t('card.new')}</span>}
      {pr?.onPromo && <span className="promob">{t('card.promo')} −{off}%</span>}
      {p.isPartner && <span className="partnerb">{company?.partnerName.toUpperCase()}</span>}
      <div className="bd"><span className="br">{p.brand}</span><span className="nm">{p.name}</span><span className="ft">{p.fmt}</span>
        <div className="pr"><span className="ft">{p.code ? `${t('card.code')} ${p.code}` : p.abv ? `${p.abv} ${t('card.vol')}` : ''}</span><PriceTag p={p} /></div></div>
      <button className="open" onClick={() => onOpen(p)} aria-label={p.name} />
    </article>
  )
}

export function ProductRows({ items, onOpen }: { items: Product[]; onOpen: (p: Product) => void }) {
  const { t, lang, prices, eur } = useApp()
  return (
    <div className="panel tw"><table className="dt lt"><thead><tr><th className="c-img" /><th>{t('order.line')}</th><th>{t('det.format')}</th><th>{t('det.code')}</th><th className="num c-num">{t('cat.price')}</th></tr></thead>
      <tbody>{items.map(p => { const pr = prices[p.id]; return (
        <tr key={p.id} tabIndex={0} onClick={() => onOpen(p)} onKeyDown={e => { if (e.key === 'Enter') onOpen(p) }}>
          <td className="c-img"><img src={p.image} alt="" loading="lazy" width={48} height={48} /></td>
          <td><b>{p.name}</b>{pr?.onPromo && <span className="tg">{t('card.promo')}</span>}<br /><small className="count">{p.brand} · {catName(p, lang)}</small></td>
          <td>{p.fmt}</td><td>{p.code}</td>
          <td className="num">{pr ? <>{pr.onPromo && <s className="count">{eur(pr.list)} </s>}<b>{eur(pr.final)}</b></> : <span className="lock">{t('common.reserved')}</span>}</td>
        </tr>) })}</tbody></table></div>
  )
}

export function ProductDialog({ p, onClose }: { p: Product; onClose: () => void }) {
  const { t, co, lang, company, prices, eur, fdate, isCustomer, setQty, cart, notify } = useApp()
  const [q, setQ] = useState(1); const ref = useRef<HTMLDivElement>(null); const pr = prices[p.id]
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; prev?.focus() }
  }, [onClose])
  const rows: [string, string][] = ([[t('det.format'), p.fmt], [t('det.abv'), p.abv], [t('det.shelf'), p.shelfLife], [t('det.pallet'), p.pallet], [t('det.code'), p.code], [t('det.ean'), p.ean], [t('det.source'), p.source]] as [string, string][]).filter(r => r[1])
  return (
    <div className="modal" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="box" role="dialog" aria-modal="true" aria-label={p.name} tabIndex={-1} ref={ref} style={{ outline: 'none' }}>
        <div className="dm"><div className="im"><img src={p.image} alt={p.name} /></div>
          <div>
            <span className="br" style={{ font: '700 11px var(--sans)', letterSpacing: '.09em', textTransform: 'uppercase', color: 'var(--gold)' }}>{p.brand} · {catName(p, lang)}</span>
            <h3 style={{ fontSize: 30, margin: '4px 0 6px' }}>{p.name}</h3>
            {p.isPartner && <p className="count" style={{ margin: '0 0 6px' }}>{t('det.with', { name: company?.partnerName ?? '' })}</p>}
            {p.description && <p style={{ margin: '0 0 6px' }}>{p.description}</p>}
            {rows.length > 0 && <table className="spec"><tbody>{rows.map(r => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td></tr>)}</tbody></table>}
            {pr ? <p style={{ margin: '8px 0' }}>{pr.onPromo && <s className="count">{eur(pr.list)} </s>}<b style={{ font: '600 28px var(--serif)', color: 'var(--brand)' }}>{eur(pr.final)}</b> <span className="count">{p.unit} · {t('det.vatEx')}</span>{pr.onPromo && pr.promoEnd && <><br /><span className="count">{t('promo.until', { d: fdate(pr.promoEnd) })}</span></>}</p>
              : <div className="msg" style={{ background: 'var(--gold-soft)' }}>{t('det.lockedMsg')} <Link className="btn sm" to="/accedi" onClick={onClose}>{t('det.signin')}</Link></div>}
            {isCustomer && <p style={{ margin: '10px 0 0', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="qty"><input type="number" min={1} max={9999} value={q} aria-label={t('det.qty')} onChange={e => setQ(Math.max(1, +e.target.value || 1))} /></span>
              <button className="btn gold" onClick={() => { setQty(p.id, (cart[p.id] || 0) + q); notify(t('det.added')); onClose() }}>{t('det.add')}</button></p>}
            <p style={{ margin: '12px 0 0' }}><button className="btn sec" onClick={onClose}>{t('det.close')}</button></p>
          </div></div>
      </div>
    </div>
  )
}

/** Apre/chiude la scheda prodotto: usato da catalogo, promozioni e home. */
export function useDialog() {
  const [p, setP] = useState<Product | null>(null)
  return { open: setP, node: p ? <ProductDialog p={p} onClose={() => setP(null)} /> : null }
}
