/** A et B alternent ; C est une séance express, choisie à la main */
export type SessionType = 'A' | 'B' | 'C'
export type Unit = 'reps' | 's'
export type Equipment = 'machine' | 'haltères' | 'poids du corps'

export interface Exercise {
  id: string
  name: string
  equipment: Equipment
  unit: Unit
  /** false : aucun poids à saisir (gainage…) */
  weighted: boolean
  repMin: number
  repMax: number
  /** Plus petit palier de charge disponible, en kg */
  step: number
  restSec: number
  /** Multiplicateur de volume : 2 pour deux haltères ou deux côtés */
  volumeFactor: number
  /** Précision affichée à côté des reps ou du poids */
  hint?: string
  alternatives: string[]
}

export type SessionStatus = 'en cours' | 'terminée'

export interface Session {
  id?: number
  cycle: number
  /** 1 à 36 dans le cycle */
  number: number
  type: SessionType
  week: number
  status: SessionStatus
  startedAt: number
  endedAt: number | null
  warmupDone: boolean
  cardioDone: boolean
  note: string
}

export type ExerciseStatus = 'prévu' | 'passé' | 'remplacé' | 'douleur'

export type SuggestionKind = 'première' | 'hausse' | 'maintien' | 'reprise' | 'allégée' | 'douleur'

export interface Suggestion {
  kind: SuggestionKind
  weight: number | null
  /** Reps (ou secondes) préremplies, par série */
  reps: number[]
  reason: string
}

export interface SessionExercise {
  id?: number
  sessionId: number
  exerciseId: string
  order: number
  status: ExerciseStatus
  /** Une douleur reste enregistrée même si l'exercice est remplacé */
  pain: boolean
  suggestion: Suggestion
  note: string
}

export interface WorkoutSet {
  id?: number
  sessionId: number
  sessionExerciseId: number
  index: number
  weight: number | null
  reps: number | null
  rir: number | null
  done: boolean
  doneAt: number | null
}

export interface Daily {
  /** AAAA-MM-JJ, date locale */
  date: string
  weight: number | null
  steps: number | null
  protein: number | null
  sleep: number | null
}

export interface RestTimer {
  endsAt: number
  setId: number
  label: string
}

export interface Settings {
  id: 'app'
  cycle: number
  theme: 'clair' | 'sombre' | 'auto'
  sound: boolean
  vibration: boolean
  timer: RestTimer | null
  /** null : pas d'objectif */
  kcalTarget: number | null
  /** Clés des aliments favoris */
  favorites: string[]
  lastExportAt: number | null
  /** Nombre de séances terminées lors du dernier export ou du dernier report du rappel */
  backupReminderFrom: number
}

/** Un exercice d'une séance avec ses séries */
export interface ExerciseLog extends SessionExercise {
  sets: WorkoutSet[]
}

export interface SessionLog extends Session {
  exercises: ExerciseLog[]
}
