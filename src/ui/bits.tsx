import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './icons'

export function CheckRow({ checked, onChange, title, text, plain }: { plain?: boolean; checked: boolean; onChange: (v: boolean) => void; title: string; text: string }) {
  return (
    <button role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)}
      className={`flex w-full items-center gap-3 py-3 text-left ${plain ? '' : 'card'}`}>
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-ink-2">{text}</span>
      </span>
      <span className={`flex size-12 items-center justify-center rounded-2xl border-2 ${checked ? 'border-accent bg-accent text-on-accent' : 'border-line text-line'}`}>
        <Icon name="check" size={26} width={3} />
      </span>
    </button>
  )
}

/** Zone de texte enregistrée à chaque frappe, sans perdre le curseur. */
export function NoteField({ value, onSave, label, autoFocus }: { value: string; onSave: (v: string) => unknown; label: string; autoFocus?: boolean }) {
  const [text, setText] = useState(value)
  const focused = useRef(false)
  useEffect(() => { if (!focused.current) setText(value) }, [value])
  return (
    <textarea className="field min-h-24" aria-label={label} placeholder={label} value={text} autoFocus={autoFocus} maxLength={2000}
      onFocus={() => { focused.current = true }} onBlur={() => { focused.current = false }}
      onChange={(e) => { setText(e.target.value); void onSave(e.target.value) }} />
  )
}

export function Header({ title, onBack, right }: { title: ReactNode; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="flex min-h-14 items-center gap-1 px-1">
      {onBack && <button className="btn -ml-2 w-12 px-0" onClick={onBack} aria-label="Retour"><Icon name="back" /></button>}
      <h1 className="wide flex-1 text-[26px] leading-tight">{title}</h1>
      {right}
    </header>
  )
}

export function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="card py-3">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="wide text-2xl">{value}{unit && <span className="ml-1 text-base font-medium text-ink-2">{unit}</span>}</p>
    </div>
  )
}

/** Charge en hausse ou record : surligné, jamais en couleur sur blanc. */
export const Up = ({ children }: { children: ReactNode }) => <b className="up"><Icon name="up" size={15} width={3.4} />{children}</b>
