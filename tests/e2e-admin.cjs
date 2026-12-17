// Test end-to-end dell'area admin (modalità demo). Stesse istruzioni di e2e.cjs.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const URL = process.env.URL || 'http://localhost:4173/'
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); const errs = []
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 }, locale: 'it-IT' }); const p = await ctx.newPage()
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource/.test(m.text())) errs.push(m.text()) })
  const login = async (email, pw) => { await p.goto(URL + '#/accedi'); await p.fill('#f_email', email); await p.fill('#f_password', pw); await p.click('form button:has-text("Entra")'); await p.waitForTimeout(400) }
  const logout = async () => { await p.click('.who button:has-text("Esci")'); await p.waitForTimeout(200) }
  const pubCount = async () => { await p.goto(URL + '#/catalogo'); await p.waitForSelector('.card'); return +(await p.locator('.chips .count b').textContent()) }

  await p.goto(URL); await p.waitForSelector('.hero')
  await p.goto(URL + '#/admin'); await p.waitForSelector('text=Area riservata'); ok(true, 'ospite: /admin è bloccato')
  await login('cliente@demo.it', 'demo'); await p.goto(URL + '#/admin'); ok(await p.locator('text=non è amministratore').isVisible(), 'cliente: /admin è bloccato'); await logout()
  await login('admin@demo.it', 'demo'); await p.waitForSelector('h2.h2:has-text("Amministrazione")'); await p.waitForSelector('table.dt')
  ok(/#\/admin\/articoli/.test(p.url()), 'admin: login porta ad Articoli')
  ok(/368/.test(await p.locator('.tools ~ p.count').first().textContent()), 'admin: 368 articoli')
  ok((await p.locator('tbody tr').count()) === 24, 'admin: paginato a 24')
  await p.screenshot({ path: '/tmp/adm_products.png' })

  // modifica prezzo + promo (validazione: promo >= listino rifiutata)
  await p.fill('.tools input[type=search]', 'Alpenliebe Original'); await p.waitForTimeout(150)
  await p.click('tbody tr >> nth=0 >> text=Modifica'); await p.waitForSelector('.modal form')
  await p.fill('#e_price', '10'); await p.fill('#e_promoPrice', '12'); await p.click('button:has-text("Salva")')
  ok(await p.locator('.msg.err').isVisible(), 'validazione: promo ≥ listino rifiutata')
  await p.fill('#e_promoPrice', '8'); await p.fill('#e_promoEnd', '2099-01-01'); await p.click('button:has-text("Salva")'); await p.waitForSelector('.modal', { state: 'detached' })
  ok(/10,00/.test(await p.locator('tbody tr >> nth=0').textContent()) && /8,00/.test(await p.locator('tbody tr >> nth=0').textContent()), 'admin: prezzo e promo salvati')

  // nuovo marchio, nuova categoria, nuovo articolo
  await p.click('.tabs a:has-text("Marchi")'); await p.click('button:has-text("+ Nuovo marchio")'); await p.fill('#n_name', 'Marchio Test'); await p.click('.modal button:has-text("Salva")'); await p.waitForSelector('td:has-text("Marchio Test")'); ok(true, 'admin: marchio creato')
  await p.click('.tabs a:has-text("Categorie")'); await p.click('button:has-text("+ Nuova categoria")'); await p.fill('#n_name', 'Categoria Test'); await p.fill('#n_en', 'Test category'); await p.click('.modal button:has-text("Salva")'); await p.waitForSelector('td:has-text("Test category")'); ok(true, 'admin: categoria creata')
  await p.click('.tabs a:has-text("Articoli")'); const before = await (async () => { await p.waitForSelector('tbody tr'); return 368 })()
  await p.click('button:has-text("+ Nuovo articolo")'); await p.fill('#e_name', 'Articolo di prova'); await p.selectOption('#e_brand', 'Marchio Test'); await p.selectOption('#e_category', 'Categoria Test'); await p.fill('#e_price', '4,5'); await p.click('button:has-text("Salva")'); await p.waitForSelector('.modal', { state: 'detached' })
  await p.fill('.tools input[type=search]', 'Articolo di prova'); await p.waitForTimeout(150); ok((await p.locator('tbody tr').count()) === 1, 'admin: articolo creato')
  // marchio con articoli non eliminabile
  await p.click('.tabs a:has-text("Marchi")'); await p.click('tr:has-text("Marchio Test") >> text=Elimina'); ok(await p.locator('.modal:has-text("ha ancora 1 articoli")').isVisible(), 'admin: marchio con articoli non eliminabile'); await p.click('.modal button:has-text("Ho capito")')

  // sul sito pubblico compare; nascondendolo sparisce
  const n1 = await pubCount(); ok(n1 === 369, `sito: ${n1} prodotti (369 attesi, prima 368)`)
  await p.goto(URL + '#/admin/articoli'); await p.fill('.tools input[type=search]', 'Articolo di prova'); await p.waitForTimeout(150); await p.click('tbody tr >> nth=0 >> input[aria-label^=Visibile]'); await p.waitForTimeout(300)
  ok((await pubCount()) === 368, 'sito: articolo nascosto sparisce dal catalogo')
  await p.goto(URL + '#/admin/articoli'); await p.fill('.tools input[type=search]', 'Articolo di prova'); await p.waitForTimeout(150); await p.click('tbody tr >> nth=0 >> text=Elimina'); await p.click('.modal button:has-text("Elimina")'); await p.waitForTimeout(300)
  ok((await p.locator('tbody tr').count()) === 0, 'admin: articolo eliminato')
  await logout()

  // cliente: registrazione → approvazione con sconto → ordine → evasione
  await p.goto(URL + '#/accedi?tab=reg'); await p.fill('#f_company', 'Pizzeria Test'); await p.fill('#f_vat', '10987654321'); await p.fill('#f_email', 'pizza@test.it'); await p.fill('#f_password', 'abcd1234'); await p.check('.lcard input[type=checkbox]'); await p.waitForTimeout(3200); await p.click('button:has-text("Invia richiesta")'); await p.waitForSelector('text=in attesa')
  await p.goto(URL + '#/catalogo'); await p.waitForSelector('.card'); ok((await p.locator('.card .lock').count()) === 24, 'cliente in attesa: nessun prezzo'); await logout()
  await login('admin@demo.it', 'demo'); await p.goto(URL + '#/admin/clienti'); await p.waitForSelector('tr:has-text("Pizzeria Test")')
  await p.fill('tr:has-text("Pizzeria Test") input[type=number]', '10'); await p.click('tr:has-text("Pizzeria Test") >> text=Approva'); await p.waitForTimeout(300)
  ok(/Approvato/.test(await p.locator('tr:has-text("Pizzeria Test")').textContent()), 'admin: cliente approvato'); await logout()
  await login('pizza@test.it', 'abcd1234'); await p.goto(URL + '#/catalogo'); await p.waitForSelector('.card'); await p.waitForTimeout(300)
  await p.fill('.tools input[type=search]', 'Alpenliebe Original'); await p.waitForTimeout(200)
  ok(/7,20/.test(await p.locator('.card .pr').first().textContent()), 'cliente con sconto 10%: promo 8,00 → 7,20 €')
  await p.click('.card >> nth=0'); await p.fill('.modal .qty input', '2'); await p.click('.modal button:has-text("Aggiungi")'); await p.click('.who a:has-text("Lista ordine")'); await p.click('button:has-text("Invia ordine")'); await p.waitForSelector('.msg.ok'); ok(true, 'cliente: ordine inviato'); await logout()
  await login('admin@demo.it', 'demo'); await p.goto(URL + '#/admin/ordini'); await p.waitForSelector('text=Pizzeria Test'); await p.click('text=Dettaglio'); ok(/14,40/.test(await p.locator('.panel').first().textContent()), 'admin: ordine da 14,40 € visibile')
  await p.screenshot({ path: '/tmp/adm_orders.png' })
  await p.click('button:has-text("Segna come evaso")'); await p.waitForSelector('.tg:has-text("EVASO")'); ok(true, 'admin: ordine evaso')
  { const [dl] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Scarica CSV")')]); const txt = require('fs').readFileSync(await dl.path(), 'utf8'); ok(dl.suggestedFilename() === 'ordini.csv' && /Pizzeria Test/.test(txt) && /14,40/.test(txt), 'admin: CSV ordini con righe e importi') }
  // mobile
  await p.setViewportSize({ width: 390, height: 844 }); await p.goto(URL + '#/admin/articoli'); await p.waitForSelector('tbody tr'); await p.screenshot({ path: '/tmp/adm_mobile.png' })
  ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'mobile: area admin senza overflow orizzontale della pagina')
  ok(errs.length === 0, 'nessun errore JS' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''))
  await b.close()
})()
