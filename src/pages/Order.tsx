import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../lib/app'
import { source } from '../lib/data'

export default function Order() {
  const { t, catalog, prices, cart, setQty, clearCart, eur, profile, isCustomer } = useApp()
  const [note, setNote] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState(false); const [done, setDone] = useState<string | number | null>(null)
  if (done !== null) return <div className="page"><h2>{t('order.sent')}</h2><div className="msg ok">{t('order.sentText', { n: done })}</div><p><Link className="btn" to="/catalogo">{t('order.new')}</Link></p></div>
  const lines = Object.entries(cart).map(([id, q]) => ({ p: catalog?.products.find(x => x.id === +id), q })).filter(l => l.p)
  const total = lines.reduce((s, l) => s + (prices[l.p!.id]?.final ?? 0) * l.q, 0)
  const send = async () => {
    setBusy(true); setErr(false)
    try { const r = await source.submitOrder(lines.map(l => ({ productId: l.p!.id, qty: l.q })), note); clearCart(); setDone(r.number) } catch { setErr(true) } finally { setBusy(false) }
  }
  return <div className="page" style={{ maxWidth: 980 }}><h2>{t('order.title')}</h2><p className="sub">{t('order.noPay')}</p>
    {!profile && <div className="msg">{t('order.needLogin')} <Link className="btn sm" to="/accedi">{t('nav.login')}</Link></div>}
    {profile && !isCustomer && <div className="msg">{t('order.needApproved')}</div>}
    {lines.length === 0 ? <div className="empty">{t('order.empty')}<br /><Link className="btn sm" style={{ marginTop: 12 }} to="/catalogo">{t('hero.browse')}</Link></div> : <>
      <div className="panel tw"><table className="dt lt"><thead><tr><th className="c-img" /><th>{t('order.line')}</th><th className="num">{t('order.unit')}</th><th>{t('det.qty')}</th><th className="num">{t('order.sum')}</th><th /></tr></thead>
        <tbody>{lines.map(({ p, q }) => { const pr = prices[p!.id]; return <tr key={p!.id}>
          <td className="c-img"><img src={p!.image} alt="" width={48} height={48} /></td><td><b>{p!.name}</b><br /><small className="count">{p!.brand} · {p!.fmt}</small></td>
          <td className="num">{pr ? eur(pr.final) : '—'}</td>
          <td><span className="qty"><button onClick={() => setQty(p!.id, q - 1)} aria-label="−">−</button><input type="number" min={0} max={9999} value={q} aria-label={t('det.qty')} onChange={e => setQty(p!.id, +e.target.value || 0)} /><button onClick={() => setQty(p!.id, q + 1)} aria-label="+">+</button></span></td>
          <td className="num">{pr ? eur(pr.final * q) : '—'}</td><td><button className="lnk" onClick={() => setQty(p!.id, 0)}>{t('order.remove')}</button></td></tr> })}</tbody></table></div>
      <p style={{ textAlign: 'right', margin: '12px 0' }}>{t('order.total')}: <b style={{ font: '600 26px var(--serif)', color: 'var(--brand)' }}>{eur(total)}</b></p>
      <label className="f" htmlFor="note">{t('order.note')}</label><textarea id="note" rows={3} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} style={{ width: '100%' }} />
      {err && <div className="msg err" role="alert">{t('order.sendErr')}</div>}
      <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}><button className="btn gold" disabled={!isCustomer || busy} onClick={send}>{t('order.send')}</button><button className="btn sec" onClick={clearCart}>{t('order.clear')}</button></p></>}
  </div>
}
