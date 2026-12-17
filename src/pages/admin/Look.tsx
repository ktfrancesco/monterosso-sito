import { useCallback, useEffect, useState } from 'react'
import { useApp } from '../../lib/app'
import { source } from '../../lib/data'
import { applyTheme, normPdf, normTheme, PRESETS } from '../../lib/theme'
import type { PdfSettings, Theme } from '../../lib/types'
import { useLoad } from './ui'

/** Tema del sito e aspetto dei PDF. Il tema si vede subito (anteprima) e diventa definitivo solo con "Salva". */
export default function Look() {
  const { notify, reload, catalog, company, lang } = useApp(); const d = useLoad(useCallback(() => source.admin.getLook(), []))
  const [theme, setTheme] = useState<Theme | null>(null); const [pdf, setPdf] = useState<PdfSettings | null>(null); const [busy, setBusy] = useState(false)
  useEffect(() => { if (d.data && !theme) { setTheme(normTheme(d.data.theme)); setPdf(normPdf(d.data.pdf)) } }, [d.data, theme])
  useEffect(() => { if (theme) applyTheme(theme) }, [theme])
  useEffect(() => () => { if (catalog) applyTheme(catalog.theme) }, [catalog])   // uscendo senza salvare si torna al tema attuale
  if (d.error) return <div className="msg err">{d.error}</div>
  if (!theme || !pdf) return <p className="loading">Caricamento…</p>
  const setT = (p: Partial<Theme>) => setTheme({ ...theme, ...p }); const setP = (p: Partial<PdfSettings>) => setPdf({ ...pdf, ...p })
  const save = async () => {
    setBusy(true)
    try { await source.admin.saveLook(theme, pdf); notify('Aspetto salvato'); await reload() } catch (e) { notify((e as Error).message) } finally { setBusy(false) }
  }
  const preview = async () => {
    if (!catalog || !company) return; setBusy(true)
    try {
      const { catalogPdf } = await import('../../lib/pdf')
      const items = catalog.products.slice(0, 14).map(p => ({ name: p.name, brand: p.brand, category: p.category, fmt: p.fmt, code: p.code, image: p.image, price: 9.9, oldPrice: null }))
      await catalogPdf(items, company, lang, true, 'anteprima.pdf', pdf, theme)
    } catch { notify('PDF non creato. Riprova.') } finally { setBusy(false) }
  }
  const chk = (k: 'border' | 'showFmt' | 'contacts' | 'toc', label: string) => <label className="chk"><input type="checkbox" checked={pdf[k]} onChange={e => setP({ [k]: e.target.checked })} />{label}</label>
  return <>
    <div className="panel" style={{ marginBottom: 14 }}><b style={{ font: '600 22px var(--serif)' }}>Colori del sito</b>
      <p className="count">Scegli una combinazione o i colori che preferisci: l'anteprima è subito qui sopra. Il tema scuro si adatta da solo.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0' }}>{PRESETS.map(p => <button key={p.id} type="button" className="btn sec" aria-pressed={theme.preset === p.id} style={theme.preset === p.id ? { borderColor: 'var(--brand)', boxShadow: '0 0 0 1px var(--brand)' } : undefined}
        onClick={() => setT({ preset: p.id, brand: p.brand, gold: p.gold })}><i style={{ display: 'inline-block', width: 14, height: 14, borderRadius: 50, background: p.brand, marginRight: 4, verticalAlign: -2 }} /><i style={{ display: 'inline-block', width: 14, height: 14, borderRadius: 50, background: p.gold, marginRight: 8, verticalAlign: -2 }} />{p.name}</button>)}</div>
      <div className="fg">
        <div><label className="f" htmlFor="th_b">Colore principale</label><input id="th_b" type="color" value={theme.brand} onChange={e => setT({ preset: 'custom', brand: e.target.value.toUpperCase() })} style={{ height: 42, padding: 3 }} /></div>
        <div><label className="f" htmlFor="th_g">Colore secondario</label><input id="th_g" type="color" value={theme.gold} onChange={e => setT({ preset: 'custom', gold: e.target.value.toUpperCase() })} style={{ height: 42, padding: 3 }} /></div>
        <div className="full"><label className="f" htmlFor="th_m">Chiaro / scuro</label><select id="th_m" value={theme.mode} onChange={e => setT({ mode: e.target.value as Theme['mode'] })}>
          <option value="auto">Automatico (segue il telefono o il computer del visitatore)</option><option value="light">Sempre chiaro</option><option value="dark">Sempre scuro</option></select></div>
      </div>
      <p style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><span className="btn">Pulsante</span><span className="btn gold">Evidenza</span><span className="pill">Etichetta</span></p></div>
    <div className="panel" style={{ marginBottom: 14 }}><b style={{ font: '600 22px var(--serif)' }}>PDF (catalogo e locandina)</b>
      <div className="fg">
        <div><label className="f" htmlFor="pd_c">Colori</label><select id="pd_c" value={pdf.colors} onChange={e => setP({ colors: e.target.value as PdfSettings['colors'] })}>
          <option value="sito">Quelli del sito</option><option value="classico">Verde e rame (classico)</option><option value="bn">Bianco e nero (poco inchiostro)</option></select></div>
        <div><label className="f" htmlFor="pd_f">Carattere dei titoli</label><select id="pd_f" value={pdf.font} onChange={e => setP({ font: e.target.value as PdfSettings['font'] })}>
          <option value="times">Con grazie (elegante)</option><option value="helvetica">Senza grazie (moderno)</option></select></div>
        <div><label className="f" htmlFor="pd_h">Copertina e testata</label><select id="pd_h" value={pdf.header} onChange={e => setP({ header: e.target.value as PdfSettings['header'] })}>
          <option value="pieno">Fascia colorata</option><option value="chiaro">Su fondo bianco</option></select></div>
        <div style={{ alignSelf: 'end' }}>{chk('border', 'Cornice attorno agli articoli')}{chk('showFmt', 'Mostra il formato')}{chk('contacts', 'Mostra i contatti')}{chk('toc', 'Indice dei marchi nel catalogo')}</div>
      </div>
      <p><button className="btn sec sm" onClick={preview} disabled={busy}>Anteprima PDF (14 articoli)</button></p></div>
    <p style={{ position: 'sticky', bottom: 12 }}><button className="btn gold" disabled={busy} onClick={save}>Salva l'aspetto</button></p>
  </>
}
