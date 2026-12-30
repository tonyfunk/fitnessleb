/** Muscles sollicités, dans l'ordre d'importance. Les croquis sont dans public/croquis/<id>-1.webp et -2.webp. */
export interface Muscles { main: string[]; secondary: string[]; poses: 1 | 2 }

const m = (main: string[], secondary: string[], poses: 1 | 2 = 2): Muscles => ({ main, secondary, poses })

export const MUSCLES: Record<string, Muscles> = {
  'presse-cuisses': m(['Quadriceps'], ['Fessiers', 'Ischio-jambiers']),
  'developpe-couche-halteres': m(['Pectoraux'], ['Triceps', "Avant de l'épaule"]),
  'tirage-vertical': m(['Grand dorsal'], ['Milieu du dos', 'Biceps']),
  'leg-curl': m(['Ischio-jambiers'], ['Mollets']),
  gainage: m(['Abdominaux', 'Obliques'], ['Fessiers', 'Épaules'], 1),
  'goblet-squat': m(['Quadriceps'], ['Fessiers', 'Abdominaux']),
  'souleve-terre-roumain': m(['Ischio-jambiers', 'Fessiers'], ['Bas du dos']),
  'rowing-assis': m(['Grand dorsal', 'Milieu du dos'], ['Biceps']),
  'developpe-epaules-machine': m(['Épaules'], ['Triceps']),
  'pallof-press': m(['Abdominaux', 'Obliques'], ['Épaules']),
  'leg-extension': m(['Quadriceps'], []),
  'pont-fessier': m(['Fessiers'], ['Ischio-jambiers']),
  'extension-hanche-poulie': m(['Fessiers'], ['Ischio-jambiers']),
  'chest-press': m(['Pectoraux'], ['Triceps', "Avant de l'épaule"]),
  'pec-deck': m(['Pectoraux'], ["Avant de l'épaule"]),
  'pompes-inclinees': m(['Pectoraux'], ['Triceps', "Avant de l'épaule"]),
  'tirage-prise-neutre': m(['Grand dorsal'], ['Milieu du dos', 'Biceps']),
  'pullover-poulie': m(['Grand dorsal'], ['Triceps']),
  'rowing-buste-appuye': m(['Grand dorsal', 'Milieu du dos'], ["Arrière de l'épaule", 'Biceps']),
  'rowing-haltere': m(['Grand dorsal', 'Milieu du dos'], ["Arrière de l'épaule", 'Biceps']),
  'elevations-laterales': m(['Épaules'], ['Trapèzes']),
  'developpe-epaules-halteres': m(['Épaules'], ['Triceps']),
  'dead-bug': m(['Abdominaux'], ['Fléchisseurs de hanche']),
  'bird-dog': m(['Bas du dos', 'Fessiers'], ['Abdominaux', 'Épaules']),
}
