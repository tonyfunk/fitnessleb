import type { Equipment, Exercise } from './types'

const DEFAULT_STEP: Record<Equipment, number> = { machine: 5, haltères: 2, 'poids du corps': 0 }

type Extra = Partial<Pick<Exercise, 'unit' | 'volumeFactor' | 'hint'>>

function ex(
  id: string, name: string, equipment: Equipment, repMin: number, repMax: number,
  alternatives: string[], extra: Extra = {},
): Exercise {
  return {
    id, name, equipment, repMin, repMax, alternatives,
    unit: 'reps', volumeFactor: 1,
    weighted: equipment !== 'poids du corps',
    step: DEFAULT_STEP[equipment],
    restSec: 90,
    ...extra,
  }
}

const PAIR: Extra = { volumeFactor: 2, hint: 'par haltère' }
const SIDE: Extra = { volumeFactor: 2, hint: 'par côté' }

export const CATALOG: Exercise[] = [
  // Programme
  ex('presse-cuisses', 'Presse à cuisses', 'machine', 10, 12, ['goblet-squat', 'leg-extension', 'pont-fessier']),
  ex('developpe-couche-halteres', 'Développé couché haltères', 'haltères', 8, 12, ['chest-press', 'pec-deck', 'pompes-inclinees'], PAIR),
  ex('tirage-vertical', 'Tirage vertical', 'machine', 10, 12, ['tirage-prise-neutre', 'rowing-assis', 'pullover-poulie']),
  ex('leg-curl', 'Leg curl', 'machine', 12, 15, ['pont-fessier', 'souleve-terre-roumain']),
  ex('gainage', 'Gainage', 'poids du corps', 20, 40, ['dead-bug', 'bird-dog', 'pallof-press'], { unit: 's' }),
  ex('goblet-squat', 'Goblet squat', 'haltères', 10, 10, ['presse-cuisses', 'leg-extension', 'pont-fessier']),
  ex('souleve-terre-roumain', 'Soulevé de terre roumain haltères', 'haltères', 10, 10, ['leg-curl', 'pont-fessier', 'extension-hanche-poulie'], PAIR),
  ex('rowing-assis', 'Rowing assis', 'machine', 10, 12, ['rowing-buste-appuye', 'tirage-vertical', 'rowing-haltere']),
  ex('developpe-epaules-machine', 'Développé épaules machine', 'machine', 10, 10, ['elevations-laterales', 'developpe-epaules-halteres', 'chest-press']),
  ex('pallof-press', 'Pallof press', 'machine', 12, 12, ['dead-bug', 'bird-dog', 'gainage'], SIDE),
  // Remplaçants
  ex('leg-extension', 'Leg extension', 'machine', 12, 15, ['presse-cuisses', 'goblet-squat']),
  ex('pont-fessier', 'Pont fessier', 'poids du corps', 12, 15, ['leg-curl', 'extension-hanche-poulie']),
  ex('extension-hanche-poulie', 'Extension de hanche poulie', 'machine', 12, 15, ['pont-fessier', 'leg-curl'], SIDE),
  ex('chest-press', 'Développé machine (pectoraux)', 'machine', 10, 12, ['developpe-couche-halteres', 'pec-deck']),
  ex('pec-deck', 'Pec deck', 'machine', 12, 15, ['chest-press', 'developpe-couche-halteres']),
  ex('pompes-inclinees', 'Pompes inclinées', 'poids du corps', 8, 12, ['chest-press', 'pec-deck']),
  ex('tirage-prise-neutre', 'Tirage prise neutre', 'machine', 10, 12, ['tirage-vertical', 'rowing-assis']),
  ex('pullover-poulie', 'Pull-over poulie', 'machine', 12, 15, ['tirage-vertical', 'rowing-assis']),
  ex('rowing-buste-appuye', 'Rowing buste appuyé', 'machine', 10, 12, ['rowing-assis', 'tirage-vertical']),
  ex('rowing-haltere', 'Rowing haltère', 'haltères', 10, 12, ['rowing-assis', 'rowing-buste-appuye'], SIDE),
  ex('elevations-laterales', 'Élévations latérales', 'haltères', 12, 15, ['developpe-epaules-machine'], PAIR),
  ex('developpe-epaules-halteres', 'Développé épaules haltères', 'haltères', 8, 12, ['developpe-epaules-machine', 'elevations-laterales'], PAIR),
  ex('dead-bug', 'Dead bug', 'poids du corps', 8, 12, ['bird-dog', 'gainage'], { hint: 'par côté' }),
  ex('bird-dog', 'Bird dog', 'poids du corps', 8, 12, ['dead-bug', 'gainage'], { hint: 'par côté' }),
]
