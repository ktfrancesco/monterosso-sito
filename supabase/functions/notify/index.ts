// Email del sito. All'amministratore: nuovo ordine, nuova richiesta di registrazione.
// Ai clienti (solo se MAIL_FROM è un indirizzo di un dominio verificato su Resend): richiesta ricevuta, account approvato/non approvato, copia dell'ordine.
// Segreti (Supabase → Edge Functions → Secrets): RESEND_API_KEY, ADMIN_EMAIL; facoltativi: MAIL_FROM, SITE_URL.
// Senza dominio verificato su Resend, l'unico destinatario consentito è l'email dell'account Resend: le email ai clienti restano spente.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const eur = (n: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(n)

Deno.serve(async req => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 })
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: valid } = await sb.rpc('check_notify_secret', { p_secret: req.headers.get('x-notify-secret') ?? '' })
  if (valid !== true) return new Response('unauthorized', { status: 401 })

  const key = Deno.env.get('RESEND_API_KEY'); const to = Deno.env.get('ADMIN_EMAIL')
  if (!key || !to) return Response.json({ skipped: 'RESEND_API_KEY o ADMIN_EMAIL non impostati' })
  const site = Deno.env.get('SITE_URL') ?? ''; const fromEnv = Deno.env.get('MAIL_FROM') ?? ''
  const customerMails = !!fromEnv && !/resend\.dev/i.test(fromEnv)
  const from = fromEnv || 'Monterosso <onboarding@resend.dev>'
  const body = await req.json().catch(() => null) as { kind?: string; data?: any } | null
  if (!body?.data) return new Response('bad request', { status: 400 })
  const d = body.data
  const send = async (rcpt: string, subject: string, html: string) => {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: [rcpt], subject, html }) })
    if (!r.ok) console.error('resend', r.status, await r.text())
    return r.ok
  }
  const row = (k: string, v: unknown) => `<tr><td style="padding:2px 12px 2px 0;color:#666">${k}</td><td>${esc(v)}</td></tr>`
  const both = (it: string, en: string) => `<p>${it}</p><hr style="border:0;border-top:1px solid #ddd"><p style="color:#555">${en}</p>`
  const link = site ? `<p><a href="${esc(site)}">${esc(site)}</a></p>` : ''
  let adminMail: [string, string] | null = null; let customerMail: [string, string, string] | null = null  // [destinatario, oggetto, html]
  if (body.kind === 'order') {
    const lines = (d.items ?? []).map((i: any) => `<tr><td>${esc(i.name)}<br><small style="color:#666">${esc(i.brand)} · ${esc(i.code)} · ${esc(i.fmt)}</small></td><td align="right">${esc(i.qty)}</td><td align="right">${eur(i.price)}</td><td align="right">${eur(i.price * i.qty)}</td></tr>`).join('')
    const table = `<table cellpadding="6" style="border-collapse:collapse;margin-top:12px;width:100%;max-width:640px"><tr style="background:#eee"><th align="left">Articolo / Item</th><th>Qtà</th><th>Prezzo</th><th>Importo</th></tr>${lines}</table><p><b>Totale / Total: ${eur(d.total)}</b> (IVA esclusa / excl. VAT)</p>`
    adminMail = [`Nuovo ordine n° ${d.number} — ${d.company}`, `<h2>Nuovo ordine n° ${esc(d.number)}</h2><table>${row('Cliente', d.company)}${row('P.IVA', d.vat)}${row('Email', d.email)}${row('Telefono', d.phone)}${d.note ? row('Note', d.note) : ''}</table>${table}${site ? `<p><a href="${esc(site)}#/admin/ordini">Apri gli ordini</a></p>` : ''}`]
    if (d.email) customerMail = [d.email, `Abbiamo ricevuto il tuo ordine n° ${d.number} / We received your order no. ${d.number}`, `${both(`Grazie ${esc(d.company)}, abbiamo ricevuto il tuo ordine n° ${esc(d.number)}. Ti contatteremo per la conferma e la consegna.`, `Thank you, we have received your order no. ${esc(d.number)}. We will contact you to confirm and arrange delivery.`)}${table}`]
  } else if (body.kind === 'registration') {
    adminMail = [`Nuova richiesta di registrazione — ${d.company}`, `<h2>Nuova richiesta di registrazione</h2><table>${row('Ragione sociale', d.company)}${row('P.IVA', d.vat)}${row('Email', d.email)}${row('Telefono', d.phone)}</table>${site ? `<p><a href="${esc(site)}#/admin/clienti">Approva o rifiuta</a></p>` : ''}`]
    if (d.email) customerMail = [d.email, 'Richiesta di registrazione ricevuta / Registration request received', both(`Grazie ${esc(d.company)}, abbiamo ricevuto la tua richiesta. Dopo la verifica dei dati potrai vedere i prezzi e ordinare: ti avviseremo con un'email.`, 'Thank you, we have received your request. Once we have checked your details you will be able to see prices and order: we will let you know by email.')]
  } else if (body.kind === 'account_approved' || body.kind === 'account_rejected') {
    if (d.email) customerMail = body.kind === 'account_approved'
      ? [d.email, 'Il tuo account è stato approvato / Your account has been approved', both(`Buone notizie ${esc(d.company)}: il tuo account è stato approvato. Accedi per vedere il listino e fare il tuo ordine.${link}`, `Good news: your account has been approved. Sign in to see the price list and place your order.`)]
      : [d.email, 'Richiesta di registrazione / Registration request', both(`Gentile ${esc(d.company)}, non è stato possibile approvare la tua richiesta di registrazione. Per informazioni puoi contattarci rispondendo a questa email o telefonicamente.`, 'We were not able to approve your registration request. For more information please contact us.')]
  } else return new Response('unknown kind', { status: 400 })

  let ok = true
  if (adminMail) ok = await send(to, adminMail[0], adminMail[1])
  let customer = false
  if (customerMail && customerMails) customer = await send(...customerMail)
  if (!ok) return new Response('mail error', { status: 502 })
  return Response.json({ sent: adminMail ? true : false, customer })
})
