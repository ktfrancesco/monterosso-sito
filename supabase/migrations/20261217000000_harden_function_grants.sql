-- create_order: solo utenti autenticati (controlla da sé che siano clienti approvati)
revoke execute on function public.create_order(jsonb, text) from public, anon;
grant execute on function public.create_order(jsonb, text) to authenticated;
-- handle_new_user è una funzione di trigger: non va esposta come RPC
revoke execute on function public.handle_new_user() from public, anon, authenticated;
-- search_path fisso
alter function public.touch_updated_at() set search_path = public;
-- is_admin / is_approved / prices_public restano eseguibili: le usano le policy RLS
