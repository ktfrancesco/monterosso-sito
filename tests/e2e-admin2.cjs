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
  ok(errs.length === 0, 'nessun errore JS' + (errs.length ? ': ' + errs[0] : ''))
  await b.close()
})()
