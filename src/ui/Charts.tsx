import { useState, type PointerEvent } from 'react'
import { num, shortDate } from '../domain/format'

export interface Series { name: string; color: 'accent' | 'ink'; values: number[]; mark: 'line' | 'dots' }

const W = 358
const H = 210
const PAD = { l: 36, r: 46, t: 14, b: 24 }
const COLOR = { accent: 'var(--accent)', ink: 'var(--ink)' }

/** Graduations rondes couvrant les données */
export function ticks(min: number, max: number): number[] {
  const span = Math.max(max - min, 1)
  const raw = span / 3
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!
  const lo = Math.floor(min / step) * step
  const out = [lo]
  while (out.at(-1)! < max || out.length < 2) out.push(Math.round((out.at(-1)! + step) * 1000) / 1000)
  return out
}

/** Courbes sur un axe unique. Toucher ou glisser affiche les valeurs exactes. */
export function LineChart({ dates, series, unit, label, digits = 1 }: { dates: number[]; series: Series[]; unit: string; label: string; digits?: number }) {
  const [picked, setPicked] = useState<number | null>(null)
  const all = series.flatMap((s) => s.values)
  const ys = ticks(Math.min(...all), Math.max(...all))
  const [y0, y1] = [ys[0], ys.at(-1)!]
  const [x0, x1] = [dates[0], dates.at(-1)!]
  const x = (d: number) => (x1 === x0 ? (PAD.l + W - PAD.r) / 2 : PAD.l + ((d - x0) / (x1 - x0)) * (W - PAD.l - PAD.r))
  const y = (v: number) => H - PAD.b - ((v - y0) / (y1 - y0)) * (H - PAD.t - PAD.b)
  const at = picked !== null && picked < dates.length ? picked : dates.length - 1

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * W
    setPicked(dates.reduce((best, d, i) => (Math.abs(x(d) - px) < Math.abs(x(dates[best]) - px) ? i : best), 0))
  }

  return (
    <figure>
      <figcaption className="mb-1 flex flex-wrap items-baseline gap-x-4 text-sm" aria-live="polite">
        <span className="text-ink-2">{shortDate(dates[at])}</span>
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5">
            <svg width="14" height="8" aria-hidden="true">{s.mark === 'line' ? <path d="M0 4h14" stroke={COLOR[s.color]} strokeWidth="3" /> : <circle cx="7" cy="4" r="3.5" fill={COLOR[s.color]} />}</svg>
            <b className="digits">{num(s.values[at], digits)} {unit}</b><span className="text-ink-2">{s.name}</span>
          </span>
        ))}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y" role="img" aria-label={label} onPointerDown={pick} onPointerMove={pick}>
        {ys.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--ink-2)" className="digits">{num(t)}</text>
          </g>
        ))}
        <text x={x1 === x0 ? x(x0) : PAD.l} y={H - 6} textAnchor={x1 === x0 ? 'middle' : 'start'} fontSize="12" fill="var(--ink-2)">{shortDate(x0)}</text>
        {x1 !== x0 && <text x={W - PAD.r} y={H - 6} textAnchor="end" fontSize="12" fill="var(--ink-2)">{shortDate(x1)}</text>}
        {dates.length > 1 && <line x1={x(dates[at])} x2={x(dates[at])} y1={PAD.t} y2={H - PAD.b} stroke="var(--ink-2)" opacity={picked === null ? 0 : 0.6} />}
        {series.map((s) => (
          <g key={s.name}>
            {s.mark === 'line'
              ? <path d={s.values.map((v, i) => `${i ? 'L' : 'M'}${x(dates[i])} ${y(v)}`).join('')} fill="none" stroke={COLOR[s.color]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              : s.values.map((v, i) => <circle key={i} cx={x(dates[i])} cy={y(v)} r="2.5" fill={COLOR[s.color]} opacity="0.45" />)}
            <circle cx={x(dates[at])} cy={y(s.values[at])} r="4.5" fill={COLOR[s.color]} stroke="var(--surface)" strokeWidth="2" />
            {s.mark === 'line' && <text x={x(x1) + 9} y={y(s.values.at(-1)!) + 4} fontSize="13" fontWeight="700" fill="var(--ink)" className="digits">{num(s.values.at(-1)!, digits)}</text>}
          </g>
        ))}
      </svg>
      <details className="mt-1">
        <summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold text-ink-2">Voir les chiffres</summary>
        <table className="digits w-full text-sm">
          <thead><tr className="text-left text-ink-2"><th className="py-1 font-medium">Date</th>{series.map((s) => <th key={s.name} className="py-1 text-right font-medium">{s.name} ({unit})</th>)}</tr></thead>
          <tbody>{dates.map((d, i) => <tr key={d} className="border-t border-line"><td className="py-1.5">{shortDate(d)}</td>{series.map((s) => <td key={s.name} className="py-1.5 text-right">{num(s.values[i], digits)}</td>)}</tr>).reverse()}</tbody>
        </table>
      </details>
    </figure>
  )
}

/** Séances par semaine calendaire, avec le repère de 3. */
export function WeekBars({ data }: { data: { monday: string; count: number; label: string }[] }) {
  const max = Math.max(4, ...data.map((d) => d.count))
  const h = 120
  const slot = W / data.length
  const y = (n: number) => 16 + (h - 16) * (1 - n / max)
  return (
    <svg viewBox={`0 0 ${W} ${h + 22}`} className="w-full" role="img" aria-label={`Séances par semaine : ${data.map((d) => `${d.label}, ${d.count}`).join(' ; ')}`}>
      <line x1="0" x2={W} y1={h} y2={h} stroke="var(--line)" />
      {data.map((d, i) => {
        const cx = slot * (i + 0.5)
        const top = y(d.count)
        return (
          <g key={d.monday}>
            {d.count > 0 && <path d={`M${cx - 9} ${h}V${top + 4}q0-4 4-4h10q4 0 4 4V${h}z`} fill="var(--accent)" />}
            {d.count > 0 && <text x={cx} y={top - 5} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--ink)">{d.count}</text>}
            {(i % 3 === 2 || data.length < 5) && <text x={i === data.length - 1 ? W : cx} y={h + 17} textAnchor={i === data.length - 1 ? 'end' : 'middle'} fontSize="12" fill="var(--ink-2)">{d.label}</text>}
          </g>
        )
      })}
    </svg>
  )
}
