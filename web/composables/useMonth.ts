import { isMonthKey, monthLabel, monthLabelShort, monthOfDate, todayKey, addMonths, type MonthKey } from '~/utils/dates'

/**
 * Mois affiché, partagé par toutes les feuilles et conservé dans l'adresse (?mois=AAAA-MM),
 * absent quand c'est le mois en cours. Au-delà du mois en cours seulement si la page l'autorise.
 */
export function useMonth() {
  const route = useRoute()
  const router = useRouter()
  const { user } = useAuth()

  const startDay = computed(() => user.value?.month_start_day || 1)
  const current = computed<MonthKey>(() => monthOfDate(todayKey(), startDay.value))
  const allowFuture = computed(() => route.meta.month === 'future')

  // Dernier mois demandé, en attendant que l'adresse soit mise à jour (changement asynchrone) :
  // deux appuis rapides sur « [ » reculent bien de deux mois.
  const pending = useState<MonthKey | null>('month-pending', () => null)

  const month = computed<MonthKey>(() => {
    const q = route.query.mois
    const wanted = pending.value ?? (typeof q === 'string' && isMonthKey(q) ? q : current.value)
    return !allowFuture.value && wanted > current.value ? current.value : wanted
  })

  /** Paramètres à conserver dans les liens entre feuilles. */
  const query = computed<Record<string, string>>(() => {
    const q: Record<string, string> = {}
    if (month.value !== current.value) q.mois = month.value
    return q
  })

  function go(m: MonthKey) {
    pending.value = m
    const { mois: _ignored, ...rest } = route.query
    router.replace({ query: m === current.value ? rest : { ...rest, mois: m } }).finally(() => {
      if (pending.value === m) pending.value = null
    })
  }

  const canNext = computed(() => allowFuture.value || month.value < current.value)

  return {
    month,
    current,
    startDay,
    query,
    label: computed(() => monthLabel(month.value)),
    shortLabel: computed(() => monthLabelShort(month.value)),
    canNext,
    allowFuture,
    /** Aller à un mois choisi (sélecteur de mois) ; au-delà du mois en cours seulement si la page l'autorise. */
    goTo: (m: MonthKey) => go(!allowFuture.value && m > current.value ? current.value : m),
    prev: () => go(addMonths(month.value, -1)),
    next: () => {
      if (canNext.value) go(addMonths(month.value, 1))
    },
  }
}
