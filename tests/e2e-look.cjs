// Tema e PDF dall'admin, password temporanea, anti-spam (honeypot), pagina reset (modalità demo).
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright'); const fs = require('fs')
const URL = process.env.URL || 'http://localhost:4173/'
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); const errs = []
  const p = await (await b.newContext({ viewport: { width: 1360, height: 900 }, locale: 'it-IT', acceptDownloads: true })).newPage(); p.on('pageerror', e => errs.push(e.message))
  const brand = () => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand').trim().toUpperCase())
  const pages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length
  // anti-spam: campo-trappola compilato → nessuna registrazione
  await p.goto(URL + '#/accedi?tab=reg'); await p.fill('#f_company', 'Bot srl'); await p.fill('#f_vat', '11111111111'); await p.fill('#f_email', 'bot@test.it'); await p.fill('#f_password', 'abcd1234')
  await p.evaluate(() => { const i = document.getElementById('f_website'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'http://spam'); i.dispatchEvent(new Event('input', { bubbles: true })) })
  await p.check('.lcard input[type=checkbox]'); await p.waitForTimeout(3200); await p.click('button:has-text("Invia richiesta")'); await p.waitForTimeout(300)
  await p.click('.seg button:has-text("Accedi")'); await p.fill('#f_email', 'bot@test.it'); await p.fill('#f_password', 'abcd1234'); await p.click('form button:has-text("Entra")'); await p.waitForTimeout(300)
  ok(await p.locator('.msg.err').count() > 0, 'anti-spam: con il campo nascosto compilato non nasce nessun account')
  // anti-spam: invio troppo veloce
  await p.goto(URL + '#/accedi?tab=reg'); await p.reload(); await p.fill('#f_company', 'Fretta srl'); await p.fill('#f_vat', '22222222222'); await p.fill('#f_email', 'fast@test.it'); await p.fill('#f_password', 'abcd1234'); await p.check('.lcard input[type=checkbox]'); await p.click('button:has-text("Invia richiesta")')
  await p.click('.seg button:has-text("Accedi")'); await p.fill('#f_email', 'fast@test.it'); await p.fill('#f_password', 'abcd1234'); await p.click('form button:has-text("Entra")'); await p.waitForTimeout(300)
  ok(await p.locator('.msg.err').count() > 0, 'anti-spam: invio immediato (sotto i 3 secondi) scartato')
  // pagina reset senza sessione
  await p.goto(URL + '#/reset'); await p.waitForSelector('.msg.err', { timeout: 6000 }); ok(/non è valido|scaduto/.test(await p.locator('.msg.err').textContent()), 'reset: senza link valido mostra il messaggio')
  // admin: tema
  await p.goto(URL + '#/accedi'); await p.fill('#f_email', 'admin@demo.it'); await p.fill('#f_password', 'demo'); await p.click('form button:has-text("Entra")'); await p.waitForSelector('table.dt')
  ok((await brand()) === '#1F4D3A', 'tema: di base verde bosco')
  await p.click('.tabs a:has-text("Aspetto e PDF")'); await p.waitForSelector('#th_b'); await p.click('button:has-text("Borgogna e oro")'); await p.waitForTimeout(150)
  ok((await brand()) === '#6B1F2E', 'tema: anteprima immediata con "Borgogna"')
  await p.click('button:has-text("Salva l\'aspetto")'); await p.waitForTimeout(400); await p.goto(URL + '#/'); await p.reload(); await p.waitForSelector('.hero'); ok((await brand()) === '#6B1F2E', 'tema: salvato e ancora attivo dopo il ricaricamento')
  await p.goto(URL + '#/admin/aspetto'); await p.waitForSelector('#th_m'); await p.fill('#th_b', '#2255AA'); await p.selectOption('#th_m', 'dark'); await p.waitForTimeout(150)
  ok((await brand()) !== '#2255AA' && (await p.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark', 'tema: scuro forzato con colore personalizzato schiarito')
  await p.click('.tabs a:has-text("Marchi")'); await p.waitForTimeout(200); ok((await brand()) === '#6B1F2E' && (await p.evaluate(() => document.documentElement.getAttribute('data-theme'))) === null, 'tema: uscendo senza salvare si torna a quello attuale')
  // PDF: anteprima con impostazioni diverse
  await p.goto(URL + '#/admin/aspetto'); await p.waitForSelector('#pd_c'); await p.selectOption('#pd_c', 'bn'); await p.selectOption('#pd_f', 'helvetica'); await p.selectOption('#pd_h', 'chiaro'); await p.uncheck('text=Indice dei marchi nel catalogo'); await p.uncheck('text=Cornice attorno agli articoli')
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('button:has-text("Anteprima PDF")')]); const buf = fs.readFileSync(await dl.path()); fs.writeFileSync('/tmp/anteprima-bn.pdf', buf)
  ok(buf.slice(0, 4).toString() === '%PDF' && pages(buf) >= 2, `pdf: anteprima senza indice, ${pages(buf)} pagine`)
  await p.click('button:has-text("Salva l\'aspetto")'); await p.waitForTimeout(300)
  // password temporanea → il cliente entra
  await p.click('.who button:has-text("Esci")'); await p.goto(URL + '#/accedi?tab=reg'); await p.reload(); await p.fill('#f_company', 'Trattoria Pw'); await p.fill('#f_vat', '33333333333'); await p.fill('#f_email', 'pw@test.it'); await p.fill('#f_password', 'vecchia123'); await p.check('.lcard input[type=checkbox]'); await p.waitForTimeout(3200); await p.click('button:has-text("Invia richiesta")'); await p.waitForTimeout(300)
  await p.click('.who button:has-text("Esci")'); await p.goto(URL + '#/accedi'); await p.fill('#f_email', 'admin@demo.it'); await p.fill('#f_password', 'demo'); await p.click('form button:has-text("Entra")'); await p.waitForSelector('table.dt')
  await p.goto(URL + '#/admin/clienti'); await p.waitForSelector('text=Trattoria Pw'); await p.click('tr:has-text("Trattoria Pw") >> button:has-text("Password")'); await p.fill('#sp_pw', 'Nuova12345'); await p.click('.modal button:has-text("Imposta")'); await p.waitForSelector('.msg.ok'); ok(true, 'admin: password temporanea impostata')
  await p.click('.modal button:has-text("Chiudi")'); await p.click('.who button:has-text("Esci")'); await p.goto(URL + '#/accedi'); await p.fill('#f_email', 'pw@test.it'); await p.fill('#f_password', 'Nuova12345'); await p.click('form button:has-text("Entra")'); await p.waitForTimeout(500); await p.goto(URL + '#/accedi'); await p.waitForSelector('.lcard h2')
  ok(/Trattoria Pw/.test(await p.locator('.lcard h2').textContent()), 'cliente: entra con la password temporanea')
  ok(errs.length === 0, 'nessun errore JS ' + errs.join('|')); await b.close()
})()
