// Eliminazione multipla di articoli dall'admin (modalità demo).
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const URL = process.env.URL || 'http://localhost:4173/'
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); const errs = []
  const p = await (await b.newContext({ viewport: { width: 1360, height: 900 }, locale: 'it-IT' })).newPage(); p.on('pageerror', e => errs.push(e.message))
  await p.goto(URL + '#/accedi'); await p.fill('#f_email', 'admin@demo.it'); await p.fill('#f_password', 'demo'); await p.click('form button:has-text("Entra")'); await p.waitForSelector('table.dt')
  const total = async () => +(await p.locator('.count b').first().textContent())
  const n0 = await total(); ok(n0 === 368, 'partenza: 368 articoli')
  await p.fill('.tools input[type=search]', 'Chupa Chups'); await p.waitForTimeout(200); const nf = await total(); ok(nf > 3, `filtro: ${nf} articoli Chupa Chups`)
  await p.check('thead input[type=checkbox]'); await p.waitForSelector('[aria-label="Azioni sulla selezione"]'); ok(true, 'selezione della pagina: compare la barra azioni')
  if (nf > 24) { await p.click('text=Seleziona tutti i'); ok(/selezionati/.test(await p.locator('.count').first().textContent()), 'seleziona tutti quelli filtrati') }
  await p.click('button:has-text("Elimina selezionati")'); await p.waitForSelector('.modal'); await p.click('.modal button:has-text("Annulla")'); ok((await total()) === nf, 'annullando non si cancella nulla')
  await p.click('button:has-text("Elimina selezionati")'); await p.click('.modal button:has-text("Elimina ")'); await p.waitForTimeout(400)
  await p.fill('.tools input[type=search]', ''); await p.waitForTimeout(200); const n1 = await total(); ok(n1 === n0 - Math.min(nf, nf), `eliminati ${n0 - n1} articoli, ne restano ${n1}`)
  await p.goto(URL + '#/catalogo'); await p.waitForSelector('.card'); await p.fill('.tools input[type=search]', 'Chupa Chups'); await p.waitForTimeout(300); ok((await p.locator('.card').count()) === 0, 'catalogo pubblico: articoli spariti')
  ok(errs.length === 0, 'nessun errore JS ' + errs.join('|')); await b.close()
})()
