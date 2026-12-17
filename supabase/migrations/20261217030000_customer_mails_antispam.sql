-- 1) Email ai clienti quando l'amministratore approva o rifiuta l'account.
create or replace function private.on_profile_status() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.role = 'customer' and old.status is distinct from new.status and new.status in ('approved', 'rejected') then
    perform private.send_notify('account_' || new.status, jsonb_build_object('company', new.company, 'email', new.email));
  end if;
  return null;
end $$;
drop trigger if exists profiles_status_notify on public.profiles;
create trigger profiles_status_notify after update of status on public.profiles for each row execute function private.on_profile_status();

-- 2) Anti-spam in registrazione, lato database (vale anche per chi chiama l'API senza passare dal sito):
--    dati obbligatori e P.IVA di 11 cifre; non più di 30 nuove registrazioni all'ora in tutto il sito.
--    Per creare un altro amministratore: registrarlo normalmente e poi  update profiles set role='admin', status='approved' where email='...';
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare c text := btrim(coalesce(new.raw_user_meta_data ->> 'company', '')); v text := regexp_replace(coalesce(new.raw_user_meta_data ->> 'vat', ''), '\s', '', 'g');
begin
  if length(c) < 2 or v !~ '^\d{11}$' then raise exception 'registrazione non valida'; end if;
  if (select count(*) from public.profiles where created_at > now() - interval '1 hour') >= 30 then raise exception 'troppe registrazioni, riprova più tardi'; end if;
  insert into public.profiles (id, email, company, vat, phone)
  values (new.id, coalesce(new.email, ''), left(c, 200), v, left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 40));
  return new;
end $$;
