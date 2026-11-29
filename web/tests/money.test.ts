import { describe, expect, it } from 'vitest'
import { formatEur, formatPct, isZeroAmount, parseEur } from '../utils/money'

const NBSP = ' '
const MINUS = '−'
const N = NBSP
const M = MINUS

describe('formatEur', () => {
  it('formate au format français avec espaces insécables', () => {
    expect(formatEur(118226)).toBe(`1${NBSP}182,26${NBSP}€`)
    expect(formatEur(77000)).toBe(`770,00${NBSP}€`)
    expect(formatEur(5)).toBe(`0,05${NBSP}€`)
    expect(formatEur(123456789)).toBe(`1${NBSP}234${NBSP}567,89${NBSP}€`)
  })

  it('reprend les chiffres de novembre 2026 des maquettes', () => {
    expect(formatEur(251300)).toBe(`2${NBSP}513,00${NBSP}€`)
    expect(formatEur(138607)).toBe(`1${NBSP}386,07${NBSP}€`)
    expect(formatEur(85000)).toBe(`850,00${NBSP}€`)
    expect(formatEur(27693)).toBe(`276,93${NBSP}€`)
  })

  it("n'utilise jamais l'espace fine insécable ni le trait d'union comme signe", () => {
    const s = formatEur(-123456)
    expect(s).not.toContain(' ')
    expect(s).not.toContain('-')
  })

  it('écrit les négatifs avec le vrai signe moins', () => {
    expect(formatEur(-1650)).toBe(`${MINUS}16,50${NBSP}€`)
    expect(formatEur(-118226)).toBe(`${MINUS}1${NBSP}182,26${NBSP}€`)
  })

  it('écrit les négatifs entre parenthèses en mode comptable', () => {
    expect(formatEur(-5430, { accounting: true })).toBe(`(54,30${NBSP}€)`)
    expect(formatEur(5430, { accounting: true })).toBe(`54,30${NBSP}€`)
  })

  it('signe les positifs en mode signé, mais pas le zéro', () => {
    expect(formatEur(8160, { signed: true })).toBe(`+81,60${NBSP}€`)
    expect(formatEur(-1650, { signed: true })).toBe(`${MINUS}16,50${NBSP}€`)
    expect(formatEur(0, { signed: true })).toBe(`0,00${NBSP}€`)
  })

  it('ne produit jamais « −0,00 € »', () => {
    expect(formatEur(-0)).toBe(`0,00${NBSP}€`)
    expect(formatEur(-0.4)).toBe(`0,00${NBSP}€`)
  })

  it('laisse la cellule vide pour une valeur absente', () => {
    expect(formatEur(null)).toBe('')
    expect(formatEur(undefined)).toBe('')
    expect(formatEur(Number.NaN)).toBe('')
  })

  it('arrondit au centime une valeur calculée non entière (moyenne)', () => {
    expect(formatEur(1234.5)).toBe(`12,35${NBSP}€`)
    expect(formatEur(-1234.5)).toBe(`${MINUS}12,35${NBSP}€`)
  })
})

describe('formatEur, arrondi à l’euro et sans unité', () => {
  it('arrondit à l’euro le plus proche (étiquettes du graphique)', () => {
    expect(formatEur(27693, { whole: true })).toBe(`277${N}€`)
    expect(formatEur(10000, { whole: true })).toBe(`100${N}€`)
    expect(formatEur(-12_345_650, { whole: true })).toBe(`${M}123${N}457${N}€`)
    expect(formatEur(-40, { whole: true })).toBe(`0${N}€`)
  })
  it('omet « € » sur demande (barre de formule, graduations)', () => {
    expect(formatEur(251300, { unit: false })).toBe(`2${N}513,00`)
    expect(formatEur(100000, { whole: true, unit: false })).toBe(`1${N}000`)
    expect(formatEur(-5430, { unit: false })).toBe(`${M}54,30`)
  })
})

describe('formatPct', () => {
  it('écrit un rapport en pourcentage à une décimale', () => {
    expect(formatPct(85000 / 251300)).toBe(`33,8${N}%`)
    expect(formatPct(0.3)).toBe(`30,0${N}%`)
    expect(formatPct(0)).toBe(`0,0${N}%`)
  })
  it('signe les variations avec + et le vrai signe moins', () => {
    expect(formatPct((138607 - 165405) / 165405, { signed: true })).toBe(`${M}16,2${N}%`)
    expect(formatPct(0.016, { signed: true })).toBe(`+1,6${N}%`)
    expect(formatPct(0.0001, { signed: true })).toBe(`0,0${N}%`)
  })
  it('accepte un nombre de décimales', () => {
    expect(formatPct(0.92, { decimals: 0 })).toBe(`92${N}%`)
    expect(formatPct(12.5, { decimals: 0 })).toBe(`1${N}250${N}%`)
  })
  it('laisse vide une valeur absente ou infinie', () => {
    expect(formatPct(null)).toBe('')
    expect(formatPct(Infinity)).toBe('')
  })
})

describe('isZeroAmount', () => {
  it('repère les zéros à griser (classe mf-zero)', () => {
    expect(isZeroAmount(0)).toBe(true)
    expect(isZeroAmount(-0.3)).toBe(true)
    expect(isZeroAmount(1)).toBe(false)
    expect(isZeroAmount(null)).toBe(false)
  })
})

describe('parseEur', () => {
  it('accepte la virgule ou le point décimal', () => {
    expect(parseEur('54,30')).toBe(5430)
    expect(parseEur('54.30')).toBe(5430)
    expect(parseEur('54,3')).toBe(5430)
    expect(parseEur('54')).toBe(5400)
    expect(parseEur(',5')).toBe(50)
    expect(parseEur('12,')).toBe(1200)
  })

  it('accepte les séparateurs de milliers (espaces de toutes sortes)', () => {
    expect(parseEur('1 234,5')).toBe(123450)
    expect(parseEur(`1${NBSP}234,50`)).toBe(123450)
    expect(parseEur('1 234,50')).toBe(123450)
    expect(parseEur('1 234 567')).toBe(123456700)
  })

  it('accepte les milliers avec point quand la virgule est décimale, et inversement', () => {
    expect(parseEur('1.234,56')).toBe(123456)
    expect(parseEur('1,234.56')).toBe(123456)
  })

  it('ignore le symbole € et les espaces autour', () => {
    expect(parseEur(` 1 182,26${NBSP}€ `)).toBe(118226)
    expect(parseEur('€54,30')).toBe(5430)
  })

  it('accepte un signe, y compris le vrai signe moins', () => {
    expect(parseEur('-16,50')).toBe(-1650)
    expect(parseEur(`${MINUS}16,50`)).toBe(-1650)
    expect(parseEur('+16,50')).toBe(1650)
  })

  it('relit ce que formatEur écrit', () => {
    for (const cents of [0, 5, 5430, 118226, -1650, 123456789]) {
      expect(parseEur(formatEur(cents))).toBe(cents)
    }
  })

  it('renvoie null pour une saisie invalide', () => {
    for (const bad of ['', '   ', 'abc', '12,345', '1,2,3', '12.34.56,7', '--5', '5-', '1e3', '€', '12 ,50']) {
      expect(parseEur(bad), bad).toBeNull()
    }
  })

  it('renvoie null au-delà des entiers sûrs', () => {
    expect(parseEur('99999999999999999')).toBeNull()
  })
})

describe('formatEurInput', () => {
  it('écrit le montant pour un champ, avec la virgule', async () => {
    const { formatEurInput } = await import('../utils/money')
    expect(formatEurInput(5430)).toBe('54,30')
    expect(formatEurInput(123450)).toBe('1234,50')
    expect(formatEurInput(5)).toBe('0,05')
    expect(formatEurInput(null)).toBe('')
    expect(parseEur(formatEurInput(123450))).toBe(123450)
  })
})
