// Types des enregistrements PocketBase (voir pocketbase/pb_migrations/ et docs/cahier-des-charges.md).
// Montants : entiers en centimes, toujours positifs.
import type PocketBase from 'pocketbase'
import type { RecordModel, RecordService } from 'pocketbase'

export type GroupKind = 'income' | 'fixed' | 'variable' | 'saving'
export type ChartColor = `chart-${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`
export type TransactionSource = 'manual' | 'import'
export type ThemePreference = 'system' | 'light' | 'dark'

interface Owned extends RecordModel {
  user: string
  created: string
  updated: string
}

export interface UserRecord extends RecordModel {
  email: string
  currency: string
  month_start_day: number
  /** Centimes. */
  comfort_threshold: number
  theme: ThemePreference
  /** Objectif de taux d'épargne, en pour cent (0 à 100). */
  saving_rate_goal: number
}

export interface CategoryGroupRecord extends Owned {
  name: string
  kind: GroupKind
  order: number
  /** Couleur choisie ; vide = couleur du type (voir groupColor). */
  color: ChartColor | ''
}

export interface CategoryRecord extends Owned {
  group: string
  name: string
  color: ChartColor
  order: number
  archived: boolean
  /** Objectif d'épargne en centimes ; 0 = aucun. */
  goal: number
}

export interface TransactionRecord extends Owned {
  category: string
  /** Date PocketBase : « AAAA-MM-JJ hh:mm:ss.sssZ ». */
  date: string
  /** Centimes, > 0. */
  amount: number
  label: string
  note: string
  source: TransactionSource
  /** Retrait d'un support d'épargne (catégorie `saving` seulement) : vient en moins de l'épargne. */
  withdrawal: boolean
  /** Opération marquée « imprévu ». */
  unplanned: boolean
}

export interface BudgetRecord extends Owned {
  category: string
  /** « AAAA-MM ». */
  month: string
  /** Centimes, ≥ 0. */
  amount: number
}

export interface InvestmentSnapshotRecord extends Owned {
  category: string
  date: string
  /** Centimes. */
  value: number
}

export interface Collections {
  users: UserRecord
  category_groups: CategoryGroupRecord
  categories: CategoryRecord
  transactions: TransactionRecord
  budgets: BudgetRecord
  investment_snapshots: InvestmentSnapshotRecord
}

export type CollectionName = keyof Collections

export type TypedPocketBase = Omit<PocketBase, 'collection'> & {
  collection<K extends CollectionName>(name: K): RecordService<Collections[K]>
  /** Collections système (_superusers…), non typées. */
  collection(name: string): RecordService
}
