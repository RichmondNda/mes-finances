/**
 * Notification unique en bas de l'écran (Toast).
 * Confirmation : role="status", disparaît au bout de 5 s. Erreur : role="alert", reste affichée.
 */
export interface ToastAction {
  label: string
  run: () => void | Promise<void>
}

export interface ToastMessage {
  id: number
  kind: 'positive' | 'negative'
  text: string
  action?: ToastAction
}

const DURATION = 5000
let timer: ReturnType<typeof setTimeout> | null = null
let seq = 0

export function useToast() {
  const toast = useState<ToastMessage | null>('toast', () => null)

  function dismiss() {
    if (timer) clearTimeout(timer)
    timer = null
    toast.value = null
  }

  function show(message: Omit<ToastMessage, 'id'>) {
    dismiss()
    toast.value = { ...message, id: ++seq }
    if (message.kind === 'positive') timer = setTimeout(dismiss, DURATION)
  }

  return {
    toast,
    dismiss,
    success: (text: string, action?: ToastAction) => show({ kind: 'positive', text, action }),
    error: (text: string) => show({ kind: 'negative', text }),
  }
}

/**
 * Dernière action annulable : par le bouton « Annuler » de la notification ou par Ctrl Z.
 */
let lastUndo: (() => Promise<void>) | null = null

export function useUndo() {
  const { success, error } = useToast()

  /** Confirme une action et propose de l'annuler. */
  function done(text: string, undo: () => Promise<void>, undoneText = 'Action annulée.') {
    success(text, { label: 'Annuler', run: remember(undo, undoneText) })
  }

  /** Rend une action annulable par Ctrl Z, sans notification (modification d'une cellule). */
  function remember(undo: () => Promise<void>, undoneText = 'Action annulée.') {
    const run = async () => {
      if (lastUndo !== run) return
      lastUndo = null
      try {
        await undo()
        success(undoneText)
      } catch (err) {
        console.error(err)
        error('L’annulation a échoué. Vérifiez votre connexion, puis corrigez la ligne à la main.')
      }
    }
    lastUndo = run
    return run
  }

  return {
    done,
    remember,
    undoLast: () => lastUndo?.(),
    canUndo: () => lastUndo !== null,
  }
}
