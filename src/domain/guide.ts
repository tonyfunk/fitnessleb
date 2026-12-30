import { kg } from './format'
import type { Exercise, ExerciseLog } from './types'

/**
 * Repères de départ pour un homme d'environ 110 kg qui reprend après un long arrêt, avec 3-4 reps en réserve.
 * Volontairement prudents : ce sont des indications, jamais des charges préremplies.
 */
export interface Guide {
  /** Fourchette de départ en kg (par haltère le cas échéant) ; absente sans charge */
  start?: [number, number]
  /** Précision sur la charge, ou façon de débuter quand il n'y en a pas */
  note?: string
  tips: string[]
  avoid: string
}

export const GUIDES: Record<string, Guide> = {
  'presse-cuisses': {
    start: [60, 90], note: 'Poids des disques, sans compter le chariot. Sur une presse assise à plaques, commence plutôt vers 40-60 kg.',
    tips: ['Pieds à largeur de hanches, au milieu du plateau.', 'Descends en 2 à 3 s, tant que le bas du dos reste collé au dossier.', 'Pousse avec tout le pied, genoux dans l’axe des orteils.'],
    avoid: 'Verrouiller les genoux en haut ou décoller les fesses en bas.',
  },
  'developpe-couche-halteres': {
    start: [10, 16],
    tips: ['Pose les haltères sur les cuisses, puis aide-toi des genoux pour t’allonger.', 'Serre les omoplates, pieds bien au sol.', 'Coudes à environ 45° du buste, descends jusqu’au niveau de la poitrine.'],
    avoid: 'Écarter les coudes à 90° ou faire claquer les haltères en haut.',
  },
  'tirage-vertical': {
    start: [35, 50],
    tips: ['Cale bien les cuisses, buste à peine incliné vers l’arrière.', 'Commence par baisser les épaules, puis tire les coudes vers les côtes.', 'Amène la barre en haut de la poitrine et remonte en 2 à 3 s.'],
    avoid: 'Te balancer ou tirer la barre derrière la nuque.',
  },
  'leg-curl': {
    start: [20, 35],
    tips: ['Aligne tes genoux avec l’axe de rotation de la machine.', 'Le boudin se place juste au-dessus des talons.', 'Plie en soufflant, marque 1 s, reviens lentement.'],
    avoid: 'Décoller le bassin ou lâcher la charge au retour.',
  },
  gainage: {
    note: 'Commence par 20 s propres. Trop dur ? Pose les genoux au sol.',
    tips: ['Coudes sous les épaules, corps aligné de la tête aux talons.', 'Serre les fessiers et rentre légèrement le bassin.', 'Respire normalement, sans bloquer.'],
    avoid: 'Laisser le bas du dos se creuser : arrête la série dès que ça arrive.',
  },
  'goblet-squat': {
    start: [12, 20],
    tips: ['Tiens l’haltère à la verticale contre la poitrine.', 'Pieds un peu plus larges que les hanches, pointes légèrement ouvertes.', 'Descends entre tes genoux, buste droit, aussi bas que tu restes stable.'],
    avoid: 'Laisser les genoux rentrer ou les talons décoller.',
  },
  'souleve-terre-roumain': {
    start: [10, 16], note: 'Commence léger : la technique passe avant la charge.',
    tips: ['Genoux à peine fléchis, puis recule les fesses comme pour fermer une porte.', 'Haltères le long des cuisses, dos plat.', 'Arrête-toi quand l’arrière des cuisses tire, souvent sous les genoux.'],
    avoid: 'Arrondir le dos ou chercher à toucher le sol.',
  },
  'rowing-assis': {
    start: [30, 45],
    tips: ['Buste droit, genoux légèrement pliés.', 'Tire la poignée vers le nombril, coudes près du corps.', 'Serre les omoplates 1 s, puis tends les bras lentement.'],
    avoid: 'Tirer en te penchant en arrière.',
  },
  'developpe-epaules-machine': {
    start: [15, 30],
    tips: ['Règle le siège pour avoir les poignées à hauteur d’épaules.', 'Garde le dos contre le dossier et les abdos serrés.', 'Pousse sans verrouiller les coudes, redescends en 2 à 3 s.'],
    avoid: 'Cambrer pour finir la série ou hausser les épaules.',
  },
  'pallof-press': {
    start: [5, 10], note: 'La charge paraît légère, c’est normal : l’effort est de ne pas tourner.',
    tips: ['Place-toi de profil à la poulie, réglée à hauteur de poitrine.', 'Tends les bras devant toi, tiens 1 à 2 s, reviens.', 'Fais toutes les reps d’un côté, puis de l’autre.'],
    avoid: 'Laisser le buste ou le bassin pivoter vers la machine.',
  },
  'leg-extension': {
    start: [25, 40],
    tips: ['Genoux alignés avec l’axe de la machine, dos calé.', 'Monte en contrôlant, marque 1 s en haut.', 'Redescends en 3 s.'],
    avoid: 'Lancer la charge par à-coups.',
  },
  'pont-fessier': {
    note: 'Au poids du corps. Trop facile ? Marque 2 à 3 s en haut.',
    tips: ['Talons proches des fesses, pieds à plat.', 'Pousse dans les talons et serre les fessiers en haut.', 'Garde les côtes basses, sans cambrer.'],
    avoid: 'Monter trop haut avec le bas du dos.',
  },
  'extension-hanche-poulie': {
    start: [5, 10],
    tips: ['Tiens-toi au montant, buste légèrement penché.', 'Pousse la jambe vers l’arrière avec le fessier.', 'Reviens lentement, sans laisser la charge te tirer.'],
    avoid: 'Cambrer pour aller plus loin : le geste est court.',
  },
  'chest-press': {
    start: [25, 40],
    tips: ['Règle le siège pour avoir les poignées à mi-poitrine.', 'Omoplates serrées contre le dossier.', 'Pousse sans verrouiller, reviens en 2 à 3 s.'],
    avoid: 'Décoller les épaules du dossier en fin de poussée.',
  },
  'pec-deck': {
    start: [20, 35],
    tips: ['Mains à hauteur de poitrine, coudes légèrement pliés.', 'Rapproche les bras comme pour entourer un arbre.', 'Ouvre jusqu’à un étirement confortable, pas plus.'],
    avoid: 'Trop ouvrir à l’arrière : l’épaule n’aime pas ça.',
  },
  'pompes-inclinees': {
    note: 'Plus le support est haut, plus c’est facile. Commence sur un banc haut ou une barre à hauteur de hanches.',
    tips: ['Mains un peu plus larges que les épaules.', 'Corps gainé, d’un seul bloc.', 'Descends la poitrine vers le support, coudes à 45°.'],
    avoid: 'Laisser le bassin tomber.',
  },
  'tirage-prise-neutre': {
    start: [35, 50],
    tips: ['Paumes face à face, cuisses bien calées.', 'Baisse les épaules, puis tire les coudes vers les côtes.', 'Amène la poignée en haut de la poitrine et remonte lentement.'],
    avoid: 'Te balancer pour lancer la charge.',
  },
  'pullover-poulie': {
    start: [15, 25],
    tips: ['Debout, buste légèrement penché, bras presque tendus.', 'Amène la barre vers les cuisses avec le dos, pas avec les bras.', 'Remonte jusqu’à hauteur du front.'],
    avoid: 'Plier les coudes : ça devient un exercice de triceps.',
  },
  'rowing-buste-appuye': {
    start: [20, 35],
    tips: ['Poitrine posée sur l’appui pendant toute la série.', 'Tire les coudes vers l’arrière et serre les omoplates.', 'Tends les bras complètement en bas.'],
    avoid: 'Décoller la poitrine pour tirer plus lourd.',
  },
  'rowing-haltere': {
    start: [12, 18],
    tips: ['Un genou et une main sur le banc, dos plat.', 'Tire l’haltère vers la hanche, pas vers l’épaule.', 'Même nombre de reps de chaque côté.'],
    avoid: 'Tourner le buste pour monter la charge.',
  },
  'elevations-laterales': {
    start: [4, 8],
    tips: ['Coudes légèrement pliés, buste stable.', 'Monte jusqu’à l’horizontale, pas plus haut.', 'Redescends en 2 à 3 s.'],
    avoid: 'Prendre de l’élan ou hausser les épaules.',
  },
  'developpe-epaules-halteres': {
    start: [8, 12],
    tips: ['Dossier presque droit, pieds au sol.', 'Démarre haltères à hauteur d’oreilles, coudes un peu vers l’avant.', 'Pousse vers le haut sans cogner les haltères.'],
    avoid: 'Cambrer le bas du dos pour finir.',
  },
  'dead-bug': {
    note: 'Au poids du corps. Trop dur ? Bouge seulement les jambes, ou garde les genoux pliés.',
    tips: ['Plaque le bas du dos au sol.', 'Tends en même temps un bras et la jambe opposée.', 'Souffle en t’étirant, reviens lentement.'],
    avoid: 'Laisser le dos se décoller : réduis l’amplitude.',
  },
  'bird-dog': {
    note: 'Au poids du corps. Trop dur ? Tends seulement la jambe.',
    tips: ['Mains sous les épaules, genoux sous les hanches.', 'Tends un bras et la jambe opposée, sans dépasser l’horizontale.', 'Tiens 2 s avant de changer de côté.'],
    avoid: 'Laisser le bassin basculer sur le côté.',
  },
}

export function startText(ex: Exercise): string | null {
  const s = GUIDES[ex.id]?.start
  return s ? `${s[0]}-${s[1]} kg` : null
}

/** Repère affiché tant que l'exercice n'a pas de référence ; jamais prérempli. */
export function startOf(log: ExerciseLog, ex: Exercise): [number, number] | undefined {
  return log.suggestion.kind === 'première' && ex.weighted ? GUIDES[ex.id]?.start : undefined
}

export function suggestionText(weight: number | null, reps: number[], ex: Exercise): string {
  if (!ex.weighted) return `${reps.length} × ${reps[0]}${ex.unit === 's' ? ' s' : ''}`
  return weight === null ? (startText(ex) ? `env. ${startText(ex)}` : 'à choisir') : kg(weight)
}
