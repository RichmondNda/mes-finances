/**
 * Fenêtre de confirmation (Dialog), réservée aux actions graves ou groupées.
 * `ask()` renvoie true si l'utilisateur confirme.
 */
export interface ConfirmRequest {
  title: string
  text: string
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
}

let resolver: ((ok: boolean) => void) | null = null

export function useConfirm() {
  const request = useState<ConfirmRequest | null>('confirm', () => null)

  function ask(r: ConfirmRequest): Promise<boolean> {
    resolver?.(false)
    request.value = r
    return new Promise((resolve) => { resolver = resolve })
  }

  function answer(ok: boolean) {
    request.value = null
    const r = resolver
    resolver = null
    r?.(ok)
  }

  return { request, ask, answer }
}
