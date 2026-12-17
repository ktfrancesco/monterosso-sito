import { useState } from 'react'
import { useApp } from '../lib/app'
import { Pager } from '../components/Pager'
import { ProductCard, useDialog } from '../components/Product'

export default function Promo() {
  const { t, catalog, prices, fdate } = useApp(); const dlg = useDialog(); const [page, setPage] = useState(1); const [size, setSize] = useState(24)
  const list = (catalog?.products ?? []).filter(p => prices[p.id]?.onPromo)
  return <><h2 className="h2">{t('promo.title')}</h2><p className="sub">{t('promo.sub', { n: list.length })}</p>
    {list.length ? <><div className="grid">{list.slice((page - 1) * size, page * size).map(p => <div key={p.id}><ProductCard p={p} onOpen={dlg.open} />{prices[p.id].promoEnd && <div className="ft" style={{ padding: '6px 4px', fontSize: 12, color: 'var(--brand)' }}>{t('promo.until', { d: fdate(prices[p.id].promoEnd!) })}</div>}</div>)}</div>
      <Pager page={page} size={size} total={list.length} onPage={setPage} onSize={n => { setSize(n); setPage(1) }} /></>
      : <div className="empty">{t('promo.none')}</div>}{dlg.node}</>
}
