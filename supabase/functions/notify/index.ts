// Invia all'amministratore un'email per ogni nuovo ordine / nuova richiesta di registrazione.
// Segreti (Supabase → Edge Functions → Secrets): RESEND_API_KEY, ADMIN_EMAIL; facoltativi: MAIL_FROM, SITE_URL.
// Senza dominio verificato su Resend, l'unico destinatario consentito è l'email dell'account Resend.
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
  const site = Deno.env.get('SITE_URL') ?? ''
  const body = await req.json().catch(() => null) as { kind?: string; data?: any } | null
  if (!body?.data) return new Response('bad request', { status: 400 })
  const d = body.data
  const row = (k: string, v: unknown) => `<tr><td style="padding:2px 12px 2px 0;color:#666">${k}</td><td>${esc(v)}</td></tr>`
  let subject = '', html = ''
  if (body.kind === 'order') {
    subject = `Nuovo ordine n° ${d.number} — ${d.company}`
    const lines = (d.items ?? []).map((i: any) => `<tr><td>${esc(i.name)}<br><small style="color:#666">${esc(i.brand)} · ${esc(i.code)} · ${esc(i.fmt)}</small></td><td align="right">${esc(i.qty)}</td><td align="right">${eur(i.price)}</td><td align="right">${eur(i.price * i.qty)}</td></tr>`).join('')
    html = `<h2>Nuovo ordine n° ${esc(d.number)}</h2><table>${row('Cliente', d.company)}${row('P.IVA', d.vat)}${row('Email', d.email)}${row('Telefono', d.phone)}${d.note ? row('Note', d.note) : ''}</table>
      <table cellpadding="6" style="border-collapse:collapse;margin-top:12px;width:100%;max-width:640px"><tr style="background:#eee"><th align="left">Articolo</th><th>Qtà</th><th>Prezzo</th><th>Importo</th></tr>${lines}</table>
      <p><b>Totale: ${eur(d.total)}</b> (IVA esclusa)</p>${site ? `<p><a href="${esc(site)}#/admin/ordini">Apri gli ordini</a></p>` : ''}`
  } else if (body.kind === 'registration') {
    subject = `Nuova richiesta di registrazione — ${d.company}`
    html = `<h2>Nuova richiesta di registrazione</h2><table>${row('Ragione sociale', d.company)}${row('P.IVA', d.vat)}${row('Email', d.email)}${row('Telefono', d.phone)}</table>
      ${site ? `<p><a href="${esc(site)}#/admin/clienti">Approva o rifiuta</a></p>` : ''}`
  } else return new Response('unknown kind', { status: 400 })

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: Deno.env.get('MAIL_FROM') ?? 'Monterosso <onboarding@resend.dev>', to: [to], subject, html }),
  })
  if (!r.ok) { console.error('resend', r.status, await r.text()); return new Response('mail error', { status: 502 }) }
  return Response.json({ sent: true })
})
