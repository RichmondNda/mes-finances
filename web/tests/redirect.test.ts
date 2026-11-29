import { describe, expect, it } from 'vitest'
import { safeRedirect } from '../utils/redirect'

describe('safeRedirect', () => {
  it('garde un chemin interne', () => {
    expect(safeRedirect('/budget')).toBe('/budget')
    expect(safeRedirect('/operations?mois=2026-11')).toBe('/operations?mois=2026-11')
  })

  it('refuse une adresse externe ou détournée', () => {
    for (const bad of ['https://exemple.com', '//exemple.com', '/\\exemple.com', 'budget', '', undefined, ['/budget']]) {
      expect(safeRedirect(bad)).toBe('/')
    }
  })

  it('ne renvoie jamais vers la page de connexion', () => {
    expect(safeRedirect('/login')).toBe('/')
    expect(safeRedirect('/login?redirect=/budget')).toBe('/')
    expect(safeRedirect('/login/')).toBe('/')
    expect(safeRedirect('/logins')).toBe('/logins')
  })
})
