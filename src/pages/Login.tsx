import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../lib/app'
import { source } from '../lib/data'
import type { Key } from '../lib/i18n'

export default function Login() {
  const { t, profile, demo } = useApp(); const nav = useNavigate(); const [sp] = useSearchParams()
  const [tab, setTab] = useState<'login' | 'reg'>(sp.get('tab') === 'reg' ? 'reg' : 'login')
  const [msg, setMsg] = useState<{ k: 'err' | 'ok'; t: string } | null>(null); const [busy, setBusy] = useState(false)
  const [consent, setConsent] = useState(false)
  const [f, setF] = useState({ email: '', password: '', company: '', vat: '', phone: '' })
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  if (profile) {
    const st = profile.status
    return <div className="login"><div className="lcard"><h2 style={{ fontSize: 30 }}>{t('auth.hello', { name: profile.company || profile.email })}</h2>
      <p className="sub">{t('auth.status')}: <b>{t(('auth.st.' + st) as Key)}</b></p>
      {profile.role === 'admin' && <p><Link className="btn gold" to="/admin">Amministrazione</Link></p>}
      {st === 'pending' && <div className="msg"><b>{t('auth.pendingTitle')}</b><br />{t('auth.pendingText')}</div>}
      {st === 'rejected' && <div className="msg err">{t('auth.rejected')}</div>}
      <p style={{ marginTop: 16 }}><Link className="btn" to="/catalogo">{t('hero.browse')}</Link></p>{!demo && <ChangePassword />}</div></div>
  }
  const fail = (e: unknown) => { const m = (e as Error)?.message || ''; setMsg({ k: 'err', t: /invalid|credentials/i.test(m) ? t('auth.invalid') : /exist|registered/i.test(m) ? t('auth.exists') : t('auth.error') }) }
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setMsg(null)
    if (tab === 'reg') {
      if (!consent) return setMsg({ k: 'err', t: t('auth.consentMissing') })
      if (!/^\d{11}$/.test(f.vat.replace(/\s|^IT/gi, ''))) return setMsg({ k: 'err', t: t('auth.vatBad') })
      if (f.password.length < (demo ? 4 : 8)) return setMsg({ k: 'err', t: t('auth.pwShort') })
    }
    setBusy(true)
    try {
      if (tab === 'login') { await source.signIn(f.email, f.password); nav((await source.getProfile())?.role === 'admin' ? '/admin' : '/catalogo') }
      else { const r = await source.signUp({ ...f, vat: f.vat.replace(/\s|^IT/gi, '') }); setMsg({ k: 'ok', t: r.needsConfirm ? t('auth.confirm') : t('auth.regOk') }) }
    } catch (x) { fail(x) } finally { setBusy(false) }
  }
  const fld = (k: keyof typeof f, label: Key, type = 'text', ac?: string, full = true) =>
    <div className={full ? 'full' : ''}><label className="f" htmlFor={'f_' + k}>{t(label)}</label><input id={'f_' + k} type={type} autoComplete={ac} required={k !== 'phone'} value={f[k]} onChange={up(k)} /></div>
  return <div className="login"><div className="lcard">
    <h2 style={{ fontSize: 30 }}>{t(tab === 'login' ? 'auth.login' : 'auth.register')}</h2><p className="sub">{t('auth.intro')}</p>
    <div className="tabs2"><div className="seg" role="group">{(['login', 'reg'] as const).map(k => <button key={k} type="button" aria-pressed={tab === k} onClick={() => { setTab(k); setMsg(null) }}>{t(k === 'login' ? 'auth.login' : 'auth.register')}</button>)}</div></div>
    {msg && <div className={'msg ' + msg.k} role="alert">{msg.t}</div>}
    <form onSubmit={submit} noValidate={false}>
      <div className="fg">
        {tab === 'reg' && fld('company', 'auth.company', 'text', 'organization')}
        {tab === 'reg' && <>{fld('vat', 'auth.vat', 'text', 'off', false)}{fld('phone', 'auth.phone', 'tel', 'tel', false)}</>}
        {fld('email', 'auth.email', 'email', 'email')}{fld('password', 'auth.password', 'password', tab === 'login' ? 'current-password' : 'new-password')}
      </div>
      {tab === 'reg' && <p style={{ margin: '12px 0 0' }}><label className="chk" style={{ alignItems: 'flex-start' }}><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
        <span>{t('auth.consent')}<Link to="/privacy" target="_blank">{t('auth.consentLink')}</Link> *</span></label></p>}
      {demo && tab === 'login' && <p className="count" style={{ marginTop: 10 }}>{t('auth.demoHint')} </p>}
      <p style={{ margin: '16px 0 0', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn" disabled={busy}>{t(tab === 'login' ? 'auth.submitLogin' : 'auth.submitReg')}</button>
        {demo && tab === 'login' && <button type="button" className="btn gold" onClick={async () => { await source.signIn('cliente@demo.it', 'demo'); nav('/catalogo') }}>{t('auth.demoBtn')}</button>}
        <Link className="btn sec" to="/">{t('common.back')}</Link></p>
    </form></div></div>
}

function ChangePassword() {
  const { t } = useApp(); const [pw, setPw] = useState(''); const [m, setM] = useState<{ k: 'ok' | 'err'; t: string } | null>(null)
  const go = async (e: FormEvent) => {
    e.preventDefault(); setM(null)
    if (pw.length < 8) return setM({ k: 'err', t: t('auth.pwShort') })
    try { await source.changePassword(pw); setPw(''); setM({ k: 'ok', t: t('auth.pwChanged') }) } catch { setM({ k: 'err', t: t('auth.error') }) }
  }
  return <form onSubmit={go} style={{ marginTop: 22, borderTop: '1px solid var(--line)', paddingTop: 6 }}>
    <label className="f" htmlFor="newpw">{t('auth.newPassword')}</label><input id="newpw" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} />
    {m && <div className={'msg ' + m.k} role="alert">{m.t}</div>}<p><button className="btn sec">{t('auth.changePw')}</button></p></form>
}
