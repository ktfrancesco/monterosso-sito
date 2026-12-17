// Test end-to-end in modalità demo. Uso: npm run build && npx vite preview --port 4173 & node tests/e2e.cjs
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const URL = process.env.URL || 'http://localhost:4173/'
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); const errs = []
  for (const [name, w, h] of [['desktop', 1280, 800], ['mobile', 390, 844], ['tablet', 820, 1100]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000, locale: 'it-IT' }); const p = await ctx.newPage()
    p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource/.test(m.text())) errs.push(name + ': ' + m.text()) })
    await p.goto(URL); await p.waitForSelector('.hero'); await p.waitForTimeout(300)
    await p.screenshot({ path: `/tmp/e2e_${name}_home.png` })
    ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${name}: nessun overflow orizzontale (home)`)
    const burger = await p.locator('.burger').isVisible(); ok(burger === (w <= 1100), `${name}: burger ${burger ? 'visibile' : 'nascosto'}`)
    if (burger) { await p.click('.burger'); await p.screenshot({ path: `/tmp/e2e_${name}_menu.png` }); await p.click('.tabs >> text=Catalogo') } else await p.click('.tabs >> text=Catalogo')
    await p.waitForSelector('.card'); ok(!(await p.evaluate(() => document.querySelector('.top').classList.contains('open'))), `${name}: menu chiuso dopo navigazione`)
    if (name === 'desktop') {
      ok((await p.locator('.card').count()) === 24, 'desktop: 24 prodotti per pagina')
      ok(/368/.test(await p.locator('.pager .count').first().textContent()), 'desktop: paginatore mostra 368')
      ok((await p.locator('.card .lock').count()) === 24, 'desktop: prezzi nascosti agli ospiti')
      ok(!(await p.content()).includes('prices.json'), 'desktop: prezzi non richiesti agli ospiti')
      await p.click('.pgs button:has-text("2")'); ok(/25–48 di 368|25–48 of 368/.test(await p.locator('.pager .count').first().textContent()), 'desktop: pagina 2')
      await p.fill('.tools input[type=search]', 'alpenliebe'); await p.waitForTimeout(200)
      const n1 = await p.locator('.card').count(); ok(n1 > 0 && n1 < 24, `desktop: ricerca (${n1} risultati), torna a pagina 1`)
      await p.click('.chips .lnk'); await p.waitForTimeout(100)
      await p.click('.catline >> nth=1'); await p.waitForTimeout(100); ok((await p.locator('.chip').count()) === 1, 'desktop: filtro categoria → chip')
      await p.click('.chips .lnk')
      await p.click('.card >> nth=0'); await p.waitForSelector('.modal'); ok(await p.locator('.modal .msg').isVisible(), 'desktop: scheda mostra "prezzo riservato"')
      await p.keyboard.press('Escape'); ok((await p.locator('.modal').count()) === 0, 'desktop: Esc chiude la scheda')
      await p.click('.tools .seg button >> nth=1'); ok((await p.locator('table.lt').count()) === 1, 'desktop: vista elenco')
      // lingua
      await p.click('.lsw-d button:has-text("EN")'); ok(/Catalogue/.test(await p.locator('h2.h2').textContent()), 'desktop: inglese')
      await p.click('.lsw-d button:has-text("IT")')
      // registrazione
      await p.click('.who a:has-text("Accedi")'); await p.click('.seg button:has-text("Registrati")')
      await p.fill('#f_company', 'Bar Test'); await p.fill('#f_vat', '12345678901'); await p.fill('#f_email', 'nuovo@test.it'); await p.fill('#f_password', 'abcd1234')
      await p.check('.lcard input[type=checkbox]'); await p.waitForTimeout(3200); await p.click('button:has-text("Invia richiesta")'); await p.waitForSelector('text=Account in attesa di approvazione'); ok(true, 'desktop: registrazione → in attesa')
      await p.click('.who button:has-text("Esci")')
      // login demo
      await p.click('.who a:has-text("Accedi")'); await p.click('button:has-text("Entra come cliente demo")'); await p.waitForSelector('.card')
      await p.waitForTimeout(400)
      ok((await p.locator('.card .lock').count()) === 0, 'desktop: cliente approvato vede i prezzi')
      ok(/\d,\d\d/.test(await p.locator('.card .pr b').first().textContent()), 'desktop: formato prezzo')
      await p.click('.card >> nth=0'); await p.waitForSelector('.modal'); await p.fill('.modal .qty input', '3'); await p.click('.modal button:has-text("Aggiungi")')
      await p.waitForTimeout(200); ok(/3/.test(await p.locator('.who .badge').textContent()), 'desktop: carrello = 3')
      await p.click('.who a:has-text("Lista ordine")'); await p.waitForSelector('table.dt'); await p.screenshot({ path: '/tmp/e2e_order.png' })
      await p.click('button:has-text("Invia ordine")'); await p.waitForSelector('.msg.ok'); ok(/n° 1001/.test(await p.locator('.msg.ok').textContent()), 'desktop: ordine inviato')
      await p.click('a:has-text("Promozioni")'); await p.waitForSelector('.card'); ok((await p.locator('.promob').count()) === 16, 'desktop: 16 promozioni')
      await p.goto(URL + '#/partner'); await p.waitForSelector('.partner-hero'); await p.screenshot({ path: '/tmp/e2e_partner.png' })
    } else {
      await p.screenshot({ path: `/tmp/e2e_${name}_cat.png` })
      ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${name}: nessun overflow (catalogo)`)
      await p.click('.mfilter'); await p.waitForSelector('.rail.open'); await p.screenshot({ path: `/tmp/e2e_${name}_filters.png` }); await p.click('.rclose')
      for (const r of ['#/partner', '#/contatti', '#/accedi', '#/chi-siamo']) { await p.goto(URL + r); await p.waitForTimeout(250); ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${name}: nessun overflow ${r}`) }
    }
    await ctx.close()
  }
  ok(errs.length === 0, 'nessun errore JS' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''))
  await b.close()
})()
