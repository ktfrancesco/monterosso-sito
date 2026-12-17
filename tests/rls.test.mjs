import {PGlite} from '@electric-sql/pglite';import fs from 'fs';
const D=new URL('../supabase/',import.meta.url).pathname;
const db=new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
await db.exec(fs.readFileSync(D+'migrations/20261209000000_schema.sql','utf8'));
await db.exec(fs.readFileSync(D+'seed.sql','utf8'));
await db.exec(`create schema private; create table private.log(kind text, data jsonb); create function private.send_notify(k text, d jsonb) returns void language sql as $$ insert into private.log values (k, d) $$;`);
await db.exec(fs.readFileSync(D+'migrations/20261217030000_customer_mails_antispam.sql','utf8'));
let ok=0,bad=0;const t=(n,c,x='')=>{if(c){ok++;console.log('  ok  ',n)}else{bad++;console.log('  FAIL',n,x)}};
const as=async(role,uid)=>{await db.exec('reset role');await db.exec(`select set_config('request.jwt.claim.sub','${uid||''}',false)`);if(role)await db.exec('set role '+role)};
const q=async s=>(await db.query(s)).rows;
const sig=async(email,meta)=>{await db.exec('reset role');const r=await q(`insert into auth.users(email,raw_user_meta_data) values('${email}','${JSON.stringify(meta)}') returning id`);return r[0].id};
// utenti
const admin=await sig('admin@x.it',{company:'Monterosso',vat:'00000000001'});await db.exec(`update public.profiles set role='admin',status='approved' where id='${admin}'`);
const appr=await sig('bar@x.it',{company:'Bar Centrale',vat:'01234567890'});await db.exec(`update public.profiles set status='approved',discount_pct=10 where id='${appr}'`);
const pend=await sig('rossi@x.it',{company:'Rossi',vat:'01234567891'});
const evil=await sig('evil@x.it',{company:'Evil',vat:'01234567892',role:'admin',status:'approved'});
console.log('conteggi seed',await q('select (select count(*) from products) p,(select count(*) from product_prices) pr,(select count(*) from brands) b,(select count(*) from categories) c, (select count(*) from product_prices where promo_price is not null) promo'));
t('trigger: nuovo utente è cliente in attesa',(await q(`select role,status from profiles where id='${pend}'`))[0].status==='pending');
t('trigger: metadata non può assegnare ruolo admin',(await q(`select role,status from profiles where id='${evil}'`))[0].role==='customer'&&(await q(`select status from profiles where id='${evil}'`))[0].status==='pending');
// anti-spam e notifiche cliente
const tryUser=async(email,meta)=>{try{await sig(email,meta);return true}catch(e){return false}};
t('anti-spam: P.IVA non valida rifiutata',!(await tryUser('b1@x.it',{company:'Bot srl',vat:'12'})));
t('anti-spam: ragione sociale vuota rifiutata',!(await tryUser('b2@x.it',{company:'',vat:'01234567893'})));
t('anti-spam: nessun metadato rifiutato',!(await tryUser('b3@x.it',{})));
t('anti-spam: P.IVA con spazi accettata e normalizzata',await tryUser('ok1@x.it',{company:'Ok srl',vat:'012 345 678 94'})&&(await q(`select vat from profiles where email='ok1@x.it'`))[0].vat==='01234567894');
await db.exec('reset role');await db.exec('delete from private.log');
await q(`update profiles set status='approved' where id='${pend}'`);await q(`update profiles set status='rejected' where id='${pend}'`);await q(`update profiles set discount_pct=5 where id='${pend}'`);await q(`update profiles set status='pending' where id='${pend}'`);
const lg=await q(`select kind from private.log where kind like 'account_%' order by kind`);
t('notifica cliente: approvato e rifiutato sì, altre modifiche no',lg.length===2&&lg[0].kind==='account_approved'&&lg[1].kind==='account_rejected',JSON.stringify(lg));
let made=0;for(let i=0;i<40;i++){if(await tryUser(`flood${i}@x.it`,{company:'Flood srl',vat:'01234567895'}))made++}
t('anti-spam: tetto di 30 registrazioni all\'ora',made>0&&made<40&&(await q(`select count(*) n from profiles where created_at>now()-interval '1 hour'`))[0].n==30,String(made));
await db.exec(`delete from profiles where email like 'flood%'; delete from auth.users where email like 'flood%'`);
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
