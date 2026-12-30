import Dexie, { type EntityTable, type Table } from 'dexie'
import { CATALOG } from '../domain/catalog'
import type { Daily, Exercise, Session, SessionExercise, Settings, WorkoutSet } from '../domain/types'

export const DEFAULT_SETTINGS: Settings = {
  id: 'app', cycle: 1, theme: 'clair', sound: true, vibration: true,
  timer: null, lastExportAt: null, backupReminderFrom: 0,
}

export class AppDB extends Dexie {
  sessions!: EntityTable<Session, 'id'>
  sessionExercises!: EntityTable<SessionExercise, 'id'>
  sets!: EntityTable<WorkoutSet, 'id'>
  exercises!: Table<Exercise, string>
  daily!: Table<Daily, string>
  settings!: Table<Settings, string>

  constructor(name = 'carnet-muscu') {
    // « strict » : une écriture n'est confirmée qu'une fois sur le disque.
    super(name, { chromeTransactionDurability: 'strict' })
    this.version(1).stores({
      sessions: '++id, status, startedAt',
      sessionExercises: '++id, sessionId, exerciseId',
      sets: '++id, sessionId, sessionExerciseId',
      exercises: 'id',
      daily: 'date',
      settings: 'id',
    })
    this.on('ready', () => seed(this))
  }
}

/** Ajoute ce qui manque sans jamais écraser les réglages existants. */
export async function seed(target: AppDB): Promise<void> {
  await target.transaction('rw', target.exercises, target.settings, async () => {
    const known = new Set(await target.exercises.toCollection().primaryKeys())
    await target.exercises.bulkAdd(CATALOG.filter((e) => !known.has(e.id)))
    if (!(await target.settings.get('app'))) await target.settings.add(DEFAULT_SETTINGS)
  })
}

export const db = new AppDB()
