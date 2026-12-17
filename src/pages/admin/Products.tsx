import { useCallback, useMemo, useState } from 'react'
import { useApp } from '../../lib/app'
import { imgUrl, source } from '../../lib/data'
import type { AdminProduct } from '../../lib/types'
import { Pager } from '../../components/Pager'
import { Confirm, Modal, num, resizeImage, useLoad } from './ui'

const EMPTY: AdminProduct = { id: null, code: '', ean: '', name: '', description: '', fmt: '', unit: 'a confezione', brand: '', category: '', isNew: false, isPartner: false, abv: '', shelfLife: '', pallet: '', source: '', image: '', active: true, price: null, promoPrice: null, promoEnd: null }
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const A = source.admin

export default function Products() {
  const { notify, reload } = useApp()
  const prods = useLoad(useCallback(() => A.listProducts(), [])); const brands = useLoad(useCallback(() => A.listBrands(), [])); const cats = useLoad(useCallback(() => A.listCategories(), []))
  const [q, setQ] = useState(''); const [fb, setFb] = useState(''); const [fc, setFc] = useState(''); const [fs, setFs] = useState('')
  const [page, setPage] = useState(1); const [size, setSize] = useState(24)
  const [flyer, setFlyer] = useState(false); const [edit, setEdit] = useState<AdminProduct | null>(null); const [del, setDel] = useState<AdminProduct | null>(null)
  const [sel, setSel] = useState<Set<number>>(new Set()); const [bulk, setBulk] = useState(false)

  const list = useMemo(() => (prods.data ?? []).filter(p => {
    if (q && !norm(`${p.name} ${p.brand} ${p.code} ${p.ean}`).includes(norm(q))) return false
    if (fb && p.brand !== fb) return false; if (fc && p.category !== fc) return false
    if (fs === 'off' && p.active) return false; if (fs === 'nop' && p.price != null) return false; if (fs === 'promo' && p.promoPrice == null) return false
    return true
  }), [prods.data, q, fb, fc, fs])
  const refresh = async () => { await prods.reload(); await brands.reload(); await cats.reload(); await reload() }
  const toggle = async (p: AdminProduct) => { try { await A.saveProduct({ ...p, active: !p.active }); notify(p.active ? 'Articolo nascosto dal sito' : 'Articolo visibile sul sito'); await refresh() } catch (e) { notify((e as Error).message) } }
  const pageRows = list.slice((page - 1) * size, page * size)
  const allOnPage = pageRows.length > 0 && pageRows.every(p => sel.has(p.id!))
  const flip = (ids: number[], on: boolean) => setSel(s => { const n = new Set(s); ids.forEach(i => (on ? n.add(i) : n.delete(i))); return n })
  const f = (set: (v: string) => void) => (e: { target: { value: string } }) => { set(e.target.value); setPage(1) }

  if (prods.error) return <div className="msg err">{prods.error}</div>
  if (!prods.data) return <p className="loading">Caricamento…</p>
  return <>
    <div className="tools">
      <input type="search" placeholder="Cerca per nome, codice, EAN o marchio" value={q} onChange={f(setQ)} aria-label="Cerca" />
      <select value={fb} onChange={f(setFb)} aria-label="Marchio"><option value="">Tutti i marchi</option>{brands.data?.map(b => <option key={b.name}>{b.name}</option>)}</select>
      <select value={fc} onChange={f(setFc)} aria-label="Categoria"><option value="">Tutte le categorie</option>{cats.data?.map(c => <option key={c.name}>{c.name}</option>)}</select>
      <select value={fs} onChange={f(setFs)} aria-label="Stato"><option value="">Tutti</option><option value="off">Nascosti</option><option value="nop">Senza prezzo</option><option value="promo">In promozione</option></select>
      <button className="btn sec" disabled={!list.length} onClick={() => setFlyer(true)}>Locandina PDF</button>
      <button className="btn gold" onClick={() => setEdit({ ...EMPTY })}>+ Nuovo articolo</button>
    </div>
    <p className="count"><b>{list.length}</b> articoli{sel.size > 0 && <> · <b>{sel.size}</b> selezionati</>}</p>
    {sel.size > 0 && <div className="demo" role="region" aria-label="Azioni sulla selezione"><b>{sel.size} articoli selezionati</b>
      {sel.size < list.length && <button className="lnk" onClick={() => flip(list.map(p => p.id!), true)}>Seleziona tutti i {list.length} dell'elenco</button>}
      <button className="btn sm" style={{ background: '#B3261E', color: '#fff' }} onClick={() => setBulk(true)}>Elimina selezionati</button>
      <button className="lnk" onClick={() => setSel(new Set())}>Annulla selezione</button></div>}
    <div className="panel tw"><table className="dt lt"><thead><tr><th style={{ width: 34 }}><input type="checkbox" checked={allOnPage} onChange={e => flip(pageRows.map(p => p.id!), e.target.checked)} aria-label="Seleziona gli articoli di questa pagina" /></th><th className="c-img" /><th>Articolo</th><th>Categoria</th><th className="num">Prezzo</th><th className="num">Promo</th><th>Sito</th><th /></tr></thead>
      <tbody>{pageRows.map(p => <tr key={p.id} style={p.active ? undefined : { opacity: .55 }}>
        <td><input type="checkbox" checked={sel.has(p.id!)} onChange={e => flip([p.id!], e.target.checked)} aria-label={'Seleziona ' + p.name} /></td>
        <td className="c-img">{p.image && <img src={imgUrl(p.image)} alt="" loading="lazy" width={48} height={48} />}</td>
        <td><b>{p.name}</b><br /><small className="count">{p.brand} · {p.code} · {p.fmt}</small></td><td>{p.category}</td>
        <td className="num">{p.price != null ? p.price.toFixed(2).replace('.', ',') + ' €' : <span className="lock">manca</span>}</td>
        <td className="num">{p.promoPrice != null ? p.promoPrice.toFixed(2).replace('.', ',') + ' €' : '—'}</td>
        <td><label className="chk"><input type="checkbox" checked={p.active} onChange={() => toggle(p)} aria-label={'Visibile: ' + p.name} />{p.active ? 'visibile' : 'nascosto'}</label></td>
        <td style={{ whiteSpace: 'nowrap' }}><button className="btn sec sm" onClick={() => setEdit(p)}>Modifica</button> <button className="lnk" onClick={() => setDel(p)}>Elimina</button></td></tr>)}</tbody></table></div>
    <Pager page={page} size={size} total={list.length} onPage={setPage} onSize={n => { setSize(n); setPage(1) }} />
    {flyer && <Flyer list={list} onClose={() => setFlyer(false)} />}
    {edit && <Edit p={edit} brands={brands.data?.map(b => b.name) ?? []} cats={cats.data?.map(c => c.name) ?? []} onClose={() => setEdit(null)} onSaved={async () => { setEdit(null); notify('Articolo salvato'); await refresh() }} />}
    {bulk && <Confirm text={`Eliminare definitivamente ${sel.size} articoli? L'operazione non si può annullare (gli ordini già inviati restano intatti). In alternativa puoi nasconderli dal sito.`} ok={`Elimina ${sel.size} articoli`} onNo={() => setBulk(false)}
      onYes={async () => { try { await A.deleteProducts([...sel]); setBulk(false); setSel(new Set()); notify('Articoli eliminati'); await refresh() } catch (e) { setBulk(false); notify((e as Error).message) } }} />}
    {del && <Confirm text={`Eliminare definitivamente «${del.name}»? In alternativa puoi nasconderlo dal sito.`} ok="Elimina" onNo={() => setDel(null)} onYes={async () => { try { await A.deleteProduct(del.id!); setDel(null); notify('Articolo eliminato'); await refresh() } catch (e) { notify((e as Error).message) } }} />}
  </>
}

function Edit({ p, brands, cats, onClose, onSaved }: { p: AdminProduct; brands: string[]; cats: string[]; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ ...p, price: p.price?.toString() ?? '', promoPrice: p.promoPrice?.toString() ?? '', promoEnd: p.promoEnd ?? '' })
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [upBusy, setUpBusy] = useState(false)
  const s = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })
  const c = (k: 'isNew' | 'isPartner' | 'active') => (e: { target: { checked: boolean } }) => setV({ ...v, [k]: e.target.checked })
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('')
    const price = num(v.price), promo = num(v.promoPrice)
    if (!v.name.trim()) return setErr('Il nome è obbligatorio.')
    if (!v.brand || !v.category) return setErr('Scegli marchio e categoria.')
    if ((price != null && (isNaN(price) || price < 0)) || (promo != null && (isNaN(promo) || promo <= 0))) return setErr('Controlla i prezzi.')
    if (promo != null && price == null) return setErr('Per una promozione serve prima il prezzo di listino.')
    if (promo != null && price != null && promo >= price) return setErr('Il prezzo promo deve essere inferiore a quello di listino.')
    setBusy(true)
    try { await A.saveProduct({ ...v, name: v.name.trim(), price, promoPrice: promo, promoEnd: promo != null && v.promoEnd ? v.promoEnd : null }); onSaved() }
    catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }
  const T = (k: keyof typeof v, label: string, extra: object = {}) => <div><label className="f" htmlFor={'e_' + k}>{label}</label><input id={'e_' + k} value={String(v[k] ?? '')} onChange={s(k)} {...extra} /></div>
  return <Modal title={p.id == null ? 'Nuovo articolo' : 'Modifica articolo'} onClose={onClose}>
    <form onSubmit={save}><div className="fg">
      <div className="full">{T('name', 'Nome *', { required: true })}</div>
      <div><label className="f" htmlFor="e_brand">Marchio *</label><select id="e_brand" value={v.brand} onChange={s('brand')}><option value="">—</option>{brands.map(b => <option key={b}>{b}</option>)}</select></div>
      <div><label className="f" htmlFor="e_category">Categoria *</label><select id="e_category" value={v.category} onChange={s('category')}><option value="">—</option>{cats.map(b => <option key={b}>{b}</option>)}</select></div>
      {T('code', 'Codice')}{T('ean', 'EAN')}{T('fmt', 'Formato')}{T('unit', 'Unità di vendita')}
      {T('abv', 'Gradazione')}{T('shelfLife', 'Scadenza')}{T('pallet', 'Confezioni per pallet')}{T('source', 'Fonte / fornitore')}
      <div className="full"><label className="f" htmlFor="e_file">Foto</label>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          {v.image ? <img src={imgUrl(v.image)} alt="" width={72} height={72} style={{ objectFit: 'contain', background: 'var(--surface2)', borderRadius: 8 }} /> : <span className="count">Nessuna foto</span>}
          <input id="e_file" type="file" accept="image/jpeg,image/png,image/webp" style={{ width: 'auto', maxWidth: '100%' }} disabled={upBusy}
            onChange={async e => { const f = e.target.files?.[0]; if (!f) return; setUpBusy(true); setErr('')
              try { setV({ ...v, image: await A.uploadImage(await resizeImage(f), v.name || f.name) }) } catch (x) { setErr('Foto non caricata: ' + (x as Error).message) } finally { setUpBusy(false) } }} />
          {v.image && <button type="button" className="lnk" onClick={() => setV({ ...v, image: '' })}>Togli foto</button>}
          {upBusy && <span className="count">Caricamento…</span>}</div></div>
      <div className="full"><label className="f" htmlFor="e_description">Descrizione</label><textarea id="e_description" rows={3} value={v.description} onChange={s('description')} style={{ width: '100%' }} /></div>
      {T('price', 'Prezzo di listino (€, IVA esclusa)', { inputMode: 'decimal' })}<div />
      {T('promoPrice', 'Prezzo promo (€)', { inputMode: 'decimal' })}<div><label className="f" htmlFor="e_promoEnd">Promo valida fino al</label><input id="e_promoEnd" type="date" value={v.promoEnd} onChange={s('promoEnd')} /></div>
    </div>
      <p style={{ display: 'flex', gap: 18, flexWrap: 'wrap', margin: '12px 0 0' }}>
        <label className="chk"><input type="checkbox" checked={v.active} onChange={c('active')} />Visibile sul sito</label>
        <label className="chk"><input type="checkbox" checked={v.isNew} onChange={c('isNew')} />Novità</label>
        <label className="chk"><input type="checkbox" checked={v.isPartner} onChange={c('isPartner')} />Prodotto Le Coquers</label></p>
      {err && <div className="msg err" role="alert">{err}</div>}
      <p style={{ display: 'flex', gap: 8, marginTop: 14 }}><button className="btn" disabled={busy || upBusy}>Salva</button><button type="button" className="btn sec" onClick={onClose}>Annulla</button></p></form></Modal>
}

function Flyer({ list, onClose }: { list: AdminProduct[]; onClose: () => void }) {
  const { company, notify, catalog } = useApp(); const [title, setTitle] = useState('Offerte del momento'); const [sub, setSub] = useState(''); const [busy, setBusy] = useState(false)
  const items = list.filter(p => p.price != null)
  const go = async () => {
    setBusy(true)
    try {
      const { flyerPdf } = await import('../../lib/pdf'); const today = new Date().toISOString().slice(0, 10)
      await flyerPdf(items.map(p => { const on = p.promoPrice != null && (!p.promoEnd || p.promoEnd >= today); return { name: p.name, brand: p.brand, category: p.category, fmt: p.fmt, code: p.code, image: imgUrl(p.image), price: on ? p.promoPrice : p.price, oldPrice: on ? p.price : null } }), company!, 'it', title, sub, 'locandina.pdf', catalog!.pdf, catalog!.theme)
      onClose()
    } catch { notify('PDF non creato. Riprova.') } finally { setBusy(false) }
  }
  return <Modal title="Locandina PDF" onClose={onClose}>
    <p className="count">Usa gli articoli attualmente filtrati nell'elenco ({items.length} con prezzo, 6 per pagina → {Math.max(1, Math.ceil(items.length / 6))} pagine). Suggerimento: filtra su "In promozione".</p>
    <label className="f" htmlFor="fl_t">Titolo</label><input id="fl_t" value={title} onChange={e => setTitle(e.target.value)} />
    <label className="f" htmlFor="fl_s">Sottotitolo (es. validità)</label><input id="fl_s" value={sub} onChange={e => setSub(e.target.value)} placeholder="Valide fino al 31 dicembre" />
    <p style={{ display: 'flex', gap: 8, marginTop: 14 }}><button className="btn gold" disabled={busy || !items.length || !company} onClick={go}>{busy ? 'Creo il PDF…' : 'Scarica il PDF'}</button><button className="btn sec" onClick={onClose}>Annulla</button></p></Modal>
}
