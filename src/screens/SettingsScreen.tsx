import { useEffect, useState, type ReactNode } from 'react'
import { resetAll, updateSettings } from '../db/actions'
import { exportCsv, exportFoodCsv, exportJson, restoreBackup } from '../db/backup'
import { db } from '../db/db'
import { parseBackup, type Backup } from '../domain/backup'
import { clock, kg, longDate, num } from '../domain/format'
import { TEMPLATES } from '../domain/program'
import type { Exercise, Settings } from '../domain/types'
import { Header } from '../ui/bits'
import { askPersistence, beep, unlockAudio, vibrate } from '../ui/device'
import { go, useExercises, useSettings } from '../ui/hooks'
import { NumberPad } from '../ui/NumberPad'
import { Confirm, Sheet } from '../ui/Sheet'

const PROGRAM = [...TEMPLATES.A, ...TEMPLATES.B].map((t) => t.exerciseId)

export function SettingsScreen() {
  const settings = useSettings()
  const exercises = useExercises()
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const [incoming, setIncoming] = useState<Backup | null>(null)
  const [message, setMessage] = useState('')
  const [target, setTarget] = useState(false)
  const [reset, setReset] = useState<0 | 1 | 2>(0)
  useEffect(() => { void askPersistence().then(setPersisted) }, [])
  if (!settings || !exercises?.size) return null

  const ex = editing ? exercises.get(editing) : undefined
  const listed = [...exercises.values()].filter((e) => all || PROGRAM.includes(e.id)).sort((a, b) => rank(a) - rank(b))

  const read = async (file?: File) => {
    if (!file) return
    setMessage('')
    try { setIncoming(parseBackup(await file.text())) } catch (e) { setMessage(`Import refusé. ${(e as Error).message} Tes données actuelles sont intactes.`) }
  }

  return (
    <div className="pt-[env(safe-area-inset-top)] pb-8">
      <Header title="Réglages" onBack={() => go('/')} />
      <div className="grid gap-2">
        <Section title="Sauvegarde">
          <p className="mb-3 text-sm text-ink-2">
            Dernier export : {settings.lastExportAt ? longDate(settings.lastExportAt) : 'aucun'}.<br />
            Stockage protégé par le navigateur : {persisted === null ? 'non géré' : persisted ? 'oui' : 'pas encore, installe l’app sur l’écran d’accueil'}.
          </p>
          <div className="grid gap-2">
            <button className="btn-main" onClick={async () => { if (await exportJson()) setMessage('Sauvegarde exportée.') }}>Exporter tout (JSON)</button>
            <button className="btn-soft" onClick={() => exportCsv()}>Exporter les séances (CSV)</button>
            <button className="btn-soft" onClick={() => exportFoodCsv()}>Exporter l'alimentation (CSV)</button>
            <label className="btn-line cursor-pointer focus-within:outline-3 focus-within:outline-accent">Importer une sauvegarde
              <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = '' }} />
            </label>
          </div>
          <p role="status" className="mt-2 text-sm font-semibold empty:hidden">{message}</p>
        </Section>

        <Section title="Alimentation">
          <button className="btn-line min-h-14 w-full justify-between" onClick={() => setTarget(true)}>Objectif par jour<b className="digits">{settings.kcalTarget ? `${num(settings.kcalTarget)} kcal` : 'aucun'}</b></button>
        </Section>

        <Section title="Repos et paliers de charge">
          <ul className="divide-y divide-line">
            {listed.map((e) => (
              <li key={e.id}>
                <button className="flex min-h-14 w-full items-center justify-between gap-3 text-left" onClick={() => setEditing(e.id)}>
                  <span>{e.name}</span>
                  <span className="digits shrink-0 text-right text-sm text-ink-2"><b className="text-ink">{clock(e.restSec)}</b>{e.weighted && <><br />+{kg(e.step)}</>}</span>
                </button>
              </li>
            ))}
          </ul>
          {!all && <button className="btn w-full text-ink-2" onClick={() => setAll(true)}>Afficher les remplaçants</button>}
        </Section>

        <Section title="Fin du repos">
          <Toggle label="Son" value={settings.sound} onChange={(sound) => { void updateSettings({ sound }); if (sound) { unlockAudio(); setTimeout(beep, 100) } }} />
          {'vibrate' in navigator
            ? <Toggle label="Vibration" value={settings.vibration} onChange={(vibration) => { void updateSettings({ vibration }); if (vibration) vibrate() }} />
            : <p className="text-sm text-ink-2">Ce navigateur ne propose pas la vibration.</p>}
        </Section>

        <Section title="Apparence">
          <div className="grid grid-cols-3 gap-1.5">
            {(['clair', 'sombre', 'auto'] satisfies Settings['theme'][]).map((t) => (
              <button key={t} aria-pressed={settings.theme === t} className={`btn capitalize ${settings.theme === t ? 'bg-ink text-bg' : 'bg-bg'}`} onClick={() => updateSettings({ theme: t })}>{t}</button>
            ))}
          </div>
        </Section>

        <Section title="Crédits">
          <p className="text-sm text-ink-2">
            Polices : Anybody et Archivo, licence SIL OFL. Croquis : Bryl Lim (Workout Guide), en partie d'après Everkinetic, licence{' '}
            <a className="font-semibold text-ink underline" href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>.
            Recolorés et recadrés, muscles ajoutés en rouge.
          </p>
          <p className="mt-2 text-sm text-ink-2">
            Aliments : <a className="font-semibold text-ink underline" href="https://doi.org/10.5281/zenodo.17550133" target="_blank" rel="noreferrer">table Ciqual 2025</a>, Anses, licence{' '}
            <a className="font-semibold text-ink underline" href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noreferrer">CC BY 4.0</a>. Valeurs arrondies, certains noms raccourcis, portions usuelles ajoutées par l'app.
          </p>
        </Section>

        <Section title="Réinitialisation">
          <p className="mb-3 text-sm text-ink-2">Efface les séances, le journal et les réglages de ce téléphone.</p>
          <button className="btn-line w-full" onClick={() => setReset(1)}>Tout effacer…</button>
        </Section>
      </div>

      {target && (
        <Sheet title="Objectif par jour" onClose={() => setTarget(false)}>
          <p className="mb-3 text-ink-2">Laisse vide pour ne pas afficher d'objectif.</p>
          <NumberPad value={settings.kcalTarget} unit="kcal" step={50} decimal={false} max={9999} fallback={2500} onDone={() => setTarget(false)}
            onChange={(v) => { void updateSettings({ kcalTarget: v || null }) }} />
        </Sheet>
      )}
      {ex && <ExerciseSettings key={ex.id} ex={ex} onClose={() => setEditing(null)} />}
      {incoming && (
        <Confirm title="Remplacer tes données ?" action="Remplacer par la sauvegarde"
          text={`Sauvegarde du ${longDate(Date.parse(incoming.exportedAt))} : ${incoming.data.sessions.length} séances et ${incoming.data.daily.length} jours de suivi. Tout ce qui est actuellement dans l'app sera remplacé.`}
          onConfirm={async () => {
            setIncoming(null)
            try { await restoreBackup(incoming); setMessage('Sauvegarde restaurée.') } catch (e) { setMessage(`Import annulé, tes données actuelles sont intactes. ${(e as Error).message}`) }
          }} onClose={() => setIncoming(null)} />
      )}
      {reset === 1 && <Confirm title="Tout effacer ?" text="Pense à exporter une sauvegarde avant : sans elle, rien ne pourra être récupéré." action="Continuer" onConfirm={() => setReset(2)} onClose={() => setReset(0)} />}
      {reset === 2 && <Confirm key="2" title="Dernière confirmation" text="Toutes tes données vont être effacées définitivement de ce téléphone." action="Effacer définitivement" cancel="Garder mes données"
        onConfirm={async () => { await resetAll(); setReset(0); go('/', true) }} onClose={() => setReset(0)} />}
    </div>
  )
}

const rank = (e: Exercise) => (PROGRAM.includes(e.id) ? PROGRAM.indexOf(e.id) : 99)

function ExerciseSettings({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  const [step, setStep] = useState(false)
  const rest = (d: number) => db.exercises.update(ex.id, { restSec: Math.min(600, Math.max(15, ex.restSec + d)) })
  return (
    <Sheet title={ex.name} onClose={onClose}>
      {step ? (
        <NumberPad value={ex.step} unit="kg" step={0.5} decimal max={50} onDone={onClose}
          onChange={(v) => { if (v) void db.exercises.update(ex.id, { step: v }) }} />
      ) : (
        <>
          <p className="mb-2 font-semibold">Repos après une série</p>
          <div className="grid grid-cols-[72px_1fr_72px] items-center gap-2">
            <button className="btn-soft min-h-14 px-0" onClick={() => rest(-15)}>−15 s</button>
            <output className="wide digits text-center text-4xl">{clock(ex.restSec)}</output>
            <button className="btn-soft min-h-14 px-0" onClick={() => rest(15)}>+15 s</button>
          </div>
          {ex.weighted && <button className="btn-line mt-4 min-h-14 w-full justify-between" onClick={() => setStep(true)}>Palier de charge{ex.hint === 'par haltère' ? ' par haltère' : ''}<b className="digits">{kg(ex.step)}</b></button>}
          <button className="btn-main mt-3" onClick={onClose}>OK</button>
        </>
      )}
    </Sheet>
  )
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="card"><h2 className="mb-2 font-bold">{title}</h2>{children}</section>
)

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={value} className="flex min-h-13 w-full items-center justify-between" onClick={() => onChange(!value)}>
      {label}
      <span className={`flex h-8 w-14 items-center rounded-full p-1 transition-colors ${value ? 'bg-accent' : 'bg-ink-2/40'}`}><span className={`size-6 rounded-full bg-white transition-transform ${value ? 'translate-x-6' : ''}`} /></span>
    </button>
  )
}
