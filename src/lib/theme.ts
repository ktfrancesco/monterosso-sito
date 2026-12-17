/* Tema del sito: genera i colori (chiaro e scuro) da colore principale + secondario.
   Il tema "bosco" è quello di base nel CSS: per lui non si inietta nulla. */
import type { PdfSettings, Theme } from './types'

export const DEFAULT_THEME: Theme = { preset: 'bosco', brand: '#1F4D3A', gold: '#B87333', mode: 'auto' }
export const DEFAULT_PDF: PdfSettings = { colors: 'sito', font: 'times', header: 'pieno', border: true, showFmt: true, contacts: true, toc: true }
export const PRESETS: { id: string; name: string; brand: string; gold: string }[] = [
  { id: 'bosco', name: 'Bosco e rame', brand: '#1F4D3A', gold: '#B87333' },
  { id: 'borgogna', name: 'Borgogna e oro', brand: '#6B1F2E', gold: '#B8914A' },
  { id: 'notte', name: 'Blu notte e ambra', brand: '#1E3A5F', gold: '#C08A2E' },
  { id: 'antracite', name: 'Antracite e rame', brand: '#2F343B', gold: '#C27C2C' },
]

const hexOk = (h: unknown): h is string => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h)
export const normTheme = (t: Partial<Theme> | undefined | null): Theme => ({
  preset: t?.preset || DEFAULT_THEME.preset, brand: hexOk(t?.brand) ? t!.brand! : DEFAULT_THEME.brand, gold: hexOk(t?.gold) ? t!.gold! : DEFAULT_THEME.gold,
  mode: t?.mode === 'light' || t?.mode === 'dark' ? t.mode : 'auto',
})
export const normPdf = (p: Partial<PdfSettings> | undefined | null): PdfSettings => ({
  colors: p?.colors === 'classico' || p?.colors === 'bn' ? p.colors : 'sito', font: p?.font === 'helvetica' ? 'helvetica' : 'times',
  header: p?.header === 'chiaro' ? 'chiaro' : 'pieno', border: p?.border !== false, showFmt: p?.showFmt !== false, contacts: p?.contacts !== false, toc: p?.toc !== false,
})

type RGB = [number, number, number]
const toRgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const toHex = (c: RGB) => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
export const mix = (a: string, b: string, k: number) => { const x = toRgb(a), y = toRgb(b); return toHex([0, 1, 2].map(i => x[i] * (1 - k) + y[i] * k) as RGB) }
const lum = (h: string) => { const [r, g, b] = toRgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const inkOn = (bg: string) => (lum(bg) > 0.42 ? '#14110F' : '#FFFFFF')
function hsl(h: string): [number, number, number] {
  const [r, g, b] = toRgb(h).map(v => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  if (!d) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1)); const hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [(hh * 60 + 360) % 360, s, l]
}
function fromHsl(h: number, s: number, l: number) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return toHex([(r + m) * 255, (g + m) * 255, (b + m) * 255])
}
/** schiarisce un colore per lo sfondo scuro, mantenendone la tinta */
const lift = (hex: string, l = 0.62) => { const [h, s] = hsl(hex); return fromHsl(h, Math.min(s, 0.6), Math.max(hsl(hex)[2], l)) }

export function themeVars(t: Theme) {
  const [h] = hsl(t.brand)
  const light = { '--brand': t.brand, '--brand-ink': inkOn(t.brand), '--gold': t.gold, '--gold-soft': mix(t.gold, '#FFFFFF', 0.62) }
  const dbrand = lift(t.brand), dgold = lift(t.gold, 0.6)
  const dark = {
    '--bg': fromHsl(h, 0.16, 0.075), '--surface': fromHsl(h, 0.15, 0.105), '--surface2': fromHsl(h, 0.14, 0.145), '--ink': fromHsl(h, 0.2, 0.92), '--muted': fromHsl(h, 0.1, 0.66), '--line': fromHsl(h, 0.12, 0.22),
    '--brand': dbrand, '--brand-ink': inkOn(dbrand), '--gold': dgold, '--gold-soft': mix(dgold, fromHsl(h, 0.16, 0.075), 0.72),
  }
  return { light, dark }
}
const decl = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(';')

/** Applica il tema alla pagina (stile iniettato + attributo data-theme) e lo ricorda nel browser:
 *  lo script in index.html lo rimette al primo istante del caricamento successivo, così non si vedono i colori di base. */
export function applyTheme(t: Theme) {
  const root = document.documentElement; let el = document.getElementById('ms-theme') as HTMLStyleElement | null
  let css = ''
  if (!(t.preset === 'bosco' && t.brand.toUpperCase() === DEFAULT_THEME.brand && t.gold.toUpperCase() === DEFAULT_THEME.gold)) {
    const v = themeVars(t)
    // "html:root" è più specifico del CSS di base: vince qualunque sia l'ordine dei fogli di stile
    css = `html:root{${decl(v.light)}}@media (prefers-color-scheme:dark){html:root:not([data-theme="light"]){${decl(v.dark)}}}html:root[data-theme="dark"]{${decl(v.dark)}}`
  }
  if (css) { if (!el) { el = document.createElement('style'); el.id = 'ms-theme'; document.head.appendChild(el) } el.textContent = css } else el?.remove()
  if (t.mode === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t.mode)
  try { localStorage.setItem('ms-theme-css', css); localStorage.setItem('ms-theme-mode', t.mode) } catch { /* ignora */ }
}

/** Colori del PDF: "sito" segue il tema, "classico" è verde/rame fisso, "bn" è sobrio (poco inchiostro). */
export function pdfColors(p: PdfSettings, t: Theme) {
  const base = p.colors === 'bn' ? { brand: '#222222', gold: '#666666' } : p.colors === 'classico' ? { brand: DEFAULT_THEME.brand, gold: DEFAULT_THEME.gold } : { brand: t.brand, gold: t.gold }
  return { ...base, goldSoft: mix(base.gold, '#FFFFFF', 0.62), soft: mix(base.brand, '#FFFFFF', 0.95), soft2: mix(base.brand, '#FFFFFF', 0.9) }
}
