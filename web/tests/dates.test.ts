import { describe, expect, it } from 'vitest'
import { addMonths, dateDay, isMonthKey, monthBounds, monthNameShort, monthOfDate, rolling12, toPbDate } from '../utils/dates'

describe('isMonthKey', () => {
  it('accepte AAAA-MM et rien d’autre', () => {
    expect(isMonthKey('2026-11')).toBe(true)
    for (const bad of ['2026-13', '2026-00', '2026-1', '26-11', '2026-11-01', '']) expect(isMonthKey(bad), bad).toBe(false)
  })
})

describe('addMonths', () => {
  it('avance et recule en traversant les années', () => {
    expect(addMonths('2026-11', 1)).toBe('2026-12')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-11', -11)).toBe('2025-12')
    expect(addMonths('2026-11', -23)).toBe('2024-12')
    expect(addMonths('2026-11', 0)).toBe('2026-11')
  })

  it('refuse un mois mal formé', () => {
    expect(() => addMonths('2026-13', 1)).toThrow()
  })
})

describe('dateDay', () => {
  it('lit le jour calendaire d’une date PocketBase sans décalage de fuseau', () => {
    expect(dateDay('2026-11-30 23:30:00.000Z')).toBe('2026-11-30')
    expect(dateDay('2026-11-01 00:00:00.000Z')).toBe('2026-11-01')
    expect(dateDay('2026-11-28')).toBe('2026-11-28')
  })
})

describe('toPbDate', () => {
  it('enregistre le jour à midi UTC, pour qu’il reste le même dans tous les fuseaux', () => {
    expect(toPbDate('2026-11-28')).toBe('2026-11-28 12:00:00.000Z')
  })
})

describe('monthOfDate', () => {
  it('mois budgétaire qui commence le 1er (réglage de l’utilisateur)', () => {
    expect(monthOfDate('2026-11-01 12:00:00.000Z')).toBe('2026-11')
    expect(monthOfDate('2026-11-30 12:00:00.000Z')).toBe('2026-11')
    expect(monthOfDate('2026-12-01 12:00:00.000Z')).toBe('2026-12')
  })

  it('mois budgétaire qui commence un autre jour : le mois M court du jour J de M à la veille du jour J de M+1', () => {
    expect(monthOfDate('2026-11-25', 25)).toBe('2026-11')
    expect(monthOfDate('2026-12-24', 25)).toBe('2026-11')
    expect(monthOfDate('2026-11-24', 25)).toBe('2026-10')
    expect(monthOfDate('2026-01-10', 25)).toBe('2025-12')
  })
})

describe('monthBounds', () => {
  it('donne le premier et le dernier jour inclus du mois budgétaire', () => {
    expect(monthBounds('2026-11')).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(monthBounds('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(monthBounds('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(monthBounds('2026-11', 25)).toEqual({ from: '2026-11-25', to: '2026-12-24' })
    expect(monthBounds('2026-12', 25)).toEqual({ from: '2026-12-25', to: '2027-01-24' })
  })
})

describe('rolling12', () => {
  it('renvoie les 12 mois glissants qui finissent au mois donné (vue Historique)', () => {
    expect(rolling12('2026-11')).toEqual([
      '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05',
      '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11',
    ])
    expect(rolling12('2026-12')[0]).toBe('2026-01')
  })
})

describe('libellés de mois', () => {
  it('écrit le mois en toutes lettres ou abrégé', async () => {
    const { monthLabel, monthLabelShort, monthName } = await import('../utils/dates')
    expect(monthLabel('2026-11')).toBe('Novembre 2026')
    expect(monthLabel('2026-08')).toBe('Août 2026')
    expect(monthLabelShort('2026-11')).toBe('Nov. 2026')
    expect(monthLabelShort('2025-12')).toBe('Déc. 2025')
    expect(monthName('2026-02')).toBe('février')
  })

  it('donne le jour local d’aujourd’hui', async () => {
    const { todayKey } = await import('../utils/dates')
    expect(todayKey(new Date(2026, 10, 29, 23, 59))).toBe('2026-11-29')
    expect(todayKey(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01')
  })
})

describe('monthNameShort', () => {
  it('abrège le mois en minuscules, comme sur les axes', () => {
    expect(monthNameShort('2026-10')).toBe('oct.')
    expect(monthNameShort('2026-05')).toBe('mai')
    expect(monthNameShort('2025-12')).toBe('déc.')
  })
})
