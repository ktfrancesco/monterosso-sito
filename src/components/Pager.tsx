import { useApp } from '../lib/app'

export const SIZES = [12, 24, 48]
export function Pager({ page, size, total, onPage, onSize }: { page: number; size: number; total: number; onPage: (p: number) => void; onSize: (n: number) => void }) {
  const { t } = useApp()
  if (!total) return null
  const pages = Math.max(1, Math.ceil(total / size)); const a = (page - 1) * size + 1; const b = Math.min(total, page * size)
  if (total <= SIZES[0]) return <p className="count" style={{ marginTop: 14 }}>{t('cat.results', { n: total })}</p>
  const nums: (number | '…')[] = []
  for (let i = 1; i <= pages; i++) { if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…') }
  return (
    <nav className="pager" aria-label="Paginazione">
      <span className="count">{t('pager.of', { a, b, n: total })}</span>
      <span className="pgs">
        <button disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={t('pager.prev')}>‹</button>
        {nums.map((n, i) => n === '…' ? <span className="dots" key={'d' + i}>…</span> : <button key={n} aria-current={n === page ? 'page' : undefined} aria-label={t('pager.page', { p: n, t: pages })} onClick={() => onPage(n)}>{n}</button>)}
        <button disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={t('pager.next')}>›</button>
      </span>
      <label className="count">{t('cat.perPage')}<select value={size} onChange={e => onSize(+e.target.value)}>{SIZES.map(n => <option key={n} value={n}>{n}</option>)}</select></label>
    </nav>
  )
}
