/** Reps en réserve, de 0 à 5 et plus. */
export function RirChips({ value, onPick }: { value: number | null; onPick: (n: number) => void }) {
  return (
    <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Reps en réserve">
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <button key={n} aria-pressed={value === n} onClick={() => onPick(n)}
          className={`flex min-h-14 items-center justify-center rounded-2xl text-xl font-bold transition-transform active:scale-95 ${value === n ? 'bg-accent text-on-accent' : 'border border-line bg-surface text-ink'}`}>{n === 5 ? '5+' : n}</button>
      ))}
    </div>
  )
}
