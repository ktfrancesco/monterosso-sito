-- Notifiche email all'amministratore: nuovo ordine e nuova richiesta di registrazione.
-- I trigger chiamano (in modo asincrono, senza mai bloccare l'ordine) la funzione Edge `notify`.
-- URL e segreto stanno in private.config (schema non esposto dall'API); qui NON c'è il segreto:
--   insert into private.config(key,value) values ('notify_url','https://<progetto>.supabase.co/functions/v1/notify'),('notify_secret','<casuale>');
create extension if not exists pg_net with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.config (key text primary key, value text not null);
alter table private.config enable row level security;

create or replace function private.send_notify(p_kind text, p_data jsonb) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare u text; s text;
begin
  select value into u from private.config where key = 'notify_url';
  select value into s from private.config where key = 'notify_secret';
  if u is null or s is null then return; end if;
  perform net.http_post(url := u, body := jsonb_build_object('kind', p_kind, 'data', p_data),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', s));
exception when others then null;   -- una notifica mancata non deve mai far fallire un ordine o una registrazione
end $$;

-- verificata dalla funzione Edge (solo con la chiave service_role)
create or replace function public.check_notify_secret(p_secret text) returns boolean
language sql security definer set search_path = public as $$
  select exists (select 1 from private.config where key = 'notify_secret' and value = p_secret)
$$;
revoke execute on function public.check_notify_secret(text) from public, anon, authenticated;
grant execute on function public.check_notify_secret(text) to service_role;

create or replace function private.on_order() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform private.send_notify('order', (
    select jsonb_build_object('number', o.number, 'company', o.company, 'vat', o.vat, 'email', o.email, 'phone', o.phone, 'note', o.note, 'total', o.total,
      'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'brand', i.brand, 'code', i.code, 'fmt', i.fmt, 'qty', i.qty, 'price', i.price) order by i.id)
                         from public.order_items i where i.order_id = o.id), '[]'::jsonb))
    from public.orders o where o.id = new.id));
  return null;
end $$;
-- "deferred": scatta a fine transazione, quando create_order ha già inserito le righe
drop trigger if exists orders_notify on public.orders;
create constraint trigger orders_notify after insert on public.orders
  deferrable initially deferred for each row execute function private.on_order();

create or replace function private.on_profile() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.role = 'customer' then
    perform private.send_notify('registration', jsonb_build_object('company', new.company, 'vat', new.vat, 'email', new.email, 'phone', new.phone));
  end if;
  return null;
end $$;
drop trigger if exists profiles_notify on public.profiles;
create trigger profiles_notify after insert on public.profiles for each row execute function private.on_profile();
