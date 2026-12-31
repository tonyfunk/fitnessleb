import { BACKUP_APP, BACKUP_VERSION, type Backup } from '../domain/backup'
import { foodCsv, toCsv } from '../domain/csv'
import { dayKey } from '../domain/format'
import { loadSessions, updateSettings } from './actions'
import { DEFAULT_SETTINGS, db, seed } from './db'

export async function createBackup(now = Date.now()): Promise<Backup> {
  return db.transaction('r', db.tables, async () => ({
    app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date(now).toISOString(),
    data: {
      sessions: await db.sessions.toArray(),
      sessionExercises: await db.sessionExercises.toArray(),
      sets: await db.sets.toArray(),
      exercises: await db.exercises.toArray(),
      daily: await db.daily.toArray(),
      settings: await db.settings.toArray(),
      foods: await db.foods.toArray(),
      meals: await db.meals.toArray(),
      foodLog: await db.foodLog.toArray(),
    },
  }))
}

/** Remplace tout, ou rien : la moindre erreur annule la transaction entière. */
export async function restoreBackup({ data }: Backup): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()))
    await db.sessions.bulkAdd(data.sessions)
    await db.sessionExercises.bulkAdd(data.sessionExercises)
    await db.sets.bulkAdd(data.sets)
    await db.exercises.bulkAdd(data.exercises)
    await db.daily.bulkAdd(data.daily)
    await db.foods.bulkAdd(data.foods)
    await db.meals.bulkAdd(data.meals)
    await db.foodLog.bulkAdd(data.foodLog)
    if (data.settings[0]) await db.settings.add({ ...DEFAULT_SETTINGS, ...data.settings[0], timer: null })
    await seed(db)
  })
}

/** Feuille de partage si possible (iPhone : « Enregistrer dans Fichiers »), sinon téléchargement. Faux si annulé. */
async function saveFile(name: string, type: string, content: string): Promise<boolean> {
  const file = new File([content], name, { type })
  const touch = matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}

export async function exportJson(): Promise<boolean> {
  const ok = await saveFile(`antraine-${dayKey(Date.now())}.json`, 'application/json', JSON.stringify(await createBackup(), null, 1))
  if (ok) {
    const count = await db.sessions.where({ status: 'terminée' }).count()
    await updateSettings({ lastExportAt: Date.now(), backupReminderFrom: count })
  }
  return ok
}

export async function exportCsv(): Promise<boolean> {
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
  return saveFile(`seances-${dayKey(Date.now())}.csv`, 'text/csv', toCsv(await loadSessions(), exercises))
}

export const exportFoodCsv = async () => saveFile(`alimentation-${dayKey(Date.now())}.csv`, 'text/csv', foodCsv(await db.foodLog.toArray()))
