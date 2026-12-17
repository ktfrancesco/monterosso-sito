import { useCallback, useEffect, useState, type ReactNode } from 'react'

/** Carica dati asincroni con stato di caricamento/errore e possibilità di ricaricare. */
export function useLoad<T>(fn: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null); const [error, setError] = useState('')
  const load = useCallback(async () => { try { setData(await fn()); setError('') } catch (e) { setError((e as Error).message || 'Errore') } }, [fn])
  useEffect(() => { load() }, [load])
  return { data, error, reload: load }
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])
  return <div className="modal" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className="box" role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: 760, width: '100%' }}><h3 style={{ fontSize: 26, margin: '0 0 12px' }}>{title}</h3>{children}</div></div>
}

/** Conferma in pagina (nessun confirm() del browser). */
export function Confirm({ text, ok, onYes, onNo }: { text: string; ok: string; onYes: () => void; onNo: () => void }) {
  return <Modal title="Conferma" onClose={onNo}><p>{text}</p><p style={{ display: 'flex', gap: 8 }}><button className="btn" onClick={onYes}>{ok}</button><button className="btn sec" onClick={onNo}>Annulla</button></p></Modal>
}

export const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')))
export const fmtDate = (iso: string) => new Date(iso).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })

/** Ridimensiona una foto (lato massimo 900 px) e la converte in WebP: leggera e uniforme. */
export async function resizeImage(file: File, max = 900): Promise<Blob> {
  const bmp = await createImageBitmap(file); const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const blob: Blob | null = await new Promise(r => c.toBlob(r, 'image/webp', 0.85))
  if (!blob) throw new Error('Conversione non riuscita')
  return blob
}
