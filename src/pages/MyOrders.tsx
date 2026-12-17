import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../lib/app'
import { source } from '../lib/data'
import type { AdminOrder } from '../lib/types'

export default function MyOrders() {
  const { t, eur, lang, profile } = useApp(); const [list, setList] = useState<AdminOrder[] | null>(null)
  useEffect(() => { source.myOrders().then(setList).catch(() => setList([])) }, [profile?.id])
  const fd = (iso: string) => new Date(iso).toLocaleDateString(lang === 'en' ? 'en-GB' : 'it-IT', { dateStyle: 'medium' })
  if (!list) return <p className="loading">{t('common.loading')}</p>
  return <div className="page" style={{ maxWidth: 900 }}><h2>{t('orders.title')}</h2>
    {list.length === 0 ? <div className="empty">{t('orders.none')}<br /><Link className="btn sm" style={{ marginTop: 12 }} to="/catalogo">{t('hero.browse')}</Link></div>
      : list.map(o => <details className="panel" key={o.id} style={{ marginBottom: 10 }}>
        <summary style={{ cursor: 'pointer', display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <span><b>{t('orders.n', { n: o.number })}</b> <span className="count">· {fd(o.createdAt)} · {o.items.length} {t('orders.items')}</span></span>
          <span><span className="tg">{t(o.status === 'done' ? 'orders.done' : 'orders.new')}</span> <b>{eur(o.total)}</b></span></summary>
        <div className="tw" style={{ marginTop: 10 }}><table className="dt lt"><tbody>{o.items.map((i, k) => <tr key={k}><td><b>{i.name}</b><br /><small className="count">{i.brand} · {i.fmt}</small></td><td className="num">{i.qty} × {eur(i.price)}</td><td className="num">{eur(i.qty * i.price)}</td></tr>)}</tbody></table></div>
        {o.note && <p className="count">{o.note}</p>}</details>)}</div>
}
