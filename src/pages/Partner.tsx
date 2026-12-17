import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { Rich } from './Static'

export default function Partner() {
  const { t, co, company, catalog, lang } = useApp(); const nav = useNavigate(); if (!company) return null
  const pn = (catalog?.products ?? []).filter(p => p.isPartner); const lines = new Map<string, number>(); pn.forEach(p => lines.set(p.category, (lines.get(p.category) || 0) + 1))
  return <>
    <section className="hero partner-hero"><div><span className="tag">{t('partner.with')}</span><h2>{company.partnerName}</h2><p>{co('partnerText')}</p>
      <p style={{ marginTop: 18 }}><Link className="btn gold" to="/catalogo?partner=1">{t('partner.see', { name: company.partnerName })}</Link></p></div>
      <div className="plogo"><img src={import.meta.env.BASE_URL + 'partner-logo.webp'} alt={company.partnerName} /></div></section>
    <div className="secrow"><h2 style={{ fontSize: 28 }}>{t('partner.lines')}</h2><span className="count">{pn.length} {t('hero.products')}</span></div>
    <div className="grid3">{[...lines.entries()].map(([cat, n]) => { const it = pn.filter(p => p.category === cat).slice(0, 4)
      return <div className="bcard pline" key={cat}><div className="th">{it.map(p => <img key={p.id} src={p.image} alt="" loading="lazy" />)}</div><b>{lang === 'en' ? it[0].categoryEn : cat}</b><span className="count">{n} {t('hero.products')}</span>
        <button className="btn sec sm" onClick={() => nav('/catalogo?partner=1&cat=' + encodeURIComponent(cat))}>{t('partner.view')}</button></div> })}</div>
    <div className="panel" style={{ marginTop: 22 }}><Rich text={co('partnerStory')} /></div>
    <div className="info" style={{ marginTop: 22 }}>
      <div className="panel"><b>{t('partner.since')}</b><p>{t('partner.sinceText')}</p></div>
      <div className="panel"><b>{t('partner.one')}</b><p>{t('partner.oneText', { name: company.name })}</p></div>
      <div className="panel"><b>{t('partner.maker')}</b><p>Le Coq s.r.l.</p><p>{company.partnerAddress}</p><p>{company.partnerPhone}</p><p>{company.partnerEmail}</p><p>{company.partnerSite}</p></div></div>
  </>
}
