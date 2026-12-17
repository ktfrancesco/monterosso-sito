import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { ProductCard, useDialog } from '../components/Product'

export default function Home() {
  const { t, co, company, catalog, prices, lang, profile, isCustomer } = useApp(); const nav = useNavigate(); const dlg = useDialog()
  const prods = catalog?.products ?? []; if (!company) return null
  const promo = prods.filter(p => prices[p.id]?.onPromo)
  const brands = new Map<string, number>(); prods.forEach(p => brands.set(p.brand, (brands.get(p.brand) || 0) + 1))
  const cats = new Map<string, number>(); prods.forEach(p => cats.set(p.category, (cats.get(p.category) || 0) + 1))
  const topCats = [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
  const partner = prods.filter(p => p.isPartner); const news = partner.filter(p => p.isNew).slice(0, 4)
  const q = (o: Record<string, string>) => '/catalogo?' + new URLSearchParams(o).toString()
  const strip = !profile ? <><span>{t('strip.guest')}</span><Link className="btn sm" to="/accedi?tab=reg">{t('strip.register')}</Link></>
    : isCustomer ? <span>{t('strip.welcome', { name: profile.company })}</span> : <span>{t('strip.pending')}</span>
  return <>
    <div className="strip"><div>{strip}</div><div><span>{co('footerNote')}</span><Link className="btn sec sm" to="/condizioni">{t('strip.terms')}</Link></div></div>
    <section className="hero"><span className="tag">{co('tagline')}</span><h2>{company.name}</h2><p>{co('story').split('\n')[0]}</p>
      <div className="stat"><div><b>{prods.length}</b><span>{t('hero.products')}</span></div><div><b>{brands.size}</b><span>{t('hero.brands')}</span></div>{promo.length > 0 && <div><b>{promo.length}</b><span>{t('hero.promo')}</span></div>}</div>
      <p style={{ marginTop: 20, display: 'flex', gap: 8, flexWrap: 'wrap' }}><Link className="btn gold" to="/catalogo">{t('hero.browse')}</Link><Link className="btn" style={{ background: 'transparent', border: '1px solid #E4C98B', color: '#F4E3B8' }} to="/chi-siamo">{t('hero.story')}</Link></p></section>
    <div className="secrow"><h2 style={{ fontSize: 28 }}>{t('home.cats')}</h2><Link className="btn sec sm" to="/catalogo">{t('home.allcats')}</Link></div>
    <div className="tiles">{topCats.map(([c, n]) => { const it = prods.filter(p => p.category === c && p.image).slice(0, 3); const label = lang === 'en' ? it[0]?.categoryEn || c : c
      return <button key={c} className="tile pline" onClick={() => nav(q({ cat: c }))}><span className="th">{it.map(p => <img key={p.id} src={p.image} alt="" loading="lazy" />)}</span><b>{label}</b><span className="count">{n} {t('hero.products')}</span></button> })}</div>
    {promo.length > 0 && <><div className="secrow"><h2 style={{ fontSize: 28 }}>{t('home.offers')}</h2><Link className="btn sec sm" to="/promozioni">{t('home.all')}</Link></div><div className="grid">{promo.slice(0, 4).map(p => <ProductCard key={p.id} p={p} onOpen={dlg.open} />)}</div></>}
    <div className="pbanner"><div className="plogo"><img src={import.meta.env.BASE_URL + 'partner-logo.webp'} alt={company.partnerName} /></div><div>
      <span className="tag" style={{ font: '700 11px var(--sans)', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' }}>{t('home.with')}</span>
      <h2 style={{ fontSize: 32, margin: '2px 0 6px' }}>{company.partnerName}</h2><p style={{ margin: 0 }}>{co('partnerText')}</p>
      <div className="imgs">{partner.filter(p => p.category !== 'Kombucha').slice(0, 8).map(p => <img key={p.id} src={p.image} alt="" loading="lazy" />)}</div>
      <p style={{ margin: '12px 0 0' }}><Link className="btn" to="/partner">{t('home.discover')}</Link></p></div></div>
    {news.length > 0 && <><div className="secrow"><h2 style={{ fontSize: 28 }}>{t('home.news', { name: company.partnerName })}</h2><Link className="btn sec sm" to={q({ partner: '1' })}>{t('home.range')}</Link></div><div className="grid">{news.map(p => <ProductCard key={p.id} p={p} onOpen={dlg.open} />)}</div></>}
    <div className="secrow"><h2 style={{ fontSize: 28 }}>{t('home.who')}</h2></div><div className="panel"><p style={{ margin: 0, maxWidth: '70ch' }}>{t('home.whoText')}</p></div>
    <div className="secrow"><h2 style={{ fontSize: 28 }}>{t('home.brands')}</h2><Link className="btn sec sm" to="/catalogo">{t('home.fullcat')}</Link></div>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{[...brands.entries()].sort((a, b) => a[0].localeCompare(b[0], 'it')).map(([b, n]) => <Link key={b} className="btn sec sm" to={'/catalogo?brand=' + encodeURIComponent(b)}>{b} <span className="count">{n}</span></Link>)}</div>
    <div className="info"><div className="panel"><b>{t('contacts.title')}</b><p>{co('phone')}</p><p>{co('email')}</p><p style={{ marginTop: 8 }}><Link className="btn sec sm" to="/contatti">{t('home.allcontacts')}</Link></p></div>
      <div className="panel"><b>{t('where.title')}</b><p>{co('address')}</p><p style={{ marginTop: 8 }}><Link className="btn sec sm" to="/dove-siamo">{t('home.reach')}</Link></p></div></div>
    {dlg.node}
  </>
}
