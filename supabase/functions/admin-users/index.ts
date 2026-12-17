// Operazioni riservate all'amministratore che richiedono la chiave di servizio.
// Per ora: impostare una password temporanea a un cliente (utile finché le email di Supabase non sono configurate).
// verify_jwt = true (la piattaforma controlla il token); qui si controlla in più che chi chiama sia admin.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return out({ error: 'method not allowed' }, 405)
  const auth = req.headers.get('Authorization') ?? ''
  const url = Deno.env.get('SUPABASE_URL')!
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } })
  const { data: isAdmin } = await caller.rpc('is_admin')
  if (isAdmin !== true) return out({ error: 'Non autorizzato' }, 403)

  const body = await req.json().catch(() => null) as { action?: string; userId?: string; password?: string } | null
  if (body?.action !== 'set_password' || !body.userId || typeof body.password !== 'string') return out({ error: 'Richiesta non valida' }, 400)
  if (body.password.length < 8 || body.password.length > 72) return out({ error: 'La password deve avere da 8 a 72 caratteri' }, 400)

  const sb = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: prof } = await sb.from('profiles').select('role').eq('id', body.userId).maybeSingle()
  if (!prof) return out({ error: 'Cliente non trovato' }, 404)
  if (prof.role === 'admin') return out({ error: 'Per gli account amministratore usa "Cambia password" dalla pagina account' }, 400)
  const { error } = await sb.auth.admin.updateUserById(body.userId, { password: body.password })
  if (error) return out({ error: error.message }, 400)
  return out({ ok: true })
})
