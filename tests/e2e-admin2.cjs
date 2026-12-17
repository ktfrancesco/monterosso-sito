// Foto prodotto e testi del sito dall'area admin (modalità demo).
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const URL = process.env.URL || 'http://localhost:4173/'
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); const errs = []
  const p = await (await b.newContext({ viewport: { width: 1360, height: 900 }, locale: 'it-IT' })).newPage()
  p.on('pageerror', e => errs.push(e.message))
  await p.goto(URL + '#/accedi'); await p.fill('#f_email', 'admin@demo.it'); await p.fill('#f_password', 'demo'); await p.click('form button:has-text("Entra")'); await p.waitForSelector('table.dt')
  await p.click('.tabs a:has-text("Testi del sito")'); await p.waitForSelector('#t_tagline')
  await p.fill('#t_tagline', 'Slogan di prova'); await p.fill('#t_tagline_en', 'Test tagline'); await p.click('button:has-text("Salva i testi")'); await p.waitForTimeout(400)
  await p.goto(URL + '#/'); await p.waitForSelector('.hero'); ok(/Slogan di prova/.test(await p.locator('.hero .tag').textContent()), 'testi: slogan modificato in home')
  await p.click('.lsw-d button:has-text("EN")'); ok(/Test tagline/.test(await p.locator('.hero .tag').textContent()), 'testi: versione inglese'); await p.click('.lsw-d button:has-text("IT")')
  await p.goto(URL + '#/admin/testi'); await p.waitForSelector('#t_terms'); await p.fill('#t_terms', '## Pagamenti\nBonifico a 30 giorni.'); await p.click('button:has-text("Salva i testi")'); await p.waitForTimeout(400)
  await p.goto(URL + '#/condizioni'); await p.waitForSelector('.page h3'); ok(/Bonifico a 30 giorni/.test(await p.locator('.page').textContent()), 'condizioni di vendita modificate dall\'admin')
  await p.goto(URL + '#/admin/articoli'); await p.fill('.tools input[type=search]', 'Alpenliebe Original Astuccio'); await p.waitForTimeout(150)
  await p.click('tbody tr >> nth=0 >> text=Modifica'); await p.setInputFiles('#e_file', '/tmp/test.png'); await p.waitForSelector('.modal img[src^="data:image/webp"]'); ok(true, 'foto: caricata, ridimensionata in WebP, anteprima visibile')
  await p.click('button:has-text("Salva")'); await p.waitForSelector('.modal', { state: 'detached' })
  await p.goto(URL + '#/catalogo?q=Alpenliebe%20Original%20Astuccio'); await p.waitForSelector('.card img'); ok(((await p.locator('.card img').first().getAttribute('src')) || '').startsWith('data:image/webp'), 'foto: visibile nel catalogo pubblico')
  // privacy/cookie, consenso, storico ordini, CSV
  await p.goto(URL + '#/privacy'); await p.waitForSelector('.page h3'); ok(/Titolare del trattamento/.test(await p.locator('.page').textContent()), 'privacy: testo base presente')
  await p.goto(URL + '#/cookie'); await p.waitForSelector('.page h3'); ok(/Nessun tracciamento/.test(await p.locator('.page').textContent()), 'cookie: testo base presente')
  ok((await p.title()).startsWith('Cookie'), 'titolo di pagina per rotta')
  await p.goto(URL + '#/admin/ordini'); await p.waitForTimeout(300)
  const hasOrders = await p.locator('.panel b:has-text("Ordine n°")').count()
  if (hasOrders) { const [dl] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Scarica CSV")')]); ok(dl.suggestedFilename() === 'ordini.csv', 'admin: CSV ordini scaricato') } else ok(true, 'admin: nessun ordine da esportare (saltato)')
  await p.click('.who button:has-text("Esci")'); await p.goto(URL + '#/accedi?tab=reg'); await p.fill('#f_company', 'Bar Consenso'); await p.fill('#f_vat', '12345678901'); await p.fill('#f_email', 'c@test.it'); await p.fill('#f_password', 'abcd1234'); await p.waitForTimeout(3200); await p.click('button:has-text("Invia richiesta")')
  ok(await p.locator('.msg.err:has-text("informativa privacy")').isVisible(), 'registrazione: senza consenso privacy viene rifiutata')
  await p.click('.seg button:has-text("Accedi")'); await p.click('button:has-text("Entra come cliente demo")'); await p.waitForTimeout(300)
  await p.goto(URL + '#/catalogo'); await p.waitForSelector('.card'); await p.click('.card >> nth=0'); await p.click('.modal button:has-text("Aggiungi")'); await p.click('.who a:has-text("Lista ordine")'); await p.click('button:has-text("Invia ordine")'); await p.waitForSelector('.msg.ok')
  await p.click('.who a:has-text("I miei ordini")'); await p.waitForSelector('details.panel'); ok(await p.locator('details.panel').count() >= 1, 'cliente: storico ordini visibile')
  ok(errs.length === 0, 'nessun errore JS' + (errs.length ? ': ' + errs[0] : ''))
  await b.close()
})()
