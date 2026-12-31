import { useMemo } from 'react'
import { setCount, TOTAL_WEEKS } from '../domain/program'

const RADIUS: Record<number, number> = { 2: 60, 3: 78, 4: 96 }
/** Rayon de chaque semaine : suit le nombre de séries d'un exercice principal. */
const WEEKS = Array.from({ length: TOTAL_WEEKS }, (_, i) => RADIUS[setCount('A', i + 1, 0, 3)])

function part(from: number, to: number, r: number, gap: number, hole: number): string {
  const [a, b] = [from, to].map((w) => (w * 30 - 90) * (Math.PI / 180))
  // Retrait constant de chaque côté : les rainures restent parallèles.
  const pt = (radius: number, angle: number, side: number) => {
    const t = angle + Math.asin(gap / radius) * side
    return `${(100 + radius * Math.cos(t)).toFixed(2)} ${(100 + radius * Math.sin(t)).toFixed(2)}`
  }
  const large = to - from > 6 ? 1 : 0
  return `M${pt(hole, a, 1)}L${pt(r, a, 1)}A${r} ${r} 0 ${large} 1 ${pt(r, b, -1)}L${pt(hole, b, -1)}A${hole} ${hole} 0 ${large} 0 ${pt(hole, a, 1)}Z`
}

/** Le disque : une part par semaine. `done` semaines pleines, les autres en `rest`. */
export function Disc({ size, done = TOTAL_WEEKS, fill = 'currentColor', rest = 'currentColor', className }: { size: number; done?: number; fill?: string; rest?: string; className?: string }) {
  const paths = useMemo(() => WEEKS.map((r, i) => part(i, i + 1, r, 3.2, 30)), [])
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden="true" className={className}>
      {paths.map((d, i) => { const c = i < done ? fill : rest; return <path key={i} d={d} fill={c} stroke={c} strokeWidth="3" strokeLinejoin="round" /> })}
    </svg>
  )
}

/** Version simplifiée pour les petites tailles : une part par phase du programme. */
export const SMALL = [part(0, 2, 60, 7, 32), part(2, 8, 78, 7, 32), part(8, 9, 96, 7, 32), part(9, 10, 60, 7, 32), part(10, 12, 96, 7, 32)]

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <svg width="30" height="30" viewBox="0 0 200 200" aria-hidden="true"><path d={SMALL.join('')} fill="currentColor" /></svg>
      <span className="wide text-[26px] leading-none">antraîne</span>
    </span>
  )
}
