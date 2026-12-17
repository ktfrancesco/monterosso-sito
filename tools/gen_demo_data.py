"""Genera i dati della modalità demo (public/data/*.json) dalla demo HTML.
Prezzi in un file a parte, così la modalità demo imita la separazione fatta dal database."""
import json, re, subprocess, os
SC = '/home/claude/work'; OUT = SC + '/monterosso-site/public/data'
html = open(SC + '/site/gestionale-bozza/index.html').read()
P = json.loads(re.search(r'const SEED=(\[.*?\]);\n', html, re.S).group(1))
js = html[html.index('const SEED_SET='):]; js = js[:js.index('\nlet S={')].rstrip().rstrip(';')
open('/tmp/_set.js', 'w').write(js.replace('const SEED_SET=', 'module.exports=', 1))
SET = json.loads(subprocess.check_output(['node', '-e', "console.log(JSON.stringify(require('/tmp/_set.js')))"]))
g = open(SC + '/monterosso-site/tools/gen_seed.py').read()
CATEN = eval(g[g.index('CATEN=') + 6: g.index('\n', g.index('CATEN='))])
keep = ['name','legalName','tagline','tagline_en','story','story_en','phone','email','address','hours','hours_en','directions','directions_en','footerNote','footerNote_en','partnerName','partnerText','partnerText_en','partnerStory','partnerStory_en','partnerSite','partnerEmail','partnerPhone','partnerAddress','flyTitle','flyTitle_en','catTitle','catTitle_en']
products, prices = [], {}
for p in P:
    products.append({'id': p['id'], 'code': p.get('code') or '', 'ean': p.get('ean') or '', 'name': p['name'], 'description': p.get('desc') or '', 'fmt': p.get('fmt') or '',
      'unit': p.get('unit') or 'a confezione', 'brand': p['brand'], 'category': p['category'], 'isNew': bool(p.get('new')), 'isPartner': bool(p.get('partner')),
      'abv': p.get('abv') or '', 'shelfLife': p.get('scad') or '', 'pallet': p.get('pallet') or '', 'source': p.get('source') or '', 'image': p['img'].replace('img/', 'products/'),
      'active': p.get('active', True)})
    promo = p.get('promo') or 0
    prices[p['id']] = [p['price'], promo if promo and promo < p['price'] else None, p.get('promoEnd') or None]
os.makedirs(OUT, exist_ok=True)
json.dump({'settings': {k: SET[k] for k in keep if k in SET}, 'categories': [{'name': k, 'nameEn': v} for k, v in CATEN.items()],
           'products': [x for x in products if x['active']]}, open(OUT + '/catalog.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(prices, open(OUT + '/prices.json', 'w'), separators=(',', ':'))
print(len(products), 'prodotti;', sum(1 for v in prices.values() if v[1]), 'promo')
