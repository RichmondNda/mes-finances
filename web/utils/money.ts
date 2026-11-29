/**
 * Montants de Mes Finances : toujours des centimes entiers.
 * Ce module est le seul endroit où l'on écrit ou lit un montant affiché.
 */

const NBSP = ' ' // espace insécable : milliers et avant « € »
const MINUS = '−' // vrai signe moins

export interface FormatEurOptions {
  /** Ajoute « + » devant les montants positifs (écarts, variations). Le zéro n'est jamais signé. */
  signed?: boolean
  /** Négatifs entre parenthèses, sans signe : « (54,30 €) » (Historique, exports). */
  accounting?: boolean
  /** Arrondi à l'euro, sans centimes : « 277 € » (étiquettes de graphique). */
  whole?: boolean
  /** Sans « € » : « 2 513,00 » (barre de formule, graduations). */
  unit?: boolean
}

/** Arrondi au centime, symétrique (comme Intl) : −12,345 → −12,35, comme 12,345 → 12,35. */
function roundCents(cents: number): number {
  return Math.sign(cents) * Math.round(Math.abs(cents)) || 0
}

/** Valeur absente : la cellule reste vide. */
function isAbsent(cents: number | null | undefined): cents is null | undefined {
  return cents === null || cents === undefined || Number.isNaN(cents)
}

/**
 * Formate des centimes au format français : `1 182,26 €`.
 * Une valeur absente donne une chaîne vide. Une valeur calculée non entière est arrondie au centime.
 */
export function formatEur(cents: number | null | undefined, options: FormatEurOptions = {}): string {
  if (isAbsent(cents)) return ''

  const rounded = options.whole ? Math.sign(cents) * Math.round(Math.abs(cents) / 100) * 100 || 0 : roundCents(cents)
  const abs = Math.abs(rounded)
  const euros = Math.floor(abs / 100).toString()
  const rest = (abs % 100).toString().padStart(2, '0')
  const grouped = euros.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)
  const body = `${grouped}${options.whole ? '' : `,${rest}`}${options.unit === false ? '' : `${NBSP}€`}`

  if (rounded < 0) return options.accounting ? `(${body})` : `${MINUS}${body}`
  if (rounded > 0 && options.signed) return `+${body}`
  return body
}

export interface FormatPctOptions {
  /** Ajoute « + » devant une hausse (variations). Le zéro n'est jamais signé. */
  signed?: boolean
  /** Nombre de décimales (1 par défaut : « 33,8 % »). */
  decimals?: number
}

/** Formate un rapport (0,338) en pourcentage français : « 33,8 % », « −16,2 % ». */
export function formatPct(ratio: number | null | undefined, options: FormatPctOptions = {}): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return ''
  const decimals = options.decimals ?? 1
  const factor = 10 ** decimals
  const scaled = Math.sign(ratio) * Math.round(Math.abs(ratio) * 100 * factor) || 0
  const abs = Math.abs(scaled)
  const int = Math.floor(abs / factor).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)
  const frac = decimals > 0 ? `,${(abs % factor).toString().padStart(decimals, '0')}` : ''
  const body = `${int}${frac}${NBSP}%`
  if (scaled < 0) return `${MINUS}${body}`
  if (scaled > 0 && options.signed) return `+${body}`
  return body
}

/** Vrai si le montant s'affiche « 0,00 € » : la cellule reçoit alors la classe `mf-zero`. */
export function isZeroAmount(cents: number | null | undefined): boolean {
  return !isAbsent(cents) && roundCents(cents) === 0
}

/** Vérifie une partie entière avec séparateurs de milliers : « 1 234 567 ». */
function parseIntegerPart(text: string, separators: RegExp): string | null {
  if (text === '') return '0'
  const groups = text.split(separators)
  if (groups.length === 1) return /^\d+$/.test(text) ? text : null
  const [first, ...others] = groups
  if (!/^\d{1,3}$/.test(first!) || !others.every((g) => /^\d{3}$/.test(g))) return null
  return groups.join('')
}

/**
 * Lit un montant saisi (`54,30`, `54.30`, `1 234,5`, `1.234,56`, `−16,50 €`) et renvoie des centimes.
 * Renvoie `null` si la saisie n'est pas un montant valide (plus de deux décimales, caractères inconnus…).
 */
export function parseEur(text: string): number | null {
  let s = text.replace(/€/g, '').trim()

  let sign = 1
  if (/^[-+−]/.test(s)) {
    if (s[0] !== '+') sign = -1
    s = s.slice(1).trimStart()
  }
  if (s === '' || !/^[\d\s.,  ]+$/.test(s)) return null

  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  const commas = s.split(',').length - 1
  const dots = s.split('.').length - 1

  // Choix du séparateur décimal.
  let decimalSep: ',' | '.' | null = null
  if (commas && dots) decimalSep = lastComma > lastDot ? ',' : '.'
  else if (commas === 1) decimalSep = ','
  else if (dots === 1) decimalSep = '.'

  let intText = s
  let fracText = ''
  if (decimalSep) {
    const at = s.lastIndexOf(decimalSep)
    intText = s.slice(0, at)
    fracText = s.slice(at + 1)
    if (!/^\d{0,2}$/.test(fracText)) return null
  }
  if (intText === '' && fracText === '') return null

  const thousands = decimalSep === ',' ? /[\s.  ]/ : decimalSep === '.' ? /[\s,  ]/ : /[\s.,  ]/
  const intDigits = parseIntegerPart(intText, thousands)
  if (intDigits === null) return null

  const cents = Number(intDigits) * 100 + Number(fracText.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents)) return null
  return sign * cents || 0
}

/** Montant tel qu'il s'écrit dans un champ de saisie : « 54,30 », « 1234,50 » (sans € ni séparateur). */
export function formatEurInput(cents: number | null | undefined): string {
  if (isAbsent(cents)) return ''
  const rounded = roundCents(cents)
  const abs = Math.abs(rounded)
  return `${rounded < 0 ? '-' : ''}${Math.floor(abs / 100)},${(abs % 100).toString().padStart(2, '0')}`
}
