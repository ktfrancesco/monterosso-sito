-- Monterosso Distribuzioni: schema base (Supabase / Postgres)
-- Principi: i prezzi stanno in una tabella separata protetta da RLS, quindi
-- il database non li invia a chi non è cliente approvato (a differenza della demo).

create type public.user_role      as enum ('admin', 'customer');
create type public.customer_status as enum ('pending', 'approved', 'rejected');
create type public.order_status   as enum ('new', 'done');

-- ---------- anagrafiche ----------
create table public.brands (
  id         bigint generated always as identity primary key,
  name       text not null unique,
  visible    boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.categories (
  id         bigint generated always as identity primary key,
  name       text not null unique,
  name_en    text,
  visible    boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- utenti ----------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  role         public.user_role not null default 'customer',
  status       public.customer_status not null default 'pending',
  company      text not null default '',
  vat          text not null default '',
  email        text not null default '',
  phone        text not null default '',
  discount_pct numeric(4,1) not null default 0 check (discount_pct between 0 and 90),
  created_at   timestamptz not null default now()
);

create table public.settings (
  key    text primary key,
  value  jsonb not null,
  public boolean not null default false   -- true = leggibile anche dai visitatori
);

-- ---------- funzioni di appoggio (security definer: evitano ricorsioni nelle policy) ----------
create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'customer' and status = 'approved')
$$;

create function public.prices_public() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (value)::boolean from public.settings where key = 'public_prices'), false)
$$;

-- ---------- articoli e prezzi ----------
create table public.products (
  id             bigint generated always as identity primary key,
  code           text not null default '',
  ean            text not null default '',
  name           text not null,
  name_en        text,
  description    text not null default '',
  description_en text,
  fmt            text not null default '',
  unit           text not null default 'a confezione',
  brand_id       bigint not null references public.brands (id) on update cascade,
  category_id    bigint not null references public.categories (id) on update cascade,
  is_new         boolean not null default false,
  is_partner     boolean not null default false,
  line           text,
  abv            text,
  shelf_life     text,
  pallet         text,
  source         text,
  image_path     text,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index products_brand_idx    on public.products (brand_id);
create index products_category_idx on public.products (category_id);
create index products_name_idx     on public.products (lower(name));

create table public.product_prices (
  product_id  bigint primary key references public.products (id) on delete cascade,
  price       numeric(10,2) not null check (price >= 0),
  promo_price numeric(10,2) check (promo_price > 0),
  promo_end   date,
  check (promo_price is null or promo_price < price)
);

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- Prezzo "finale" per l'utente che interroga (sconto cliente applicato, promo scaduta ignorata).
-- security_invoker: la vista rispetta le policy di chi la legge.
create view public.product_prices_me with (security_invoker = true) as
select pp.product_id,
       round(pp.price * (1 - d.pct / 100), 2) as list_price,
       round(case when v.promo_ok then pp.promo_price else pp.price end * (1 - d.pct / 100), 2) as final_price,
       v.promo_ok as on_promo,
       pp.promo_end
from public.product_prices pp
cross join lateral (
  select coalesce((select discount_pct from public.profiles
                   where id = auth.uid() and role = 'customer' and status = 'approved'), 0) as pct
) d
cross join lateral (
  select (pp.promo_price is not null and (pp.promo_end is null or pp.promo_end >= current_date)) as promo_ok
) v;

-- ---------- ordini ----------
create table public.orders (
  id          bigint generated always as identity primary key,
  number      bigint generated always as identity unique,
  customer_id uuid not null references public.profiles (id),
  company     text not null,
  vat         text not null default '',
  email       text not null default '',
  phone       text not null default '',
  note        text not null default '',
  status      public.order_status not null default 'new',
  total       numeric(12,2) not null default 0,
  created_at  timestamptz not null default now()
);

create table public.order_items (
  id         bigint generated always as identity primary key,
  order_id   bigint not null references public.orders (id) on delete cascade,
  product_id bigint references public.products (id) on delete set null,
  name       text not null,
  brand      text not null,
  code       text not null default '',
  fmt        text not null default '',
  unit       text not null default '',
  qty        integer not null check (qty > 0),
  price      numeric(10,2) not null
);
create index order_items_order_idx on public.order_items (order_id);

-- Gli ordini si creano solo da qui: i prezzi li calcola il server, mai il browser.
create function public.create_order(p_items jsonb, p_note text default '') returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_prof  public.profiles;
  v_order bigint;
  v_rows  integer;
  v_want  integer;
begin
  select * into v_prof from public.profiles
   where id = auth.uid() and role = 'customer' and status = 'approved';
  if not found then
    raise exception 'Solo i clienti approvati possono inviare ordini' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Ordine vuoto' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_items) x
              where coalesce(x ->> 'product_id', '') !~ '^[0-9]{1,18}$'
                 or coalesce(x ->> 'qty', '') !~ '^[0-9]{1,4}$'
                 or (x ->> 'qty')::int < 1) then
    raise exception 'Quantità o articolo non validi' using errcode = '22023';
  end if;

  insert into public.orders (customer_id, company, vat, email, phone, note)
  values (v_prof.id, v_prof.company, v_prof.vat, v_prof.email, v_prof.phone, left(coalesce(p_note, ''), 2000))
  returning id into v_order;

  -- righe: nome e prezzo vengono dal database (sconto cliente e promo incluse), non dal browser
  insert into public.order_items (order_id, product_id, name, brand, code, fmt, unit, qty, price)
  select v_order, p.id, p.name, b.name, p.code, p.fmt, p.unit, q.qty,
         round(case when pp.promo_price is not null and (pp.promo_end is null or pp.promo_end >= current_date)
                    then pp.promo_price else pp.price end * (1 - v_prof.discount_pct / 100), 2)
    from (select (x ->> 'product_id')::bigint as pid, sum((x ->> 'qty')::int)::int as qty
            from jsonb_array_elements(p_items) x group by 1) q
    join public.products p on p.id = q.pid and p.active
    join public.brands b on b.id = p.brand_id and b.visible
    join public.categories c on c.id = p.category_id and c.visible
    join public.product_prices pp on pp.product_id = p.id;
  get diagnostics v_rows = row_count;

  select count(distinct (x ->> 'product_id')::bigint) into v_want from jsonb_array_elements(p_items) x;
  if v_rows <> v_want then
    raise exception 'Uno o più articoli non sono disponibili' using errcode = '22023';
  end if;
  if exists (select 1 from public.order_items where order_id = v_order and qty > 9999) then
    raise exception 'Quantità non valida' using errcode = '22023';
  end if;

  update public.orders o
     set total = (select sum(qty * price) from public.order_items where order_id = o.id)
   where o.id = v_order;
  return v_order;
end $$;

-- ---------- registrazione: ogni nuovo utente nasce "cliente in attesa" ----------
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, company, vat, phone)
  values (new.id, coalesce(new.email, ''),
          left(coalesce(new.raw_user_meta_data ->> 'company', ''), 200),
          left(coalesce(new.raw_user_meta_data ->> 'vat', ''), 40),
          left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 40));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row Level Security ----------
alter table public.brands         enable row level security;
alter table public.categories     enable row level security;
alter table public.profiles       enable row level security;
alter table public.settings       enable row level security;
alter table public.products       enable row level security;
alter table public.product_prices enable row level security;
alter table public.orders         enable row level security;
alter table public.order_items    enable row level security;

create policy brands_read   on public.brands     for select using (visible or public.is_admin());
create policy brands_write  on public.brands     for all    using (public.is_admin()) with check (public.is_admin());
create policy cats_read     on public.categories for select using (visible or public.is_admin());
create policy cats_write    on public.categories for all    using (public.is_admin()) with check (public.is_admin());

create policy settings_read  on public.settings for select using (public or public.is_admin());
create policy settings_write on public.settings for all    using (public.is_admin()) with check (public.is_admin());

-- un cliente non può cambiare ruolo, stato o sconto: solo l'admin modifica i profili
create policy profiles_read  on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_write on public.profiles for update using (public.is_admin()) with check (public.is_admin());
create policy profiles_del   on public.profiles for delete using (public.is_admin());

-- gli articoli si vedono solo se attivi e se marchio e categoria sono visibili (le subquery rispettano la RLS)
create policy products_read on public.products for select using (
  public.is_admin() or (
    active
    and exists (select 1 from public.brands b     where b.id = brand_id)
    and exists (select 1 from public.categories c where c.id = category_id)
  )
);
create policy products_write on public.products for all using (public.is_admin()) with check (public.is_admin());

-- i prezzi: solo admin, clienti approvati, o tutti se l'impostazione "prezzi pubblici" è attiva
create policy prices_read on public.product_prices for select using (
  public.is_admin()
  or ((public.is_approved() or public.prices_public())
      and exists (select 1 from public.products p where p.id = product_id))
);
create policy prices_write on public.product_prices for all using (public.is_admin()) with check (public.is_admin());

create policy orders_read   on public.orders for select using (customer_id = auth.uid() or public.is_admin());
create policy orders_update on public.orders for update using (public.is_admin()) with check (public.is_admin());
create policy orders_delete on public.orders for delete using (public.is_admin());

create policy items_read on public.order_items for select using (
  public.is_admin()
  or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
);

-- ---------- permessi di base (la RLS fa il resto) ----------
grant usage on schema public to anon, authenticated;
grant select on public.brands, public.categories, public.settings, public.products,
                public.product_prices, public.product_prices_me to anon, authenticated;
grant select on public.profiles, public.orders, public.order_items to authenticated;
grant insert, update, delete on public.brands, public.categories, public.settings, public.products,
                public.product_prices, public.profiles to authenticated;
grant update, delete on public.orders to authenticated;
grant execute on function public.create_order(jsonb, text) to authenticated;
revoke execute on function public.create_order(jsonb, text) from anon;
