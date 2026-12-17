import { useCallback, useState } from 'react'
import { useApp } from '../../lib/app'
import { source } from '../../lib/data'
import type { Company } from '../../lib/types'
import { useLoad } from './ui'

type K = keyof Company
const FIELDS: { title: string; items: [K, string, boolean, boolean][] }[] = [  // [campo, etichetta, testo lungo, ha versione inglese]
  { title: 'Azienda', items: [['name', 'Nome', false, false], ['legalName', 'Ragione sociale', false, false], ['tagline', 'Slogan', false, true], ['story', 'Chi siamo (una riga vuota separa i paragrafi; "## " apre un titolo)', true, true], ['footerNote', 'Nota sui prezzi (fascia in home)', false, true]] },
  { title: 'Condizioni di vendita', items: [['terms', 'Testo delle condizioni (una riga vuota separa i paragrafi; "## " apre un titolo). Se è vuoto, il sito mostra un testo di esempio.', true, true]] },
  { title: 'Contatti e sede', items: [['phone', 'Telefono', false, false], ['email', 'Email', false, false], ['address', 'Indirizzo', false, false], ['hours', 'Orari', false, true], ['directions', 'Come raggiungerci', true, true]] },
  { title: 'Privacy e cookie', items: [['privacy', 'Informativa privacy (se vuoto, il sito mostra un testo base da far verificare)', true, true], ['cookies', 'Informativa cookie (se vuoto, testo base)', true, true]] },
  { title: 'Partner (Le Coquers)', items: [['partnerName', 'Nome partner', false, false], ['partnerText', 'Presentazione breve', true, true], ['partnerStory', 'Storia della collaborazione', true, true], ['partnerSite', 'Sito del produttore', false, false], ['partnerEmail', 'Email del produttore', false, false], ['partnerPhone', 'Telefono del produttore', false, false], ['partnerAddress', 'Indirizzo del produttore', false, false]] },
]

export default function Texts() {
  const { notify, reload } = useApp(); const d = useLoad(useCallback(() => source.admin.getCompany(), []))
  const [v, setV] = useState<Company | null>(null); const [busy, setBusy] = useState(false)
  const cur = v ?? d.data
  if (d.error) return <div className="msg err">{d.error}</div>
  if (!cur) return <p className="loading">Caricamento…</p>
  const set = (k: string) => (e: { target: { value: string } }) => setV({ ...cur, [k]: e.target.value } as Company)
  const get = (k: string) => String((cur as unknown as Record<string, string | undefined>)[k] ?? '')
  const field = (k: string, label: string, long: boolean, en = false) => <div key={k}><label className="f" htmlFor={'t_' + k}>{label}{en ? ' — inglese' : ''}</label>
    {long ? <textarea id={'t_' + k} rows={k === 'story' || k === 'partnerStory' || k === 'terms' || k === 'privacy' ? 8 : 4} value={get(k)} onChange={set(k)} style={{ width: '100%' }} /> : <input id={'t_' + k} value={get(k)} onChange={set(k)} />}</div>
  const save = async () => {
    setBusy(true)
    try { await source.admin.saveCompany(cur); notify('Testi salvati'); await reload(); setV(null); await d.reload() } catch (e) { notify((e as Error).message) } finally { setBusy(false) }
  }
  return <>
    <p className="count">Se un testo inglese è vuoto, il sito in inglese mostra quello italiano.</p>
    {FIELDS.map(g => <div className="panel" key={g.title} style={{ marginBottom: 14 }}><b style={{ font: '600 22px var(--serif)' }}>{g.title}</b>
      <div className="fg">{g.items.flatMap(([k, l, long, en]) => [<div key={k} className={long ? 'full' : ''}>{field(k, l, long)}</div>, ...(en ? [<div key={k + '_en'} className={long ? 'full' : ''}>{field(k + '_en', l, long, true)}</div>] : [])])}</div></div>)}
    <p style={{ position: 'sticky', bottom: 12 }}><button className="btn gold" disabled={busy || !v} onClick={save}>Salva i testi</button></p>
  </>
}
