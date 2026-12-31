import type { Daily, Exercise, Session, SessionExercise, Settings, WorkoutSet } from './types'

export const BACKUP_APP = 'carnet-muscu'
export const BACKUP_VERSION = 1

export interface BackupData {
  sessions: Session[]
  sessionExercises: SessionExercise[]
  sets: WorkoutSet[]
  exercises: Exercise[]
  daily: Daily[]
  settings: Settings[]
}
export interface Backup { app: string; version: number; exportedAt: string; data: BackupData }

type Check = (v: unknown) => boolean
const isNum: Check = (v) => typeof v === 'number' && Number.isFinite(v)
const isId: Check = (v) => Number.isInteger(v) && (v as number) > 0
const isStr: Check = (v) => typeof v === 'string'
const isBool: Check = (v) => typeof v === 'boolean'
const maybe = (c: Check): Check => (v) => v === null || c(v)
const oneOf = (...xs: unknown[]): Check => (v) => xs.includes(v)
const listOf = (c: Check): Check => (v) => Array.isArray(v) && v.every(c)
const shape = (o: Record<string, Check>): Check => (v) =>
  typeof v === 'object' && v !== null && Object.entries(o).every(([k, c]) => c((v as Record<string, unknown>)[k]))

const suggestion = shape({ kind: isStr, weight: maybe(isNum), reps: listOf(isNum), reason: isStr })

const TABLES: Record<keyof BackupData, Check> = {
  sessions: shape({
    id: isId, cycle: isId, number: isId, type: oneOf('A', 'B', 'C'), week: isId, status: oneOf('en cours', 'terminée'),
    startedAt: isNum, endedAt: maybe(isNum), warmupDone: isBool, cardioDone: isBool, note: isStr,
  }),
  sessionExercises: shape({
    id: isId, sessionId: isId, exerciseId: isStr, order: isNum, status: oneOf('prévu', 'passé', 'remplacé', 'douleur'),
    pain: isBool, suggestion, note: isStr,
  }),
  sets: shape({
    id: isId, sessionId: isId, sessionExerciseId: isId, index: isNum, weight: maybe(isNum), reps: maybe(isNum),
    rir: maybe(isNum), done: isBool, doneAt: maybe(isNum),
  }),
  exercises: shape({
    id: isStr, name: isStr, equipment: isStr, unit: oneOf('reps', 's'), weighted: isBool, repMin: isNum, repMax: isNum,
    step: isNum, restSec: isNum, volumeFactor: isNum, alternatives: listOf(isStr),
  }),
  daily: shape({
    date: (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v),
    weight: maybe(isNum), steps: maybe(isNum), protein: maybe(isNum), sleep: maybe(isNum),
  }),
  settings: shape({ id: oneOf('app'), cycle: isId, theme: oneOf('clair', 'sombre', 'auto'), sound: isBool, vibration: isBool }),
}

/** Vérifie entièrement un fichier avant qu'on touche à la base. Lève une erreur lisible sinon. */
export function parseBackup(text: string): Backup {
  let raw: Backup
  try { raw = JSON.parse(text) } catch { throw new Error("Ce fichier n'est pas un JSON lisible.") }
  if (raw?.app !== BACKUP_APP || typeof raw.data !== 'object' || raw.data === null) throw new Error("Ce fichier n'est pas une sauvegarde de cette app.")
  if (raw.version !== BACKUP_VERSION) throw new Error(`Version de sauvegarde non prise en charge (${raw.version}).`)
  for (const [name, check] of Object.entries(TABLES)) {
    const rows: unknown = raw.data[name as keyof BackupData]
    if (!Array.isArray(rows)) throw new Error(`Sauvegarde incomplète : « ${name} » manque.`)
    const bad = rows.findIndex((r) => !check(r))
    if (bad >= 0) throw new Error(`Sauvegarde abîmée : « ${name} », ligne ${bad + 1}.`)
    const key = name === 'daily' ? 'date' : 'id'
    if (new Set(rows.map((r) => r[key])).size !== rows.length) throw new Error(`Sauvegarde abîmée : doublons dans « ${name} ».`)
  }
  const { sessions, sessionExercises, sets, exercises } = raw.data
  const sIds = new Set(sessions.map((s) => s.id))
  const eIds = new Map(sessionExercises.map((e) => [e.id, e.sessionId]))
  const exIds = new Set(exercises.map((e) => e.id))
  if (sessionExercises.some((e) => !sIds.has(e.sessionId) || !exIds.has(e.exerciseId)) || sets.some((s) => eIds.get(s.sessionExerciseId) !== s.sessionId)) {
    throw new Error('Sauvegarde abîmée : des séries ne correspondent à aucune séance.')
  }
  if (sessions.filter((s) => s.status === 'en cours').length > 1) throw new Error('Sauvegarde abîmée : plusieurs séances en cours.')
  return raw
}
