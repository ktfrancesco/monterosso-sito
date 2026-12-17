import json,re,subprocess,shutil,os,sys
SC='/home/claude/work'
OUT=SC+'/monterosso-site'
html=open(SC+'/site/gestionale-bozza/index.html').read()
m=re.search(r'const SEED=(\[.*?\]);\n',html,re.S)
P=json.loads(m.group(1))
# settings object via node
js=html[html.index('const SEED_SET='):]
js=js[:js.index('\nlet S={')].rstrip().rstrip(';')
open('/tmp/_set.js','w').write(js.replace('const SEED_SET=','module.exports=',1))
SET=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require('/tmp/_set.js')))"]))
CATEN={"Caramelle":"Sweets","Tè e infusi":"Teas and infusions","Gomme da masticare":"Chewing gum","Gommose":"Gummies","Succhi e bevande esotiche":"Juices and exotic drinks","Snack e barrette":"Snacks and bars","Liquirizia e menta":"Liquorice and mint","Soft drink e soda":"Soft drinks and soda","Frutta secca e snack":"Nuts and snacks","Bevande speciali":"Specialty drinks","Cocktail pronti":"Ready-to-drink cocktails","Espositori e display":"Displays and stands","Lecca lecca":"Lollipops","Liquori":"Liqueurs","Birre":"Beers","Kombucha":"Kombucha","Smoothie e succhi":"Smoothies and juices","Caramelle al latte":"Milk candies","Cocktail analcolici":"Non-alcoholic cocktails","Snack salati":"Savoury snacks","Sidri":"Ciders","Acque toniche":"Tonic waters","Dolcificanti":"Sweeteners","Limonate":"Lemonades","Integratori":"Supplements"}
q=lambda s:"'"+str(s).replace("'","''")+"'" if s not in (None,'') else 'null'
qs=lambda s:"'"+str(s or '').replace("'","''")+"'"
brands=sorted({p['brand'] for p in P},key=str.lower);cats=sorted({p['category'] for p in P})
missing=[c for c in cats if c not in CATEN];assert not missing,missing
L=["-- Dati iniziali generati dalla demo (368 articoli). Rigenerabile con tools/gen_seed.py","begin;",
"insert into public.brands(name) values "+",".join("(%s)"%qs(b) for b in brands)+";",
"insert into public.categories(name,name_en) values "+",".join("(%s,%s)"%(qs(c),qs(CATEN[c])) for c in cats)+";"]
rows=[]
for p in P:
    img=p['img'].replace('img/','products/')
    rows.append("(%d,%s,%s,%s,%s,%s,%s,(select id from public.brands where name=%s),(select id from public.categories where name=%s),%s,%s,%s,%s,%s,%s,%s,%s,%s)"%(
     p['id'],qs(p.get('code')),qs(p.get('ean')),qs(p['name']),qs(p.get('desc')),qs(p.get('fmt')),qs(p.get('unit') or 'a confezione'),qs(p['brand']),qs(p['category']),
     'true' if p.get('new') else 'false','true' if p.get('partner') else 'false',q(p.get('line')),q(p.get('abv')),q(p.get('scad')),q(p.get('pallet')),q(p.get('source')),qs(img),'true' if p.get('active',True) else 'false'))
L.append("insert into public.products(id,code,ean,name,description,fmt,unit,brand_id,category_id,is_new,is_partner,line,abv,shelf_life,pallet,source,image_path,active) overriding system value values\n"+",\n".join(rows)+";")
pr=[]
for p in P:
    promo=p.get('promo') or 0
    ok=promo and promo<p['price']
    pr.append("(%d,%.2f,%s,%s)"%(p['id'],p['price'],('%.2f'%promo) if ok else 'null',q(p.get('promoEnd')) if ok and p.get('promoEnd') else 'null'))
L.append("insert into public.product_prices(product_id,price,promo_price,promo_end) values "+",".join(pr)+";")
L.append("select setval(pg_get_serial_sequence('public.products','id'),(select max(id) from public.products));")
keep=['name','legalName','tagline','tagline_en','story','story_en','phone','email','address','hours','hours_en','directions','directions_en','footerNote','footerNote_en','partnerName','partnerText','partnerText_en','partnerStory','partnerStory_en','partnerSite','partnerEmail','partnerPhone','partnerAddress','flyTitle','flyTitle_en','catTitle','catTitle_en']
comp={k:SET[k] for k in keep if k in SET}
L.append("insert into public.settings(key,value,public) values")
L.append("('company',%s::jsonb,true),"%qs(json.dumps(comp,ensure_ascii=False)))
L.append("('theme',%s::jsonb,true),"%qs(json.dumps(SET['theme'])))
L.append("('pdf',%s::jsonb,true),"%qs(json.dumps(SET['pdf'])))
L.append("('public_prices','false'::jsonb,true);")
L.append("commit;")
open(OUT+'/supabase/seed.sql','w').write("\n".join(L)+"\n")
os.makedirs(OUT+'/public/products',exist_ok=True)
for f in os.listdir(SC+'/build/img'):shutil.copy(SC+'/build/img/'+f,OUT+'/public/products/'+f)
print(len(P),len(brands),len(cats),sum(1 for p in P if (p.get('promo') or 0)),os.path.getsize(OUT+'/supabase/seed.sql'))
