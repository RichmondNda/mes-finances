/** Raccourcis clavier globaux (voir design-system/components/Shortcuts/README.md). */

export type ShortcutAction = 'new' | 'prevMonth' | 'nextMonth' | 'help'

interface KeyLike {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  defaultPrevented?: boolean
  target: EventTarget | null
}

/** Vrai si l'utilisateur est en train de saisir : un raccourci ne doit pas agir. */
export function isTyping(target: EventTarget | null): boolean {
  const el = target as (HTMLElement & { isContentEditable?: boolean }) | null
  if (!el || typeof el !== 'object' || !('tagName' in el)) return false
  if (el.isContentEditable) return true
  const tag = String(el.tagName).toUpperCase()
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') {
    const type = String((el as HTMLInputElement).type || 'text').toLowerCase()
    return !['button', 'checkbox', 'radio', 'submit', 'reset', 'range', 'color', 'file'].includes(type)
  }
  return false
}

/**
 * Action correspondant à une touche, ou null.
 * Ctrl ou ⌘ seuls signalent un raccourci du navigateur et sont ignorés ; Ctrl + Alt est AltGr
 * (« [ » et « ] » s'obtiennent ainsi sur un clavier AZERTY) et reste accepté.
 */
export function shortcutFor(e: KeyLike): ShortcutAction | null {
  if (e.defaultPrevented || e.metaKey || (e.ctrlKey && !e.altKey)) return null
  if (isTyping(e.target)) return null
  switch (e.key) {
    case 'n':
    case 'N':
      return e.altKey ? null : 'new'
    case '[':
      return 'prevMonth'
    case ']':
      return 'nextMonth'
    case '?':
      return 'help'
    default:
      return null
  }
}

/** Vrai sur Mac : « Ctrl » s'affiche « ⌘ ». */
export function isMac(platform: string = typeof navigator === 'undefined' ? '' : navigator.platform): boolean {
  return /mac|iphone|ipad/i.test(platform)
}
