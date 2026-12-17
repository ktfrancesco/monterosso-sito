import { Link } from 'react-router-dom'
import { useApp } from '../lib/app'
import { cookiesDefault, privacyDefault } from '../lib/legal'

export const Rich = ({ text }: { text: string }) => <>{text.split('\n').filter(x => x.trim()).map((l, i) => l.startsWith('## ')
  ? <h3 key={i} style={{ fontSize: 24, margin: '20px 0 4px' }}>{l.slice(3)}</h3> : <p key={i} style={{ margin: '0 0 8px', maxWidth: '72ch' }}>{l}</p>)}</>

export function About() {
  const { t, co, catalog } = useApp(); const prods = catalog?.products ?? []
  return <div className="page"><h2>{t('about.title')}</h2><p className="sub">{co('tagline')}</p>
    <div className="panel"><Rich text={co('story')} /></div>
    <div className="info"><div className="panel"><b>{new Set(prods.map(p => p.brand)).size}</b><p>{t('about.brands')}</p></div><div className="panel"><b>{prods.length}</b><p>{t('about.products')}</p></div></div>
    <p style={{ marginTop: 20 }}><Link className="btn" to="/catalogo">{t('hero.browse')}</Link> <Link className="btn sec" to="/contatti">{t('about.contact')}</Link></p></div>
}

export function Contacts() {
  const { t, co, profile } = useApp()
  return <div className="page"><h2>{t('contacts.title')}</h2><p className="sub">{t('contacts.sub')}</p>
    <div className="info"><div className="panel"><b>{t('contacts.phone')}</b><p className="big">{co('phone')}</p></div><div className="panel"><b>{t('contacts.email')}</b><p className="big">{co('email')}</p></div>
      <div className="panel"><b>{t('contacts.hours')}</b><p>{co('hours')}</p></div>
      <div className="panel"><b>{t('contacts.seat')}</b><p>{co('address')}</p><p style={{ marginTop: 8 }}><Link className="btn sec sm" to="/dove-siamo">{t('home.reach')}</Link></p></div></div>
    {!profile && <div className="panel" style={{ marginTop: 14 }}><b style={{ font: '600 20px var(--serif)' }}>{t('contacts.become')}</b><p>{t('contacts.becomeText')}</p><p><Link className="btn" to="/accedi?tab=reg">{t('auth.register')}</Link></p></div>}</div>
}

export function Where() {
  const { t, co } = useApp()
  const url = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(co('address'))
  return <div className="page"><h2>{t('where.title')}</h2><p className="sub">{co('address')}</p>
    <div className="panel"><b style={{ font: '600 22px var(--serif)' }}>{t('where.how')}</b><p>{co('directions')}</p><p style={{ marginTop: 12 }}><a className="btn" href={url} target="_blank" rel="noopener noreferrer">{t('where.maps')}</a></p></div>
    <div className="info"><div className="panel"><b>{t('contacts.hours')}</b><p>{co('hours')}</p></div><div className="panel"><b>{t('contacts.phone')}</b><p>{co('phone')}</p></div></div></div>
}

export function Terms() {
  const { t, co } = useApp(); const custom = co('terms').trim()
  if (custom) return <div className="page"><h2>{t('terms.title')}</h2><div className="panel" style={{ marginTop: 14 }}><Rich text={custom} /></div>
    <p><Link className="btn" to="/contatti">{t('about.contact')}</Link></p></div>
  return <div className="page"><h2>{t('terms.title')}</h2><p className="sub">{t('terms.sub')}</p>
    <div className="panel"><ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>{(['terms.1', 'terms.2', 'terms.3', 'terms.4', 'terms.5'] as const).map(k => <li key={k}>{t(k)}</li>)}</ul></div>
    <p><Link className="btn" to="/contatti">{t('about.contact')}</Link></p></div>
}

function Legal({ titleKey, field, make }: { titleKey: 'legal.privacy' | 'legal.cookies'; field: 'privacy' | 'cookies'; make: (lang: 'it' | 'en') => string }) {
  const { t, co, lang } = useApp(); const custom = co(field).trim()
  return <div className="page"><h2>{t(titleKey)}</h2>{!custom && <p className="sub">{t('legal.draft')}</p>}
    <div className="panel"><Rich text={custom || make(lang)} /></div><p><Link className="btn" to="/contatti">{t('about.contact')}</Link></p></div>
}
export function Privacy() { const { company } = useApp(); return <Legal titleKey="legal.privacy" field="privacy" make={l => privacyDefault(l, company!)} /> }
export function Cookies() { return <Legal titleKey="legal.cookies" field="cookies" make={cookiesDefault} /> }

export function NotFound() { const { t } = useApp(); return <div className="page"><h2>{t('notfound')}</h2><p><Link className="btn" to="/">{t('nav.home')}</Link></p></div> }
