import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/app'
import { source } from '../lib/data'
import type { Key } from '../lib/i18n'

const TABS: [string, Key][] = [['/', 'nav.home'], ['/chi-siamo', 'nav.about'], ['/catalogo', 'nav.catalog'], ['/promozioni', 'nav.promo'], ['/partner', 'nav.partner'], ['/contatti', 'nav.contacts'], ['/dove-siamo', 'nav.where']]

function LangSwitch({ cls }: { cls: string }) {
  const { lang, setLang, t } = useApp()
  return (
    <div className={'seg ' + cls} role="group" aria-label={t('nav.lang')}>
      {(['it', 'en'] as const).map(l => <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)} lang={l}>{l.toUpperCase()}</button>)}
    </div>
  )
}

export default function Layout() {
  const { t, co, company, profile, cartCount, toast, demo, isCustomer, isAdmin, lang } = useApp()
  const [open, setOpen] = useState(false)
  const loc = useLocation(); const nav = useNavigate()
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [loc.pathname])
  const base = company?.name ?? 'Monterosso Distribuzioni'
  useEffect(() => {
    const keys: Record<string, Key> = { '/chi-siamo': 'nav.about', '/catalogo': 'nav.catalog', '/promozioni': 'nav.promo', '/partner': 'nav.partner', '/contatti': 'nav.contacts', '/dove-siamo': 'nav.where', '/condizioni': 'nav.terms', '/privacy': 'legal.privacy', '/cookie': 'legal.cookies', '/accedi': 'nav.login', '/ordine': 'nav.order', '/i-miei-ordini': 'orders.title' }
    const k = keys[loc.pathname]; document.title = loc.pathname.startsWith('/admin') ? `Amministrazione · ${base}` : k ? `${t(k)} · ${base}` : base
    const d = document.querySelector('meta[name=description]'); if (d && company) d.setAttribute('content', co('tagline'))
  }, [loc.pathname, base, company, lang, t, co])
  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    const out = (e: MouseEvent) => { if (!(e.target as Element).closest('.top')) setOpen(false) }
    document.addEventListener('keydown', esc); document.addEventListener('click', out)
    return () => { document.removeEventListener('keydown', esc); document.removeEventListener('click', out) }
  }, [open])

  const name = company?.name ?? 'Monterosso Distribuzioni'
  return (
    <>
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}>{t('common.skip')}</a>
      <header className={'top' + (open ? ' open' : '')}>
        <div className="in">
          <Link to="/" className="logo" style={{ margin: 0 }} aria-label="Home"><i aria-hidden="true">{name[0]}</i><span>{name}</span></Link>
          <span className="grow" />
          <LangSwitch cls="lsw-m" />
          <button className="burger" aria-expanded={open} aria-controls="menu" aria-label={t('nav.menu')} onClick={() => setOpen(o => !o)}><i /><i /><i /></button>
          <div className="menu" id="menu">
            <nav className="tabs" aria-label="Sezioni">
              {TABS.map(([to, k]) => <NavLink key={to} to={to} end={to === '/'} className="tab" aria-current={undefined}>{t(k)}</NavLink>)}
            </nav>
            <div className="who">
              <LangSwitch cls="lsw-d" />
              {profile ? <>
                <span className="count">{profile.company || profile.email}</span>
                {isAdmin && <Link className="btn gold sm" to="/admin">Amministrazione</Link>}
                {isCustomer && <Link className="btn sec sm" to="/i-miei-ordini">{t('orders.title')}</Link>}
                {isCustomer && <Link className="btn gold sm" to="/ordine">{t('nav.order')}{cartCount ? <span className="badge">{cartCount}</span> : null}</Link>}
                <Link className="btn sec sm who-status" to="/accedi">{t("auth.status")}</Link>
                <button className="btn sec sm" onClick={async () => { await source.signOut(); nav('/') }}>{t('nav.logout')}</button>
              </> : <Link className="btn sm" to="/accedi">{t('nav.login')}</Link>}
            </div>
          </div>
        </div>
      </header>
      {demo && <div className="wrap"><div className="demo">{t('foot.demo')}</div></div>}
      <main id="main" className="wrap" tabIndex={-1} style={{ outline: 'none' }}><Outlet /></main>
      <div className="wrap"><footer className="sf">
        <div><b>{company?.legalName || name}</b>{co('tagline')}
          <div className="ftl"><Link to="/condizioni">{t('nav.terms')}</Link><Link to="/contatti">{t('nav.contacts')}</Link><Link to="/dove-siamo">{t('nav.where')}</Link><Link to="/partner">{company?.partnerName}</Link><Link to="/privacy">{t('legal.privacy')}</Link><Link to="/cookie">{t('legal.cookies')}</Link></div></div>
        <div>{co('address')}<br />{co('phone')} · {co('email')}</div>
        <div>{co('hours')}</div>
      </footer></div>
      <div className="toast" role="status" aria-live="polite" hidden={!toast}>{toast}</div>
    </>
  )
}
