import { useCallback, useState } from 'react'
import { useApp } from '../../lib/app'
import { source } from '../../lib/data'
import type { CustomerStatus } from '../../lib/types'
import { fmtDate, Modal, num, useLoad } from './ui'

const A = source.admin
const ST: Record<CustomerStatus, string> = { pending: 'In attesa', approved: 'Approvato', rejected: 'Non approvato' }

export function Clients() {
  const { notify } = useApp(); const d = useLoad(useCallback(() => A.listClients(), [])); const [filter, setFilter] = useState<'' | CustomerStatus>('')
  const [disc, setDisc] = useState<Record<string, string>>({}); const [pwFor, setPwFor] = useState<{ id: string; company: string } | null>(null)
  if (d.error) return <div className="msg err">{d.error}</div>
  if (!d.data) return <p className="loading">Caricamento…</p>
  const set = async (id: string, status: CustomerStatus, current: number) => {
    const v = num(disc[id] ?? String(current)); if (v == null || isNaN(v) || v < 0 || v > 90) return notify('Lo sconto deve essere tra 0 e 90.')
    try { await A.updateClient(id, { status, discountPct: v }); notify('Cliente aggiornato'); await d.reload() } catch (e) { notify((e as Error).message) }
  }
  const list = d.data.filter(c => !filter || c.status === filter); const pend = d.data.filter(c => c.status === 'pending').length
  return <>
    <div className="tools"><div className="seg" role="group" aria-label="Stato">{([['', 'Tutti'], ['pending', `In attesa${pend ? ` (${pend})` : ''}`], ['approved', 'Approvati'], ['rejected', 'Non approvati']] as const).map(([k, l]) => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}</div></div>
    {list.length === 0 ? <div className="empty">Nessun cliente.</div> : <div className="panel tw"><table className="dt lt"><thead><tr><th>Cliente</th><th>Contatti</th><th>Stato</th><th>Sconto %</th><th /></tr></thead>
      <tbody>{list.map(c => <tr key={c.id}><td><b>{c.company}</b><br /><small className="count">P.IVA {c.vat}</small></td><td>{c.email}<br /><small className="count">{c.phone}</small></td><td>{ST[c.status]}</td>
        <td><input type="number" min={0} max={90} step={0.5} style={{ width: 80 }} value={disc[c.id] ?? String(c.discountPct)} onChange={e => setDisc({ ...disc, [c.id]: e.target.value })} aria-label={'Sconto ' + c.company} /></td>
        <td style={{ whiteSpace: 'nowrap' }}>{c.status !== 'approved' && <button className="btn gold sm" onClick={() => set(c.id, 'approved', c.discountPct)}>Approva</button>}{' '}
          {c.status === 'approved' && <button className="btn sec sm" onClick={() => set(c.id, 'approved', c.discountPct)}>Salva sconto</button>}{' '}
          {c.status !== 'rejected' && <button className="lnk" onClick={() => set(c.id, 'rejected', c.discountPct)}>Rifiuta</button>}{' '}<button className="lnk" onClick={() => setPwFor({ id: c.id, company: c.company })}>Password</button></td></tr>)}</tbody></table></div>}
    {pwFor && <SetPassword who={pwFor} onClose={() => setPwFor(null)} />}
  </>
}

/** Password temporanea: l'admin la comunica al cliente (a voce o per messaggio) e il cliente la cambia dalla pagina dell'account. */
function SetPassword({ who, onClose }: { who: { id: string; company: string }; onClose: () => void }) {
  const { notify } = useApp(); const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false)
  const gen = () => { const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = crypto.getRandomValues(new Uint32Array(10)); setPw(Array.from(r, x => a[x % a.length]).join('')) }
  const go = async () => {
    if (pw.length < 8) return notify('La password deve avere almeno 8 caratteri.')
    setBusy(true); try { await A.setClientPassword(who.id, pw); setDone(true) } catch (e) { notify((e as Error).message) } finally { setBusy(false) }
  }
  return <Modal title={'Password di ' + who.company} onClose={onClose}>
    {done ? <><div className="msg ok">Password impostata. Comunicala al cliente: potrà cambiarla dalla pagina del suo account.</div><p><b style={{ userSelect: 'all', fontFamily: 'monospace', fontSize: 18 }}>{pw}</b></p><p><button className="btn" onClick={onClose}>Chiudi</button></p></> :
      <><p className="count">Imposta una password temporanea (almeno 8 caratteri). Il cliente la usa per entrare e poi la cambia.</p>
        <label className="f" htmlFor="sp_pw">Nuova password</label><input id="sp_pw" value={pw} onChange={e => setPw(e.target.value)} autoComplete="off" />
        <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn sec" type="button" onClick={gen}>Genera</button><button className="btn" disabled={busy} onClick={go}>Imposta</button><button className="btn sec" onClick={onClose}>Annulla</button></p></>}
  </Modal>
}

export function Orders() {
  const { notify, eur } = useApp(); const d = useLoad(useCallback(() => A.listOrders(), [])); const [open, setOpen] = useState<number | null>(null); const [f, setF] = useState<'' | 'new' | 'done'>('')
  if (d.error) return <div className="msg err">{d.error}</div>
  if (!d.data) return <p className="loading">Caricamento…</p>
  const list = d.data.filter(o => !f || o.status === f)
  return <>
    <div className="tools"><button className="btn sec sm" onClick={() => csv(list)} disabled={!list.length}>Scarica CSV</button><div className="seg" role="group" aria-label="Stato ordini">{([['', 'Tutti'], ['new', 'Nuovi'], ['done', 'Evasi']] as const).map(([k, l]) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}</div></div>
    {list.length === 0 ? <div className="empty">Nessun ordine.</div> : list.map(o => <div className="panel" key={o.id} style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div><b style={{ font: '600 20px var(--serif)' }}>Ordine n° {o.number}</b> <span className="tg">{o.status === 'new' ? 'NUOVO' : 'EVASO'}</span><br /><span className="count">{o.company} · {fmtDate(o.createdAt)} · {o.items.length} righe</span></div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b>{eur(o.total)}</b><button className="btn sec sm" aria-expanded={open === o.id} onClick={() => setOpen(open === o.id ? null : o.id)}>{open === o.id ? 'Chiudi' : 'Dettaglio'}</button>
          <button className="btn sm" onClick={async () => { try { await A.setOrderStatus(o.id, o.status === 'new' ? 'done' : 'new'); notify('Ordine aggiornato'); await d.reload() } catch (e) { notify((e as Error).message) } }}>{o.status === 'new' ? 'Segna come evaso' : 'Riapri'}</button></div></div>
      {open === o.id && <div style={{ marginTop: 12 }}>
        <p className="count" style={{ margin: '0 0 8px' }}>P.IVA {o.vat} · {o.email} · {o.phone}{o.note ? <><br />Note: {o.note}</> : null}</p>
        <div className="tw"><table className="dt lt"><thead><tr><th>Articolo</th><th>Codice</th><th className="num">Qtà</th><th className="num">Prezzo</th><th className="num">Importo</th></tr></thead>
          <tbody>{o.items.map((i, k) => <tr key={k}><td><b>{i.name}</b><br /><small className="count">{i.brand} · {i.fmt}</small></td><td>{i.code}</td><td className="num">{i.qty}</td><td className="num">{eur(i.price)}</td><td className="num">{eur(i.price * i.qty)}</td></tr>)}</tbody></table></div></div>}
    </div>)}
  </>
}

/** Esporta gli ordini (una riga per articolo) in CSV con separatore ";" e BOM, apribile in Excel. */
function csv(orders: import('../../lib/types').AdminOrder[]) {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = ['Ordine', 'Data', 'Stato', 'Cliente', 'P.IVA', 'Email', 'Telefono', 'Note', 'Codice', 'Articolo', 'Marchio', 'Formato', 'Quantità', 'Prezzo', 'Importo riga']
  const rows = orders.flatMap(o => o.items.map(i => [o.number, o.createdAt.slice(0, 10), o.status === 'done' ? 'evaso' : 'nuovo', o.company, o.vat, o.email, o.phone, o.note, i.code, i.name, i.brand, i.fmt, i.qty, i.price.toFixed(2).replace('.', ','), (i.price * i.qty).toFixed(2).replace('.', ',')]))
  const blob = new Blob(['\ufeff' + [head, ...rows].map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ordini.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
