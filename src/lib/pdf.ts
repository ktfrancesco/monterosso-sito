/* PDF generati nel browser con jsPDF (caricato solo al momento del clic).
   - catalogPdf: copertina, indice per marchio, schede a 3 colonne raggruppate per marchio.
   - flyerPdf: locandina promozionale (selezione di articoli, 2 colonne). */
import { DEFAULT_PDF, DEFAULT_THEME, pdfColors } from './theme'
import type { Company, Lang, PdfSettings, Theme } from './types'

export interface PdfItem { name: string; brand: string; category: string; fmt: string; code: string; image: string; price: number | null; oldPrice: number | null; unit?: string }

const INK = '#1F2A24', MUTED = '#5E6A62', LINE = '#DDD7C5'
/** Colori e caratteri della sessione di stampa corrente (impostati da setStyle all'inizio di ogni PDF). */
let BRAND = '#1F4D3A', GOLD = '#B87333', GOLDSOFT = '#EAD2B5', SOFT = '#F6F4EE', SOFT2 = '#E9E4D4', SERIF = 'times'
let ST: PdfSettings = DEFAULT_PDF
function setStyle(pdf?: PdfSettings, theme?: Theme) {
  ST = pdf ?? DEFAULT_PDF; const c = pdfColors(ST, theme ?? DEFAULT_THEME)
  BRAND = c.brand; GOLD = c.gold; GOLDSOFT = c.goldSoft; SOFT = c.soft; SOFT2 = c.soft2; SERIF = ST.font
}
const W = 595.28, H = 841.89, M = 36
const T = {
  it: { catalog: 'Catalogo prodotti', index: 'Indice', products: 'prodotti', brands: 'marchi', priceNote: 'Prezzi in euro, IVA esclusa.', noPrice: 'Prezzi riservati ai clienti registrati: richiedi il listino.', date: 'Aggiornato al', page: 'Pagina', code: 'cod.', contacts: 'Contatti', cont: '(segue)' },
  en: { catalog: 'Product catalogue', index: 'Index', products: 'products', brands: 'brands', priceNote: 'Prices in euro, excluding VAT.', noPrice: 'Prices reserved for registered customers: ask for the price list.', date: 'Updated', page: 'Page', code: 'code', contacts: 'Contact', cont: '(continued)' },
}
const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const money = (n: number, lang: Lang) => new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'it-IT', { style: 'currency', currency: 'EUR' }).format(n).replace(/\u00a0/g, ' ')

/** Foto → JPEG piccolo su fondo bianco (jsPDF non legge WebP); in cache per non riconvertire. */
const imgCache = new Map<string, Promise<{ data: string; w: number; h: number } | null>>()
function loadImage(url: string) {
  if (!url) return Promise.resolve(null)
  let p = imgCache.get(url)
  if (!p) {
    p = (async () => {
      try {
        const bmp = await createImageBitmap(await (await fetch(url)).blob())
        const k = Math.min(1, 260 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas')
        c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k))
        const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height)
        return { data: c.toDataURL('image/jpeg', 0.82), w: c.width, h: c.height }
      } catch { return null }
    })(); imgCache.set(url, p)
  }
  return p
}

type Doc = import('jspdf').jsPDF
const ctr = (d: Doc, t: string, y: number, cs = 0) => { // centrato "a mano": jsPDF ignora charSpace quando centra
  const w = d.getTextWidth(t) + cs * Math.max(0, t.length - 1); d.text(t, (W - w) / 2, y, { charSpace: cs } as never)
}
function fit(d: Doc, t: string, w: number, lines: number): string[] {
  const l = d.splitTextToSize(t, w) as string[]; if (l.length <= lines) return l
  const o = l.slice(0, lines); o[lines - 1] = o[lines - 1].replace(/\s*\S{0,3}$/, '') + '…'; return o
}
function strike(d: Doc, text: string, xRight: number, y: number) { // prezzo barrato allineato a destra
  const w = d.getTextWidth(text); d.text(text, xRight - w, y); d.setDrawColor(...rgb(MUTED)); d.setLineWidth(0.6); d.line(xRight - w, y - 2.6, xRight, y - 2.6)
}
function download(d: Doc, name: string) { d.save(name) }

/* ───────────────────────── Catalogo ───────────────────────── */
export async function catalogPdf(items: PdfItem[], company: Company, lang: Lang, showPrices: boolean, fileName = 'catalogo.pdf', pdf?: PdfSettings, theme?: Theme) {
  const { jsPDF } = await import('jspdf'); const tr = T[lang]; setStyle(pdf, theme)
  const d = new jsPDF({ unit: 'pt', format: 'a4' }); d.setProperties({ title: `${company.name} — ${tr.catalog}`, author: company.legalName || company.name })
  const tagline = String((lang === 'en' && company.tagline_en) || company.tagline || '')
  const sorted = [...items].sort((a, b) => a.brand.localeCompare(b.brand, 'it') || a.name.localeCompare(b.name, 'it'))
  const brands = [...new Set(sorted.map(i => i.brand))]
  const today = new Date().toLocaleDateString(lang === 'en' ? 'en-GB' : 'it-IT', { day: 'numeric', month: 'long', year: 'numeric' })

  // ── copertina
  const full = ST.header === 'pieno'; const onBand = full ? '#FFFFFF' : BRAND, onBandSub = full ? GOLDSOFT : GOLD
  if (full) { d.setFillColor(...rgb(BRAND)); d.rect(0, 0, W, 470, 'F') }
  d.setFillColor(...rgb(GOLD)); d.rect(0, 470, W, 5, 'F')
  d.setFillColor(...rgb(full ? GOLDSOFT : BRAND)); d.circle(W / 2, 150, 44, 'F')
  d.setFont(SERIF, 'bold'); d.setFontSize(46); d.setTextColor(...rgb(full ? BRAND : '#FFFFFF')); ctr(d, company.name[0] ?? 'M', 166)
  d.setTextColor(...rgb(onBand)); d.setFont(SERIF, 'bold'); d.setFontSize(34)
  const nameLines = d.splitTextToSize(company.name.toUpperCase(), W - 120) as string[]
  nameLines.forEach((l, i) => ctr(d, l, 262 + i * 40, 2))
  d.setFont(SERIF, 'italic'); d.setFontSize(14); d.setTextColor(...rgb(onBandSub))
  ;(d.splitTextToSize(tagline, W - 160) as string[]).forEach((l, i) => ctr(d, l, 262 + nameLines.length * 40 + 8 + i * 18))
  d.setTextColor(...rgb(INK)); d.setFont(SERIF, 'bold'); d.setFontSize(26); ctr(d, tr.catalog, 540)
  d.setFont('helvetica', 'normal'); d.setFontSize(11); d.setTextColor(...rgb(MUTED))
  ctr(d, `${items.length} ${tr.products}  ·  ${brands.length} ${tr.brands}`, 566); ctr(d, `${tr.date} ${today}`, 584)
  d.setFontSize(10); ctr(d, showPrices ? tr.priceNote : tr.noPrice, 612)
  if (ST.contacts) { d.setDrawColor(...rgb(LINE)); d.line(M + 80, 668, W - M - 80, 668) }
  d.setFontSize(10); d.setTextColor(...rgb(INK))
  if (ST.contacts) [company.address, [company.phone, company.email].filter(Boolean).join('  ·  '), String((lang === 'en' && company.hours_en) || company.hours || '')].filter(Boolean).forEach((l, i) => ctr(d, l, 692 + i * 16))

  // ── pagina indice riservata (si compila a fine documento, quando le pagine sono note)
  if (ST.toc) d.addPage()
  const header = (page: number) => {
    d.setFont('helvetica', 'normal'); d.setFontSize(8); d.setTextColor(...rgb(MUTED))
    d.text(company.name, M, 26); d.text(tr.catalog, W - M, 26, { align: 'right' })
    d.setDrawColor(...rgb(GOLD)); d.setLineWidth(0.8); d.line(M, 32, W - M, 32)
    d.setDrawColor(...rgb(LINE)); d.setLineWidth(0.5); d.line(M, H - 34, W - M, H - 34)
    d.text(showPrices ? tr.priceNote : '', M, H - 22); d.text(`${tr.page} ${page}`, W - M, H - 22, { align: 'right' })
  }

  // ── schede
  const cols = 3, gap = 12, cw = (W - 2 * M - gap * (cols - 1)) / cols, ch = 190, top = 46, bottom = H - 44
  d.addPage(); let pageNo = d.getNumberOfPages(); header(pageNo)
  let y = top; const brandPage = new Map<string, number>()
  const imgs = await Promise.all(sorted.map(i => loadImage(i.image)))
  let col = 0, cont = false
  const contBar = (brand: string) => { d.setFillColor(...rgb(SOFT2)); d.roundedRect(M, y, W - 2 * M, 17, 3, 3, 'F'); d.setFont(SERIF, 'bold'); d.setFontSize(10.5); d.setTextColor(...rgb(BRAND)); d.text(`${brand} ${tr.cont}`, M + 10, y + 12); y += 23 }
  for (let n = 0; n < sorted.length; n++) {
    const it = sorted[n]; const newBrand = n === 0 || sorted[n - 1].brand !== it.brand
    if (newBrand) {
      if (col > 0) { y += ch + gap; col = 0 }
      if (y + 30 + ch > bottom) { d.addPage(); pageNo = d.getNumberOfPages(); header(pageNo); y = top }
      cont = false; brandPage.set(it.brand, pageNo)
      d.setFillColor(...rgb(BRAND)); d.roundedRect(M, y, W - 2 * M, 22, 3, 3, 'F')
      d.setFont(SERIF, 'bold'); d.setFontSize(14); d.setTextColor(255, 255, 255); d.text(it.brand, M + 10, y + 15.5)
      y += 30
    } else if (col === 0 && y + ch > bottom) { d.addPage(); pageNo = d.getNumberOfPages(); header(pageNo); y = top; cont = true }
    if (cont && !newBrand) { contBar(it.brand); cont = false }
    const x = M + col * (cw + gap)
    if (ST.border) { d.setDrawColor(...rgb(LINE)); d.setLineWidth(0.6); d.roundedRect(x, y, cw, ch, 4, 4, 'S') }
    d.setFillColor(...rgb(SOFT)); d.roundedRect(x + 1, y + 1, cw - 2, 112, 3, 3, 'F')
    const im = imgs[n]
    if (im) { const k = Math.min((cw - 20) / im.w, 100 / im.h); const w = im.w * k, h = im.h * k; d.addImage(im.data, 'JPEG', x + (cw - w) / 2, y + 7 + (100 - h) / 2, w, h) }
    d.setFont('helvetica', 'bold'); d.setFontSize(7); d.setTextColor(...rgb(GOLD)); d.text(it.category.toUpperCase().slice(0, 30), x + 8, y + 126)
    d.setFont('helvetica', 'bold'); d.setFontSize(9); d.setTextColor(...rgb(INK))
    const nl = fit(d, it.name, cw - 16, 3); nl.forEach((l, i) => d.text(l, x + 8, y + 138 + i * 10.5))
    d.setFont('helvetica', 'normal'); d.setFontSize(7.5); d.setTextColor(...rgb(MUTED)); if (ST.showFmt) d.text(fit(d, it.fmt, cw - 16, 1)[0] ?? '', x + 8, y + 138 + 3 * 10.5 + 1)
    d.setFontSize(7); d.text(it.code ? `${tr.code} ${it.code}` : '', x + 8, y + ch - 9)
    if (showPrices && it.price != null) {
      d.setFont('helvetica', 'bold'); d.setFontSize(10.5); d.setTextColor(...rgb(BRAND)); d.text(money(it.price, lang), x + cw - 8, y + ch - 9, { align: 'right' })
      if (it.oldPrice != null) { d.setFont('helvetica', 'normal'); d.setFontSize(7.5); d.setTextColor(...rgb(MUTED)); strike(d, money(it.oldPrice, lang), x + cw - 8, y + ch - 22) }
    }
    col++; if (col === cols) { col = 0; y += ch + gap; if (y + ch > bottom && n < sorted.length - 1 && sorted[n + 1].brand === it.brand) { d.addPage(); pageNo = d.getNumberOfPages(); header(pageNo); y = top; cont = true } }
  }

  // ── indice (pagina 2)
  if (ST.toc) {
  d.setPage(2); header(2)
  d.setFont(SERIF, 'bold'); d.setFontSize(26); d.setTextColor(...rgb(BRAND)); d.text(tr.index, M, 78)
  d.setDrawColor(...rgb(GOLD)); d.setLineWidth(1.2); d.line(M, 88, M + 48, 88)
  const perCol = Math.ceil(brands.length / 2), colW = (W - 2 * M - 28) / 2
  brands.forEach((b, i) => {
    const cx = M + Math.floor(i / perCol) * (colW + 28), cy = 118 + (i % perCol) * 24
    d.setFont('helvetica', 'normal'); d.setFontSize(10); d.setTextColor(...rgb(INK)); d.text(b, cx, cy)
    const pg = String(brandPage.get(b) ?? ''); const bw = d.getTextWidth(b), pw = d.getTextWidth(pg)
    d.setTextColor(...rgb(LINE)); d.text('.'.repeat(Math.max(0, Math.floor((colW - bw - pw - 10) / 2.6))), cx + bw + 4, cy)
    d.setTextColor(...rgb(BRAND)); d.setFont('helvetica', 'bold'); d.text(pg, cx + colW, cy, { align: 'right' })
  })
  }
  download(d, fileName)
}

/* ───────────────────────── Locandina ───────────────────────── */
export async function flyerPdf(items: PdfItem[], company: Company, lang: Lang, title: string, sub: string, fileName = 'locandina.pdf', pdf?: PdfSettings, theme?: Theme) {
  const { jsPDF } = await import('jspdf'); const tr = T[lang]; setStyle(pdf, theme)
  const d = new jsPDF({ unit: 'pt', format: 'a4' }); d.setProperties({ title: `${company.name} — ${title}` })
  const per = 6, cols = 2, gap = 12, cw = (W - 2 * M - gap) / cols, ch = 186, top = 184
  const imgs = await Promise.all(items.map(i => loadImage(i.image)))
  const pages = Math.max(1, Math.ceil(items.length / per))
  for (let p = 0; p < pages; p++) {
    if (p > 0) d.addPage()
    const full = ST.header === 'pieno'
    if (full) { d.setFillColor(...rgb(BRAND)); d.rect(0, 0, W, 150, 'F') }; d.setFillColor(...rgb(GOLD)); d.rect(0, 150, W, 4, 'F')
    d.setFont('helvetica', 'bold'); d.setFontSize(9); d.setTextColor(...rgb(full ? GOLDSOFT : GOLD)); ctr(d, company.name.toUpperCase(), 38, 2)
    d.setFont(SERIF, 'bold'); d.setFontSize(36); d.setTextColor(...rgb(full ? '#FFFFFF' : BRAND))
    ;(d.splitTextToSize(title, W - 100) as string[]).slice(0, 2).forEach((l, i) => ctr(d, l, 84 + i * 38))
    if (sub) { d.setFont(SERIF, 'italic'); d.setFontSize(14); d.setTextColor(...rgb(full ? GOLDSOFT : GOLD)); ctr(d, sub, 136) }
    items.slice(p * per, p * per + per).forEach((it, k) => {
      const x = M + (k % cols) * (cw + gap), y = top + Math.floor(k / cols) * (ch + gap), n = p * per + k
      if (ST.border) { d.setDrawColor(...rgb(LINE)); d.setLineWidth(0.8); d.roundedRect(x, y, cw, ch, 5, 5, 'S') }
      d.setFillColor(...rgb(SOFT)); d.roundedRect(x + 1, y + 1, cw - 2, 120, 4, 4, 'F')
      const im = imgs[n]; if (im) { const kk = Math.min((cw - 24) / im.w, 108 / im.h); const w = im.w * kk, h = im.h * kk; d.addImage(im.data, 'JPEG', x + (cw - w) / 2, y + 7 + (108 - h) / 2, w, h) }
      d.setFont('helvetica', 'bold'); d.setFontSize(7.5); d.setTextColor(...rgb(GOLD)); d.text(it.brand.toUpperCase().slice(0, 34), x + 10, y + 136)
      d.setFont('helvetica', 'bold'); d.setFontSize(10.5); d.setTextColor(...rgb(INK)); fit(d, it.name, cw - 20, 2).forEach((l, i) => d.text(l, x + 10, y + 150 + i * 12))
      d.setFont('helvetica', 'normal'); d.setFontSize(8); d.setTextColor(...rgb(MUTED)); if (ST.showFmt) d.text(fit(d, it.fmt, cw - 20, 1)[0] ?? '', x + 10, y + 178)
      if (it.price != null) {
        d.setFont(SERIF, 'bold'); d.setFontSize(20); d.setTextColor(...rgb(BRAND)); d.text(money(it.price, lang), x + cw - 10, y + ch - 12, { align: 'right' })
        if (it.oldPrice != null) { d.setFont('helvetica', 'normal'); d.setFontSize(9); d.setTextColor(...rgb(MUTED)); strike(d, money(it.oldPrice, lang), x + cw - 10, y + ch - 38) }
      }
    })
    d.setDrawColor(...rgb(LINE)); d.setLineWidth(0.5); d.line(M, H - 46, W - M, H - 46)
    d.setFont('helvetica', 'normal'); d.setFontSize(9); d.setTextColor(...rgb(INK))
    if (ST.contacts) ctr(d, [company.phone, company.email].filter(Boolean).join('  ·  '), H - 30); d.setFontSize(7.5); d.setTextColor(...rgb(MUTED)); ctr(d, `${tr.priceNote}  ${ST.contacts ? company.address : ''}`, H - 18)
  }
  download(d, fileName)
}
