import {PGlite} from '@electric-sql/pglite';import fs from 'fs';
const D=new URL('../supabase/',import.meta.url).pathname;
const db=new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
await db.exec(fs.readFileSync(D+'migrations/20261209000000_schema.sql','utf8'));
await db.exec(fs.readFileSync(D+'seed.sql','utf8'));
let ok=0,bad=0;const t=(n,c,x='')=>{if(c){ok++;console.log('  ok  ',n)}else{bad++;console.log('  FAIL',n,x)}};
const as=async(role,uid)=>{await db.exec('reset role');await db.exec(`select set_config('request.jwt.claim.sub','${uid||''}',false)`);if(role)await db.exec('set role '+role)};
const q=async s=>(await db.query(s)).rows;
const sig=async(email,meta)=>{await db.exec('reset role');const r=await q(`insert into auth.users(email,raw_user_meta_data) values('${email}','${JSON.stringify(meta)}') returning id`);return r[0].id};
// utenti
const admin=await sig('admin@x.it',{company:'Monterosso'});await db.exec(`update public.profiles set role='admin',status='approved' where id='${admin}'`);
const appr=await sig('bar@x.it',{company:'Bar Centrale',vat:'IT01'});await db.exec(`update public.profiles set status='approved',discount_pct=10 where id='${appr}'`);
const pend=await sig('rossi@x.it',{company:'Rossi',vat:'IT02'});
const evil=await sig('evil@x.it',{company:'Evil',role:'admin',status:'approved'});
console.log('conteggi seed',await q('select (select count(*) from products) p,(select count(*) from product_prices) pr,(select count(*) from brands) b,(select count(*) from categories) c, (select count(*) from product_prices where promo_price is not null) promo'));
t('trigger: nuovo utente è cliente in attesa',(await q(`select role,status from profiles where id='${pend}'`))[0].status==='pending');
t('trigger: metadata non può assegnare ruolo admin',(await q(`select role,status from profiles where id='${evil}'`))[0].role==='customer'&&(await q(`select status from profiles where id='${evil}'`))[0].status==='pending');
// anon
await as('anon');
t('anon vede 368 articoli',(await q('select count(*) n from products'))[0].n==368);
let e1;try{await q('select count(*) from product_prices');}catch(e){e1=e}
t('anon: prezzi vuoti (RLS)',(await q('select count(*) n from product_prices'))[0].n==0);
t('anon: product_prices_me vuota',(await q('select count(*) n from product_prices_me'))[0].n==0);
t('anon: nessun profilo leggibile',await q('select * from profiles').then(r=>r.length===0).catch(()=>true));
t('anon: impostazioni pubbliche leggibili',(await q('select count(*) n from settings'))[0].n==4);
let blocked=false;try{await q(`update products set name='x' where id=1`);const r=await db.query(`select name from products where id=1`);blocked=r.rows[0].name!=='x'}catch(e){blocked=true}
t('anon: non può modificare articoli',blocked);
// pending
await as('authenticated',pend);
t('cliente in attesa: nessun prezzo',(await q('select count(*) n from product_prices'))[0].n==0);
let rej=false;try{await q(`select create_order('[{"product_id":1,"qty":2}]'::jsonb,'')`)}catch(e){rej=/approvati/.test(e.message)}
t('cliente in attesa: non può ordinare',rej);
let esc=false;try{await q(`update profiles set status='approved' where id='${pend}'`);esc=(await q(`select status from profiles where id='${pend}'`))[0].status==='pending'}catch(e){esc=true}
t('cliente non può auto-approvarsi',esc);
// approvato
await as('authenticated',appr);
t('approvato: vede tutti i prezzi',(await q('select count(*) n from product_prices'))[0].n==368);
const pr=(await q(`select pp.price, v.list_price, v.final_price, v.on_promo from product_prices pp join product_prices_me v using(product_id) where product_id=1`))[0];
t('sconto 10% su prezzo di listino',Math.abs(pr.final_price-Math.round(pr.price*0.9*100)/100)<0.011,JSON.stringify(pr));
const promo=(await q(`select pp.price,pp.promo_price,v.final_price,v.on_promo from product_prices pp join product_prices_me v using(product_id) where promo_price is not null limit 1`))[0];
t('promo + sconto applicati',promo.on_promo&&Math.abs(promo.final_price-Math.round(promo.promo_price*0.9*100)/100)<0.011,JSON.stringify(promo));
const oid=(await q(`select create_order('[{"product_id":1,"qty":2},{"product_id":1,"qty":1},{"product_id":2,"qty":4}]'::jsonb,'consegna al mattino') id`))[0].id;
const it=await q(`select product_id,qty,price from order_items where order_id=${oid} order by product_id`);
t('ordine: righe unite e prezzi dal server',it.length===2&&it[0].qty==3,JSON.stringify(it));
t('ordine: totale coerente',Math.abs((await q(`select total from orders where id=${oid}`))[0].total-it.reduce((a,x)=>a+x.qty*x.price,0))<0.011);
let bq=false;try{await q(`select create_order('[{"product_id":1,"qty":-3}]'::jsonb,'')`)}catch(e){bq=true}
t('ordine: quantità negativa rifiutata',bq);
let bp=false;try{await q(`select create_order('[{"product_id":999999,"qty":1}]'::jsonb,'')`)}catch(e){bp=true}
t('ordine: articolo inesistente rifiutato',bp);
t('approvato: vede solo i propri ordini',(await q('select count(*) n from orders'))[0].n==1);
await as('authenticated',pend);t('altro cliente non vede ordini altrui',(await q('select count(*) n from orders'))[0].n==0&&(await q('select count(*) n from order_items'))[0].n==0);
// admin nasconde un marchio
await as('authenticated',admin);
await q(`update brands set visible=false where name='Haribo'`);await q(`update products set active=false where id=2`);
t('admin: vede ancora tutto',(await q('select count(*) n from products'))[0].n==368);
await as('anon');
const n=(await q('select count(*) n from products'))[0].n;const haribo=(await q(`select count(*) n from (select 1 from public.products p join brands b on b.id=p.brand_id)x`))[0].n;
t('marchio nascosto e articolo disattivato spariscono dal pubblico',n<366&&n>300,String(n));
await as('authenticated',appr);
let hid=false;try{await q(`select create_order('[{"product_id":2,"qty":1}]'::jsonb,'')`)}catch(e){hid=true}
t('articolo disattivato non ordinabile',hid);
// prezzi pubblici
await as('authenticated',admin);await q(`update settings set value='true'::jsonb where key='public_prices'`);
await as('anon');t('prezzi pubblici attivi: anon vede i prezzi',(await q('select count(*) n from product_prices'))[0].n>300);
console.log(`\n${ok} ok, ${bad} falliti`);process.exit(bad?1:0);
