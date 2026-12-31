import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './icons'

/** Feuille modale en bas d'écran, à portée du pouce. */
export function Sheet({ title, onClose, children, tall }: { tall?: boolean; title: ReactNode; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    // Le clavier de l'iPhone recouvre le bas de l'écran : on laisse de quoi faire défiler jusqu'au bout.
    const vv = window.visualViewport
    const keyboard = () => d.style.setProperty('--kb', `${Math.max(0, innerHeight - vv!.height - vv!.offsetTop)}px`)
    vv?.addEventListener('resize', keyboard)
    return () => { document.body.style.overflow = overflow; vv?.removeEventListener('resize', keyboard) }
  }, [])
  return (
    <dialog ref={ref} className={`sheet ${tall ? 'tall' : ''}`} aria-label={typeof title === 'string' ? title : undefined}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="wide text-xl">{title}</h2>
        <button className="btn -mr-2 w-12 px-0 text-ink-2" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button>
      </div>
      {children}
    </dialog>
  )
}

export function Confirm(p: { title: string; text: string; action: string; onConfirm: () => void; onClose: () => void; cancel?: string }) {
  return (
    <Sheet title={p.title} onClose={p.onClose}>
      <p className="mb-5 text-ink-2">{p.text}</p>
      <div className="grid gap-2">
        <button className="btn min-h-14 bg-ink text-bg" onClick={p.onConfirm}>{p.action}</button>
        <button className="btn-line min-h-14" onClick={p.onClose}>{p.cancel ?? 'Annuler'}</button>
      </div>
    </Sheet>
  )
}
