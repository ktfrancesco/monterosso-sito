import { useCallback, useState } from 'react'
import { useApp } from '../../lib/app'
import { source } from '../../lib/data'
import { Confirm, Modal, useLoad } from './ui'

const A = source.admin
type Row = { name: string; nameEn?: string; visible: boolean; count: number }

function NameList({ kind }: { kind: 'brand' | 'category' }) {
  const { notify, reload } = useApp(); const cat = kind === 'category'
  const d = useLoad<Row[]>(useCallback(() => (cat ? A.listCategories() : A.listBrands()), [cat]))
  const [edit, setEdit] = useState<{ old: string | null; name: string; nameEn: string; visible: boolean } | null>(null); const [del, setDel] = useState<Row | null>(null); const [err, setErr] = useState('')
  const done = async (m: string) => { notify(m); await d.reload(); await reload() }
  const save = async () => {
    if (!edit) return; setErr('')
    try { if (cat) await A.saveCategory(edit.old, edit.name, edit.nameEn, edit.visible); else await A.saveBrand(edit.old, edit.name, edit.visible); setEdit(null); await done('Salvato') } catch (e) { setErr((e as Error).message) }
  }
  if (d.error) return <div className="msg err">{d.error}</div>
  if (!d.data) return <p className="loading">Caricamento…</p>
  return <>
    <div className="tools"><button className="btn gold" onClick={() => { setErr(''); setEdit({ old: null, name: '', nameEn: '', visible: true }) }}>{cat ? '+ Nuova categoria' : '+ Nuovo marchio'}</button>
      <span className="count">{d.data.length} {cat ? 'categorie' : 'marchi'}. Se nascondi {cat ? 'una categoria' : 'un marchio'}, i suoi articoli spariscono dal sito.</span></div>
    <div className="panel tw"><table className="dt lt"><thead><tr><th>Nome</th>{cat && <th>Nome in inglese</th>}<th className="num">Articoli</th><th>Sito</th><th /></tr></thead>
      <tbody>{d.data.map(r => <tr key={r.name} style={r.visible ? undefined : { opacity: .55 }}><td><b>{r.name}</b></td>{cat && <td>{r.nameEn || <span className="count">—</span>}</td>}<td className="num">{r.count}</td><td>{r.visible ? 'visibile' : 'nascosto'}</td>
        <td style={{ whiteSpace: 'nowrap' }}><button className="btn sec sm" onClick={() => { setErr(''); setEdit({ old: r.name, name: r.name, nameEn: r.nameEn || '', visible: r.visible }) }}>Modifica</button> <button className="lnk" onClick={() => setDel(r)}>Elimina</button></td></tr>)}</tbody></table></div>
    {edit && <Modal title={(edit.old ? 'Modifica ' : 'Nuovo ') + (cat ? 'categoria' : 'marchio')} onClose={() => setEdit(null)}>
      <label className="f" htmlFor="n_name">Nome</label><input id="n_name" value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} autoFocus />
      {cat && <><label className="f" htmlFor="n_en">Nome in inglese</label><input id="n_en" value={edit.nameEn} onChange={e => setEdit({ ...edit, nameEn: e.target.value })} /></>}
      <p><label className="chk"><input type="checkbox" checked={edit.visible} onChange={e => setEdit({ ...edit, visible: e.target.checked })} />Visibile sul sito</label></p>
      {err && <div className="msg err" role="alert">{err}</div>}
      <p style={{ display: 'flex', gap: 8 }}><button className="btn" onClick={save}>Salva</button><button className="btn sec" onClick={() => setEdit(null)}>Annulla</button></p></Modal>}
    {del && <Confirm text={del.count ? `«${del.name}» ha ancora ${del.count} articoli: spostali o eliminali prima, oppure nascondi ${cat ? 'la categoria' : 'il marchio'}.` : `Eliminare «${del.name}»?`} ok={del.count ? 'Ho capito' : 'Elimina'} onNo={() => setDel(null)}
      onYes={async () => { if (del.count) return setDel(null); try { if (cat) await A.deleteCategory(del.name); else await A.deleteBrand(del.name); setDel(null); await done('Eliminato') } catch (e) { setDel(null); notify((e as Error).message) } }} />}
  </>
}
export const Brands = () => <NameList kind="brand" />
export const Categories = () => <NameList kind="category" />
