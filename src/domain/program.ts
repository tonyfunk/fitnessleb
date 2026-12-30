import type { SessionType } from './types'

export const TOTAL_WEEKS = 12
export const SESSIONS_PER_WEEK = 3
export const TOTAL_SESSIONS = TOTAL_WEEKS * SESSIONS_PER_WEEK
export const DELOAD_WEEK = 10

export const TEMPLATES: Record<SessionType, { exerciseId: string; sets: number }[]> = {
  A: [
    { exerciseId: 'presse-cuisses', sets: 3 },
    { exerciseId: 'developpe-couche-halteres', sets: 3 },
    { exerciseId: 'tirage-vertical', sets: 3 },
    { exerciseId: 'leg-curl', sets: 2 },
    { exerciseId: 'gainage', sets: 3 },
  ],
  B: [
    { exerciseId: 'goblet-squat', sets: 3 },
    { exerciseId: 'souleve-terre-roumain', sets: 3 },
    { exerciseId: 'rowing-assis', sets: 3 },
    { exerciseId: 'developpe-epaules-machine', sets: 3 },
    { exerciseId: 'pallof-press', sets: 2 },
  ],
}

/** Alternance stricte : séance 1 = A, 2 = B, 3 = A, 4 = B… */
export function sessionType(number: number): SessionType {
  return number % 2 === 1 ? 'A' : 'B'
}

/** La semaine avance toutes les 3 séances, jamais selon le calendrier. */
export function weekOf(number: number): number {
  return Math.min(TOTAL_WEEKS, Math.ceil(number / SESSIONS_PER_WEEK))
}

/**
 * Numéro de la prochaine séance du cycle. On part du plus grand numéro terminé (et non du
 * nombre de séances) : supprimer une vieille séance ne casse donc pas l'alternance.
 * Renvoie 37 quand le cycle est fini.
 */
export function nextNumber(finishedNumbers: number[]): number {
  return finishedNumbers.reduce((max, n) => Math.max(max, n), 0) + 1
}

/** Nombre de séries pour l'exercice en position `position` (0 = premier). */
export function setCount(week: number, position: number, baseSets: number): number {
  if (week <= 2 || week === DELOAD_WEEK) return 2
  if (week === 9 || week === 11 || week === 12) return baseSets + (position < 3 ? 1 : 0)
  return baseSets
}

export function targetRir(week: number): { label: string; prefill: number } {
  return week <= 2 ? { label: '3-4', prefill: 3 } : { label: '2', prefill: 2 }
}

export function phaseLabel(week: number): string {
  if (week <= 2) return 'Reprise en douceur'
  if (week <= 8) return 'Séries complètes'
  if (week === DELOAD_WEEK) return 'Semaine allégée'
  return 'Volume augmenté'
}
