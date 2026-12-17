// Dopo aver salvato un tema, al ricaricamento i colori scelti sono presenti prima ancora che parta l'app.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const URL = process.env.URL || 'http://localhost:4173/'
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})
  const p = await (await b.newContext({ locale: 'it-IT' })).newPage()
  const brand = () => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand').trim().toUpperCase())
  await p.goto(URL + '#/accedi'); await p.fill('#f_email', 'admin@demo.it'); await p.fill('#f_password', 'demo'); await p.click('form button:has-text("Entra")'); await p.waitForSelector('table.dt')
  await p.goto(URL + '#/admin/aspetto'); await p.waitForSelector('#th_b'); await p.click('button:has-text("Borgogna e oro")'); await p.click('button:has-text("Salva l\'aspetto")'); await p.waitForTimeout(400)
  await p.route('**/assets/index-*.js', async r => { await new Promise(x => setTimeout(x, 1500)); r.continue() })
  await p.goto(URL + '#/', { waitUntil: 'domcontentloaded' }); ok((await brand()) === '#6B1F2E', 'ricaricamento: colore scelto già presente mentre l\'app non è ancora partita')
  await p.unroute('**/assets/index-*.js'); await p.waitForSelector('.hero'); ok((await brand()) === '#6B1F2E', 'a caricamento finito il colore è invariato')
  await b.close()
})()
