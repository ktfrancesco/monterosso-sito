// PDF catalogo (ospite e cliente) e locandina (admin) in modalità demo. Per ispezionare le pagine: pdftoppm -r 55 -png file.pdf out
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright'); const fs = require('fs')
const URL = process.env.URL || 'http://localhost:4173/'
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); const errs = []
  const p = await (await b.newContext({ viewport: { width: 1360, height: 900 }, locale: 'it-IT', acceptDownloads: true })).newPage(); p.on('pageerror', e => errs.push(e.message))
  const grab = async btn => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click(btn)]); const f = await dl.path(); return { name: dl.suggestedFilename(), buf: fs.readFileSync(f) } }
  const pages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length
  await p.goto(URL + '#/catalogo'); await p.waitForSelector('.card')
  let r = await grab('button:has-text("Scarica il catalogo PDF")'); ok(r.name === 'catalogo.pdf' && r.buf.slice(0, 4).toString() === '%PDF' && pages(r.buf) > 40, `catalogo ospite: PDF valido, ${pages(r.buf)} pagine`)
  await p.goto(URL + '#/accedi'); await p.click('button:has-text("Entra come cliente demo")'); await p.waitForTimeout(400); await p.goto(URL + '#/catalogo'); await p.waitForSelector('.card .pr b')
  r = await grab('button:has-text("Scarica il catalogo PDF")'); ok(pages(r.buf) > 40, 'catalogo cliente: PDF valido'); await p.click('.who button:has-text("Esci")')
  await p.goto(URL + '#/accedi'); await p.fill('#f_email', 'admin@demo.it'); await p.fill('#f_password', 'demo'); await p.click('form button:has-text("Entra")'); await p.waitForSelector('table.dt')
  await p.selectOption('select[aria-label=Stato]', 'promo'); await p.waitForTimeout(200); await p.click('button:has-text("Locandina PDF")')
  r = await grab('button:has-text("Scarica il PDF")'); ok(r.name === 'locandina.pdf' && pages(r.buf) === 3, `locandina: 16 promo → ${pages(r.buf)} pagine (6 per pagina)`)
  ok(errs.length === 0, 'nessun errore JS'); await b.close()
})()
