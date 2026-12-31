import { nextSetLabel } from '../domain/timer'
import { nextNumber, nextType, setCount, targetRir, TEMPLATES, TOTAL_SESSIONS, weekOf } from '../domain/program'
import { performancesOf, suggest } from '../domain/progression'
import { effectiveEnd } from '../domain/stats'
import type { Exercise, Session, SessionLog, SessionType, Settings, Suggestion, WorkoutSet, Daily } from '../domain/types'
import { DEFAULT_SETTINGS, db, seed } from './db'

const workout = [db.sessions, db.sessionExercises, db.sets, db.exercises, db.settings]

export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await db.settings.get('app')) }
}

export const updateSettings = (patch: Partial<Settings>) => db.settings.update('app', patch)

/** Charge toutes les séances avec leurs exercices et séries, triées par date. */
export async function loadSessions(): Promise<SessionLog[]> {
  return db.transaction('r', db.sessions, db.sessionExercises, db.sets, async () => {
    const [sessions, exercises, sets] = await Promise.all([
      db.sessions.toArray(), db.sessionExercises.toArray(), db.sets.toArray(),
    ])
    return assemble(sessions, exercises, sets)
  })
}

export async function loadSession(id: number): Promise<SessionLog | null> {
  return db.transaction('r', db.sessions, db.sessionExercises, db.sets, async () => {
    const session = await db.sessions.get(id)
    if (!session) return null
    const [exercises, sets] = await Promise.all([
      db.sessionExercises.where({ sessionId: id }).toArray(),
      db.sets.where({ sessionId: id }).toArray(),
    ])
    return assemble([session], exercises, sets)[0]
  })
}

function assemble(sessions: Session[], exercises: Omit<SessionLog['exercises'][number], 'sets'>[], sets: WorkoutSet[]): SessionLog[] {
  const setsBy = Map.groupBy(sets, (s) => s.sessionExerciseId)
  const exBy = Map.groupBy(exercises, (e) => e.sessionId)
  return sessions
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((s) => ({
      ...s,
      exercises: (exBy.get(s.id!) ?? [])
        .sort((a, b) => a.order - b.order)
        .map((e) => ({ ...e, sets: (setsBy.get(e.id!) ?? []).sort((a, b) => a.index - b.index) })),
    }))
}

export function upcoming(sessions: SessionLog[], cycle: number) {
  const finished = sessions.filter((s) => s.cycle === cycle && s.status === 'terminée')
  const number = nextNumber(finished.map((s) => s.number))
  return { number, finished: number > TOTAL_SESSIONS, type: nextType(finished), week: weekOf(number) }
}

export interface PlannedExercise { exercise: Exercise; sets: number; suggestion: Suggestion }

/** Contenu et charges proposées pour la séance `number`, de type `type`. */
export function planSession(number: number, type: SessionType, sessions: SessionLog[], exercises: Map<string, Exercise>, now: number): PlannedExercise[] {
  const week = weekOf(number)
  return TEMPLATES[type].map(({ exerciseId, sets: base }, i) => {
    const exercise = exercises.get(exerciseId)!
    const sets = setCount(type, week, i, base)
    return { exercise, sets, suggestion: suggestFor(exercise, sessions, week, sets, now) }
  })
}

function suggestFor(exercise: Exercise, sessions: SessionLog[], week: number, sets: number, now: number) {
  return suggest({
    exercise, week, sets, now,
    history: performancesOf(exercise.id, sessions),
    sessionDates: sessions.filter((s) => s.status === 'terminée').map((s) => s.startedAt),
  })
}

async function exerciseMap() {
  return new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
}

async function addExercise(sessionId: number, order: number, exercise: Exercise, week: number, sets: number, suggestion: Suggestion) {
  const id = await db.sessionExercises.add({
    sessionId, exerciseId: exercise.id, order, status: 'prévu', pain: false, suggestion, note: '',
  })
  await db.sets.bulkAdd(
    suggestion.reps.slice(0, sets).map((reps, index) => ({
      sessionId, sessionExerciseId: id!, index, weight: suggestion.weight, reps,
      rir: exercise.unit === 's' ? null : targetRir(week).prefill,
      done: false, doneAt: null,
    })),
  )
  return id!
}

/** Démarre la prochaine séance, du type prévu ou choisi, ou renvoie celle déjà en cours. */
export async function startSession(now = Date.now(), chosen?: SessionType): Promise<number> {
  return db.transaction('rw', workout, async () => {
    const running = await db.sessions.where({ status: 'en cours' }).first()
    if (running) return running.id!
    const { cycle } = await getSettings()
    const sessions = await loadSessions()
    const next = upcoming(sessions, cycle)
    if (next.finished) throw new Error('Le programme est terminé : lance un nouveau cycle.')
    const type = chosen ?? next.type
    const id = await db.sessions.add({
      cycle, number: next.number, type, week: next.week, status: 'en cours',
      startedAt: now, endedAt: null, warmupDone: false, cardioDone: false, note: '',
    })
    for (const [i, p] of planSession(next.number, type, sessions, await exerciseMap(), now).entries()) {
      await addExercise(id!, i, p.exercise, next.week, p.sets, p.suggestion)
    }
    return id!
  })
}

export async function finishSession(id: number, now = Date.now()): Promise<void> {
  await db.transaction('rw', workout, async () => {
    const s = await loadSession(id)
    if (!s || s.status === 'terminée') return
    await db.sessions.update(id, { status: 'terminée', endedAt: effectiveEnd(s, now) })
    await updateSettings({ timer: null })
  })
}

export async function deleteSession(id: number): Promise<void> {
  await db.transaction('rw', workout, async () => {
    const s = await db.sessions.get(id)
    await db.sets.where({ sessionId: id }).delete()
    await db.sessionExercises.where({ sessionId: id }).delete()
    await db.sessions.delete(id)
    if (s?.status === 'en cours') await updateSettings({ timer: null })
  })
}

export const updateSession = (id: number, patch: Partial<Pick<Session, 'warmupDone' | 'cardioDone' | 'note'>>) =>
  db.sessions.update(id, patch)

export const updateExerciseNote = (id: number, note: string) => db.sessionExercises.update(id, { note })

/** Écrit une valeur sur une série et, pour le poids, sur les séries suivantes désignées. */
export async function setValue(ids: number[], field: 'weight' | 'reps' | 'rir', value: number | null): Promise<void> {
  await db.sets.where('id').anyOf(ids).modify({ [field]: value })
}

/** Séries suivantes non cochées qui avaient la même charge : elles suivent la modification. */
export function followers(sets: WorkoutSet[], set: WorkoutSet): number[] {
  return sets.filter((s) => s.index > set.index && !s.done && s.weight === set.weight).map((s) => s.id!)
}

/** Incrément relatif, calculé en base : des appuis rapides ne se marchent pas dessus. */
export async function nudge(ids: number[], field: 'weight' | 'reps', delta: number): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const first = await db.sets.get(ids[0])
    if (!first) return
    const max = field === 'weight' ? 999 : 600
    const value = Math.min(max, Math.max(0, Math.round(((first[field] ?? 0) + delta) * 100) / 100))
    await setValue(ids, field, value)
  })
}

/** Coche ou décoche. `startRest` est faux quand on corrige l'historique. */
export async function toggleSet(id: number, startRest: boolean, now = Date.now()): Promise<void> {
  await db.transaction('rw', workout, async () => {
    const set = await db.sets.get(id)
    if (!set) return
    const done = !set.done
    // En corrigeant une séance passée, on garde une date de validation cohérente avec elle.
    const session = await db.sessions.get(set.sessionId)
    const doneAt = done ? (startRest ? now : session?.endedAt ?? now) : null
    await db.sets.update(id, { done, doneAt })
    if (!startRest) return
    const { timer } = await getSettings()
    if (!done) {
      if (timer?.setId === id) await updateSettings({ timer: null })
      return
    }
    const log = (await loadSession(set.sessionId))!
    const label = nextSetLabel(log, await exerciseMap())
    const se = await db.sessionExercises.get(set.sessionExerciseId)
    const exercise = await db.exercises.get(se!.exerciseId)
    await updateSettings({ timer: label ? { endsAt: now + exercise!.restSec * 1000, setId: id, label } : null })
  })
}

export async function shiftTimer(seconds: number): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const { timer } = await getSettings()
    if (timer) await updateSettings({ timer: { ...timer, endsAt: timer.endsAt + seconds * 1000 } })
  })
}

export async function addSet(sessionExerciseId: number): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const sets = await db.sets.where({ sessionExerciseId }).sortBy('index')
    const last = sets.at(-1)
    if (!last) return
    const { id: _id, ...copy } = last
    await db.sets.add({ ...copy, index: last.index + 1, done: false, doneAt: null })
  })
}

/** Supprime une série ; un exercice en garde toujours au moins une. */
export async function removeSet(id: number): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const set = await db.sets.get(id)
    if (!set) return
    if ((await db.sets.where({ sessionExerciseId: set.sessionExerciseId }).count()) > 1) await db.sets.delete(id)
  })
}

export const skipExercise = (id: number) => db.sessionExercises.update(id, { status: 'passé' })

export const reportPain = (id: number) => db.sessionExercises.update(id, { status: 'douleur', pain: true })

/** Annule « passé » ou « douleur ». */
export const resumeExercise = (id: number) => db.sessionExercises.update(id, { status: 'prévu', pain: false })

export async function replaceExercise(id: number, exerciseId: string, now = Date.now()): Promise<number | undefined> {
  return db.transaction('rw', workout, async () => {
    const old = await db.sessionExercises.get(id)
    const exercise = await db.exercises.get(exerciseId)
    if (!old || !exercise || old.status === 'remplacé') return
    const session = (await db.sessions.get(old.sessionId))!
    const oldSets = await db.sets.where({ sessionExerciseId: id }).toArray()
    const count = Math.max(1, oldSets.filter((s) => !s.done).length)
    await db.sessionExercises.where({ sessionId: old.sessionId }).filter((e) => e.order > old.order).modify((e) => { e.order += 1 })
    await db.sessionExercises.update(id, { status: 'remplacé' })
    // Uniquement le passé de cette séance, pour qu'une correction d'historique reste cohérente.
    const at = session.status === 'en cours' ? now : session.startedAt
    const past = (await loadSessions()).filter((s) => s.startedAt < session.startedAt)
    const suggestion = suggestFor(exercise, past, session.week, count, at)
    return addExercise(old.sessionId, old.order + 1, exercise, session.week, count, suggestion)
  })
}

/** Retire un remplaçant sans série validée et réactive l'exercice d'origine. */
export async function undoReplace(id: number): Promise<void> {
  await db.transaction('rw', workout, async () => {
    const e = await db.sessionExercises.get(id)
    if (!e) return
    const list = await db.sessionExercises.where({ sessionId: e.sessionId }).sortBy('order')
    const next = list[list.findIndex((x) => x.id === id) + 1]
    if (next) {
      if (await db.sets.where({ sessionExerciseId: next.id! }).filter((s) => s.done).count()) return
      await db.sets.where({ sessionExerciseId: next.id! }).delete()
      await db.sessionExercises.delete(next.id!)
    }
    await db.sessionExercises.update(id, { status: e.pain ? 'douleur' : 'prévu' })
  })
}

export async function setDaily(date: string, patch: Partial<Omit<Daily, 'date'>>): Promise<void> {
  await db.transaction('rw', db.daily, async () => {
    const old = (await db.daily.get(date)) ?? { date, weight: null, steps: null, protein: null, sleep: null }
    await db.daily.put({ ...old, ...patch })
  })
}

export async function newCycle(): Promise<void> {
  await db.transaction('rw', db.settings, async () => updateSettings({ cycle: (await getSettings()).cycle + 1 }))
}

export async function resetAll(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()))
    await seed(db)
  })
}
