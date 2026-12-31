import { addDays } from './format'

/** Portion usuelle : libellé au singulier et poids comestible en grammes */
export type Portion = [label: string, grams: number]

export interface Food {
  /** « c13005 » pour Ciqual, « u4 » pour un aliment créé à la main */
  key: string
  name: string
  /** Pour 100 g (ou 100 ml) */
  kcal: number
  protein: number | null
  drink: boolean
  portions: Portion[]
}

/** Aliment créé à la main, d'après une étiquette */
export interface CustomFood { id?: number; name: string; kcal: number; protein: number | null; drink: boolean; portion: Portion | null }

/** Ce qui a été mangé. Les valeurs sont copiées : corriger un aliment ne réécrit pas le passé. */
export interface FoodItem {
  food: string
  name: string
  kcal: number
  protein: number | null
  drink: boolean
  qty: number
  /** null : quantité en grammes ou millilitres */
  portion: Portion | null
}
export interface FoodEntry extends FoodItem { id?: number; date: string; at: number }
export interface Meal { id?: number; name: string; items: FoodItem[] }

export type CiqualRow = [code: number, name: string, kcal: number, protein: number | null, drink: 0 | 1]

interface Common { name: string; also?: string; portions?: Portion[] }

/** Aliments courants : nom court, autres mots de recherche, portions usuelles. */
export const COMMON: Record<number, Common> = {
  22010: { name: 'Œuf dur', also: 'oeufs', portions: [['œuf', 50]] },
  22000: { name: 'Œuf cru', portions: [['œuf', 50]] },
  22001: { name: 'Blanc d’œuf cru', portions: [['blanc', 33]] },
  36018: { name: 'Blanc de poulet, grillé ou poêlé', also: 'filet escalope', portions: [['filet', 130]] },
  36017: { name: 'Blanc de poulet, cru', also: 'filet escalope', portions: [['filet', 150]] },
  36306: { name: 'Escalope de dinde, grillée ou poêlée', portions: [['escalope', 120]] },
  6251: { name: 'Steak haché 5 %, cuit', also: 'boeuf viande hache', portions: [['steak', 100]] },
  6211: { name: 'Bavette de bœuf, grillée', also: 'steak viande' },
  28203: { name: 'Filet mignon de porc, cuit' },
  28900: { name: 'Jambon cuit, supérieur', also: 'blanc', portions: [['tranche', 45]] },
  26229: { name: 'Saumon, grillé ou poêlé', portions: [['pavé', 125]] },
  26037: { name: 'Saumon fumé', portions: [['tranche', 35]] },
  26039: { name: 'Thon au naturel, égoutté', also: 'boite conserve', portions: [['boîte', 100]] },
  26023: { name: 'Cabillaud, au four', also: 'poisson', portions: [['pavé', 130]] },
  10007: { name: 'Crevettes, cuites' },
  20904: { name: 'Tofu nature' },
  9104: { name: 'Riz blanc, cuit', portions: [['assiette', 200]] },
  9100: { name: 'Riz blanc, cru' },
  9103: { name: 'Riz complet, cuit', portions: [['assiette', 200]] },
  9811: { name: 'Pâtes, cuites', also: 'spaghetti penne', portions: [['assiette', 250]] },
  9871: { name: 'Pâtes complètes, cuites', portions: [['assiette', 250]] },
  4003: { name: 'Pommes de terre, à l’eau', also: 'patate', portions: [['pomme de terre', 120]] },
  4102: { name: 'Patate douce, cuite', portions: [['patate', 150]] },
  4032: { name: 'Frites', portions: [['portion', 120]] },
  9341: { name: 'Quinoa, cuit', portions: [['assiette', 200]] },
  20360: { name: 'Lentilles, cuites', portions: [['assiette', 200]] },
  20507: { name: 'Pois chiches, cuits' },
  20503: { name: 'Haricots rouges, cuits' },
  32140: { name: 'Flocons d’avoine', also: 'porridge', portions: [['bol', 50]] },
  32004: { name: 'Muesli', also: 'cereales granola', portions: [['bol', 50]] },
  7001: { name: 'Baguette, pain blanc', portions: [['tranche', 25], ['demi-baguette', 125]] },
  7110: { name: 'Pain complet', portions: [['tranche', 35]] },
  7111: { name: 'Pain de mie complet', also: 'toast', portions: [['tranche', 30]] },
  7200: { name: 'Pain de mie blanc', also: 'toast', portions: [['tranche', 30]] },
  13005: { name: 'Banane', portions: [['banane', 120]] },
  13039: { name: 'Pomme', portions: [['pomme', 150]] },
  13034: { name: 'Orange', portions: [['orange', 160]] },
  13024: { name: 'Clémentine', also: 'mandarine', portions: [['clémentine', 60]] },
  13021: { name: 'Kiwi', portions: [['kiwi', 75]] },
  13037: { name: 'Poire', portions: [['poire', 150]] },
  13014: { name: 'Fraises', portions: [['fraise', 12]] },
  13395: { name: 'Raisin' },
  13025: { name: 'Mangue', portions: [['mangue', 200]] },
  13002: { name: 'Ananas', portions: [['tranche', 80]] },
  13004: { name: 'Avocat', portions: [['avocat', 140], ['demi-avocat', 70]] },
  20276: { name: 'Tomate', portions: [['tomate', 120]] },
  20019: { name: 'Concombre' },
  20009: { name: 'Carotte, crue', portions: [['carotte', 100]] },
  20351: { name: 'Brocoli, cuit' },
  20030: { name: 'Haricots verts, cuits' },
  20021: { name: 'Courgette, cuite' },
  25604: { name: 'Salade verte, sans sauce', also: 'laitue', portions: [['assiette', 60]] },
  19644: { name: 'Fromage blanc 0 %', portions: [['pot', 100], ['bol', 200]] },
  19646: { name: 'Fromage blanc 3 %', portions: [['pot', 100], ['bol', 200]] },
  19593: { name: 'Yaourt nature', also: 'yogourt', portions: [['pot', 125]] },
  19860: { name: 'Yaourt à la grecque', also: 'grec', portions: [['pot', 125]] },
  19663: { name: 'Petit-suisse 0 %', portions: [['petit-suisse', 60]] },
  12115: { name: 'Emmental', also: 'gruyere fromage' },
  12110: { name: 'Comté', also: 'fromage', portions: [['morceau', 30]] },
  19590: { name: 'Mozzarella', also: 'fromage', portions: [['boule', 125]] },
  12001: { name: 'Camembert', also: 'fromage', portions: [['part', 30]] },
  12066: { name: 'Feta', also: 'fromage' },
  16400: { name: 'Beurre', portions: [['noix', 10]] },
  17270: { name: 'Huile d’olive', portions: [['cuillère à soupe', 10], ['cuillère à café', 4]] },
  11054: { name: 'Mayonnaise', portions: [['cuillère à soupe', 15]] },
  11008: { name: 'Ketchup', portions: [['cuillère à soupe', 15]] },
  15000: { name: 'Amandes', portions: [['poignée', 30]] },
  15005: { name: 'Noix', portions: [['noix', 5], ['poignée', 30]] },
  15019: { name: 'Noix de cajou', portions: [['poignée', 30]] },
  15002: { name: 'Cacahuètes salées', portions: [['poignée', 30]] },
  15202: { name: 'Beurre de cacahuète', also: 'cacahouete peanut', portions: [['cuillère à soupe', 15]] },
  31074: { name: 'Chocolat noir 70 %', portions: [['carré', 10]] },
  31004: { name: 'Chocolat au lait', portions: [['carré', 5]] },
  31032: { name: 'Pâte à tartiner', also: 'nutella', portions: [['cuillère à soupe', 15]] },
  31024: { name: 'Confiture', portions: [['cuillère à soupe', 15]] },
  31008: { name: 'Miel', portions: [['cuillère à café', 8]] },
  31016: { name: 'Sucre', portions: [['morceau', 6]] },
  7620: { name: 'Croissant', also: 'viennoiserie', portions: [['croissant', 60]] },
  7730: { name: 'Pain au chocolat', also: 'chocolatine viennoiserie', portions: [['pain', 70]] },
  39515: { name: 'Glace', portions: [['boule', 50]] },
  4004: { name: 'Chips', portions: [['poignée', 25]] },
  25516: { name: 'Pizza', portions: [['pizza', 400], ['part', 100]] },
  25428: { name: 'Kebab, pain pita', portions: [['kebab', 300]] },
  25502: { name: 'Burger au poulet', also: 'hamburger', portions: [['burger', 180]] },
  25522: { name: 'Sandwich', portions: [['sandwich', 200]] },
  25456: { name: 'Sushi ou maki', portions: [['pièce', 25]] },
  25081: { name: 'Lasagnes à la bolognaise', portions: [['part', 300]] },
  25138: { name: 'Couscous au poulet', portions: [['assiette', 400]] },
  25009: { name: 'Hachis parmentier', portions: [['part', 300]] },
  25405: { name: 'Quiche lorraine', portions: [['part', 150]] },
  18004: { name: 'Café noir, sans sucre', also: 'expresso', portions: [['tasse', 100], ['expresso', 40]] },
  18151: { name: 'Café au lait ou cappuccino', also: 'latte', portions: [['tasse', 200]] },
  18020: { name: 'Thé, sans sucre', portions: [['tasse', 200]] },
  19023: { name: 'Lait entier', portions: [['verre', 200]] },
  19033: { name: 'Lait demi-écrémé', portions: [['verre', 200]] },
  18107: { name: 'Boisson à l’amande, sans sucre', also: 'lait', portions: [['verre', 200]] },
  18899: { name: 'Boisson à l’avoine, sans sucre', also: 'lait', portions: [['verre', 200]] },
  2070: { name: 'Jus d’orange', portions: [['verre', 200]] },
  2074: { name: 'Jus de pomme', portions: [['verre', 200]] },
  18018: { name: 'Cola', also: 'coca pepsi soda', portions: [['canette', 330], ['verre', 250]] },
  18060: { name: 'Cola zéro ou light', also: 'coca pepsi soda', portions: [['canette', 330], ['verre', 250]] },
  18010: { name: 'Limonade', also: 'soda', portions: [['verre', 250]] },
  5001: { name: 'Bière blonde, 4-5°', also: 'pression', portions: [['demi', 250], ['pinte', 500], ['bouteille', 330]] },
  5010: { name: 'Bière spéciale, 5-6°', also: 'ipa', portions: [['demi', 250], ['pinte', 500], ['bouteille', 330]] },
  5002: { name: 'Bière forte, plus de 8°', portions: [['bouteille', 330]] },
  5214: { name: 'Vin rouge', portions: [['verre', 125]] },
  5215: { name: 'Vin blanc sec', portions: [['verre', 125]] },
  5216: { name: 'Vin rosé', portions: [['verre', 125]] },
  5207: { name: 'Champagne', portions: [['coupe', 125]] },
  1000: { name: 'Pastis, non dilué', also: 'ricard', portions: [['dose', 20]] },
  1005: { name: 'Whisky', portions: [['dose', 40]] },
  1008: { name: 'Vodka', portions: [['dose', 40]] },
}

/** Un objet trie ses clés numériques : l'ordre voulu est donc donné ici pour les cas où il compte. */
const COMMON_ORDER = new Set([22010, 36018, 36017, 9104, 9811, 7001, ...Object.keys(COMMON).map(Number)])

/** Aliments montrés avant toute recherche, tant que l'historique est vide */
export const STARTERS = [22010, 36018, 9104, 9811, 7001, 13005, 13039, 19593, 19646, 32140, 18004, 18018].map((c) => `c${c}`)

export function fromCiqual(rows: CiqualRow[]): Food[] {
  return rows.map(([code, name, kcal, protein, drink]) => ({
    key: `c${code}`, name: COMMON[code]?.name ?? name, kcal, protein, drink: drink === 1, portions: COMMON[code]?.portions ?? [],
  }))
}

export const fromCustom = (f: CustomFood): Food => ({
  key: `u${f.id}`, name: f.name, kcal: f.kcal, protein: f.protein, drink: f.drink, portions: f.portion ? [f.portion] : [],
})

export const toItem = (f: Food, qty: number, portion: Portion | null): FoodItem => ({
  food: f.key, name: f.name, kcal: f.kcal, protein: f.protein, drink: f.drink, qty, portion,
})

export const gramsOf = (e: Pick<FoodItem, 'qty' | 'portion'>) => e.qty * (e.portion?.[1] ?? 1)
export const kcalOf = (e: FoodItem) => (gramsOf(e) * e.kcal) / 100
export const proteinOf = (e: FoodItem) => (gramsOf(e) * (e.protein ?? 0)) / 100

export function totals(items: FoodItem[]): { kcal: number; protein: number } {
  return { kcal: Math.round(items.reduce((t, e) => t + kcalOf(e), 0)), protein: Math.round(items.reduce((t, e) => t + proteinOf(e), 0)) }
}

/** Minuscules, sans accents ni ponctuation */
export function normalize(text: string): string {
  return text.toLowerCase().replaceAll('œ', 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
}

const STOP = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'au', 'aux', 'un', 'une', 'et', 'en', 'avec'])

/** Index de recherche, calculé une seule fois par liste */
export function indexFoods(foods: Food[]) {
  const ranks = new Map([...COMMON_ORDER].map((code, i) => [code, i]))
  return foods.map((food) => {
    const common = food.key[0] === 'c' ? COMMON[Number(food.key.slice(1))] : undefined
    const name = normalize(food.name)
    const baby = /\bbebe\b|\bpreleve|\bmartinique\b/.test(name)
    return { food, name, words: ` ${name} ${normalize(common?.also ?? '')}`, base: (food.key[0] === 'u' ? 80 : common ? 70 - ranks.get(Number(food.key.slice(1)))! / 5 : 0) - (baby ? 60 : 0) }
  })
}
export type FoodIndex = ReturnType<typeof indexFoods>

/** Tous les mots doivent commencer un mot de l'aliment ; les courants et les tiens passent devant. */
export function searchFoods(index: FoodIndex, query: string, limit = 40): Food[] {
  const tokens = normalize(query).split(' ').filter((t) => t.length > 1 && !STOP.has(t)).map((t) => (t.length > 3 ? t.replace(/[sx]$/, '') : t))
  if (!tokens.length) return []
  const found: { food: Food; score: number }[] = []
  for (const { food, name, words, base } of index) {
    if (!tokens.every((t) => words.includes(` ${t}`))) continue
    let score = base - (base > 0 ? 0 : name.length / 4)
    if (name.startsWith(tokens[0])) score += 30
    if (name.replace(/[sx]$/, '') === tokens.join(' ')) score += 20
    for (const t of tokens) if (new RegExp(` ${t}[sx]?( |$)`).test(words)) score += 15
    found.push({ food, score })
  }
  return found.sort((a, b) => b.score - a.score).slice(0, limit).map((f) => f.food)
}

/** Derniers aliments notés, sans doublon, avec leur dernière quantité */
export function recentItems(log: FoodEntry[], limit = 25): FoodItem[] {
  const seen = new Map<string, FoodItem>()
  for (const e of [...log].sort((a, b) => b.at - a.at)) {
    if (seen.has(e.food)) continue
    const { id: _i, date: _d, at: _a, ...item } = e
    seen.set(e.food, item)
    if (seen.size === limit) break
  }
  return [...seen.values()]
}

/** Kcal des jours notés et moyenne des jours notés sur 7 jours. La journée en cours est exclue : elle est incomplète. */
export function kcalTrend(log: FoodEntry[], today: string): { date: string; kcal: number; avg: number }[] {
  const days = [...Map.groupBy(log.filter((e) => e.date < today), (e) => e.date)]
    .map(([date, items]) => ({ date, kcal: totals(items).kcal })).sort((a, b) => a.date.localeCompare(b.date))
  return days.map((d) => {
    const from = addDays(d.date, -6)
    const win = days.filter((x) => x.date >= from && x.date <= d.date)
    return { ...d, avg: win.reduce((t, x) => t + x.kcal, 0) / win.length }
  })
}

/** « 2 œufs », « 1,5 pinte », « 150 g », « 25 cl » */
export function qtyText(e: Pick<FoodItem, 'qty' | 'portion' | 'drink'>): string {
  const n = e.qty.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
  if (!e.portion) return `${n} ${e.drink ? 'ml' : 'g'}`
  return `${n} ${plural(e.portion[0], e.qty)}`
}

export function plural(label: string, n: number): string {
  if (n < 2) return label
  const [first, ...rest] = label.split(' ')
  const s = /[sxz]$/.test(first) ? first : first.endsWith('eau') ? `${first}x` : `${first}s`
  return [s, ...rest].join(' ')
}
