import type { ReactNode } from 'react'
import { GUIDES, startText } from '../domain/guide'
import { targetRir } from '../domain/program'
import { MUSCLES } from '../domain/muscles'
import { num } from '../domain/format'
import type { Exercise } from '../domain/types'
import { Sheet } from './Sheet'

const src = (id: string, pose: number) => `./croquis/${id}-${pose}.webp`

/** Vignette : position d'effort, muscles en rouge. */
export function Thumb({ id, className }: { id: string; className: string }) {
  const m = MUSCLES[id]
  if (!m) return null
  return <img src={src(id, m.poses)} alt="" draggable={false} className={`sketch shrink-0 object-contain ${className}`} />
}

export function SketchSheet({ ex, week, onClose }: { ex: Exercise; week: number; onClose: () => void }) {
  const m = MUSCLES[ex.id]
  const g = GUIDES[ex.id]
  if (!m) return null
  return (
    <Sheet title={ex.name} onClose={onClose}>
      <div className={`grid gap-2 ${m.poses === 2 ? 'grid-cols-2' : ''}`}>
        {Array.from({ length: m.poses }, (_, i) => (
          <figure key={i}>
            <img src={src(ex.id, i + 1)} alt={`${ex.name}, ${m.poses === 1 ? 'position à tenir' : i ? 'arrivée' : 'départ'}`} className={`sketch mx-auto w-full object-contain ${m.poses === 1 ? 'max-w-72' : ''}`} />
            <figcaption className="mt-1 text-center text-sm font-semibold text-ink-2">{m.poses === 1 ? 'À tenir' : i ? 'Arrivée' : 'Départ'}</figcaption>
          </figure>
        ))}
      </div>
      <dl className="mt-4 grid gap-2">
        <Row color="#e83028" label="Muscles principaux">{m.main.join(', ')}</Row>
        {m.secondary.length > 0 && <Row color="#faa096" label="En renfort">{m.secondary.join(', ')}</Row>}
      </dl>
      {g && (
        <>
          <section className="mt-4 rounded-xl bg-bg p-3">
            <h3 className="font-bold">Pour débuter</h3>
            {g.start && (
              <>
                <p><span className="wide text-2xl">{startText(ex)}</span>{ex.hint === 'par haltère' && <span className="text-ink-2"> par haltère</span>}</p>
                <p className="mt-1 text-sm">
                  Fais une série légère à la moitié, puis {ex.repMin} reps en bas du repère. 5 reps ou plus en réserve : ajoute {num(ex.step)} kg.
                  Moins de {targetRir(week).label.split('-')[0]} : enlève {num(ex.step)} kg.
                </p>
              </>
            )}
            {g.note && <p className="mt-1 text-sm text-ink-2">{g.note}</p>}
            {ex.equipment === 'machine' && <p className="mt-1 text-sm text-ink-2">Les machines varient beaucoup d'une salle à l'autre : fie-toi à tes reps en réserve.</p>}
          </section>
          <h3 className="mt-4 font-bold">Bien faire</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 marker:text-accent">{g.tips.map((t) => <li key={t}>{t}</li>)}</ul>
          <h3 className="mt-3 font-bold">À éviter</h3>
          <p className="mt-1">{g.avoid}</p>
        </>
      )}
      <button className="btn-main mt-4" onClick={onClose}>OK</button>
    </Sheet>
  )
}

function Row({ color, label, children }: { color: string; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-1 size-4 shrink-0 rounded" style={{ background: color }} />
      <div><dt className="text-sm text-ink-2">{label}</dt><dd className="font-semibold">{children}</dd></div>
    </div>
  )
}
