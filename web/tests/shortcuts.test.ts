import { describe, expect, it } from 'vitest'
import { isMac, isTyping, shortcutFor } from '../utils/shortcuts'

const key = (k: string, extra: Partial<Parameters<typeof shortcutFor>[0]> = {}) =>
  ({ key: k, ctrlKey: false, metaKey: false, altKey: false, target: null, ...extra })

const el = (tagName: string, props: Record<string, unknown> = {}) => ({ tagName, ...props }) as unknown as EventTarget

describe('shortcutFor', () => {
  it('reconnaît N, [, ] et ?', () => {
    expect(shortcutFor(key('n'))).toBe('new')
    expect(shortcutFor(key('N'))).toBe('new')
    expect(shortcutFor(key('['))).toBe('prevMonth')
    expect(shortcutFor(key(']'))).toBe('nextMonth')
    expect(shortcutFor(key('?'))).toBe('help')
    expect(shortcutFor(key('x'))).toBeNull()
  })

  it('accepte AltGr (Ctrl + Alt) pour [ et ] sur un clavier AZERTY', () => {
    expect(shortcutFor(key('[', { ctrlKey: true, altKey: true }))).toBe('prevMonth')
    expect(shortcutFor(key(']', { ctrlKey: true, altKey: true }))).toBe('nextMonth')
  })

  it('laisse au navigateur les raccourcis Ctrl et ⌘', () => {
    expect(shortcutFor(key('n', { ctrlKey: true }))).toBeNull()
    expect(shortcutFor(key('n', { metaKey: true }))).toBeNull()
    expect(shortcutFor(key('[', { metaKey: true }))).toBeNull()
  })

  it('n’agit pas pendant une saisie', () => {
    expect(shortcutFor(key('n', { target: el('INPUT', { type: 'text' }) }))).toBeNull()
    expect(shortcutFor(key('?', { target: el('INPUT', { type: 'email' }) }))).toBeNull()
    expect(shortcutFor(key(']', { target: el('TEXTAREA') }))).toBeNull()
    expect(shortcutFor(key('n', { target: el('DIV', { isContentEditable: true }) }))).toBeNull()
  })

  it('agit quand le focus est sur un bouton ou une case à cocher', () => {
    expect(shortcutFor(key('n', { target: el('BUTTON') }))).toBe('new')
    expect(shortcutFor(key('n', { target: el('INPUT', { type: 'checkbox' }) }))).toBe('new')
  })

  it('Ctrl Z et ⌘ Z annulent la dernière action, sauf pendant une saisie', () => {
    expect(shortcutFor(key('z', { ctrlKey: true }))).toBe('undo')
    expect(shortcutFor(key('z', { metaKey: true }))).toBe('undo')
    expect(shortcutFor(key('z'))).toBeNull()
    expect(shortcutFor(key('z', { ctrlKey: true, target: el('INPUT', { type: 'text' }) }))).toBeNull()
    expect(shortcutFor({ ...key('Z', { ctrlKey: true }), shiftKey: true } as never)).toBeNull()
  })

  it('ignore une touche déjà traitée par un composant', () => {
    expect(shortcutFor(key('n', { defaultPrevented: true }))).toBeNull()
  })
})

describe('isTyping', () => {
  it('repère les champs de saisie', () => {
    expect(isTyping(el('SELECT'))).toBe(true)
    expect(isTyping(el('INPUT'))).toBe(true)
    expect(isTyping(el('A'))).toBe(false)
    expect(isTyping(null)).toBe(false)
  })
})

describe('isMac', () => {
  it('détecte Mac et iOS', () => {
    expect(isMac('MacIntel')).toBe(true)
    expect(isMac('iPhone')).toBe(true)
    expect(isMac('Win32')).toBe(false)
    expect(isMac('Linux x86_64')).toBe(false)
  })
})
