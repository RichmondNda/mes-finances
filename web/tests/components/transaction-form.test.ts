// @vitest-environment happy-dom
// Formulaire d'une opération : sens « Retrait » (épargne seulement) et marque « Imprévu ».
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import TransactionForm, { type FormInitial } from '~/components/TransactionForm.vue'
import type { BudgetRecord, CategoryGroupRecord, CategoryRecord, TransactionRecord } from '~/types/pocketbase'

const g = (id: string, kind: CategoryGroupRecord['kind'], order: number) => ({ id, kind, order, name: id }) as CategoryGroupRecord
const c = (id: string, group: string, name: string) => ({ id, group, name, color: 'chart-1', order: 0, archived: false }) as CategoryRecord
const groups = [g('inc', 'income', 1), g('var', 'variable', 3), g('sav', 'saving', 4)]
const categories = [c('sal', 'inc', 'Salaire net'), c('ali', 'var', 'Alimentation'), c('liv', 'sav', 'Livret A')]
const budgets = [{ category: 'liv', month: '2026-11', amount: 20000 }] as BudgetRecord[]
const transactions = [{ id: 't1', category: 'liv', date: '2026-11-05 12:00:00.000Z', amount: 20000, created: '', withdrawal: false }] as TransactionRecord[]

function mountForm(initial: Partial<FormInitial> = {}) {
  return mount(TransactionForm, {
    props: {
      id: 'f', groups, categories, budgets, transactions, startDay: 1,
      initial: { sens: 'out', amountText: '', category: null, day: '2026-11-20', label: '', unplanned: false, ...initial },
    },
  })
}

describe('TransactionForm', () => {
  it('propose trois sens, dont « Retrait »', () => {
    const w = mountForm()
    expect(w.findAll('[role="tab"]').map((t) => t.text())).toEqual(['Dépense', 'Revenu', 'Retrait'])
  })

  it('en retrait : seules les catégories d’épargne, signe « + », aperçu du réel qui baisse', async () => {
    const w = mountForm({ sens: 'withdraw', amountText: '300' })
    await nextTick()
    expect(w.findAll('.chips .mf-chip').map((b) => b.text())).toEqual(['Livret A'])
    expect(w.find('.mf-amount__sign').text()).toBe('+')
    expect(w.find('.txform__preview').text()).toContain('200,00 € → −100,00 € sur 200,00 €')
  })

  it('envoie le retrait et la marque « imprévu »', async () => {
    const w = mountForm({ sens: 'withdraw', amountText: '300' })
    await nextTick()
    const flag = w.find('#f-unplanned')
    expect(flag.attributes('aria-pressed')).toBe('false')
    expect(flag.attributes('aria-describedby')).toBe('f-unplanned-help')
    await flag.trigger('click')
    expect(flag.attributes('aria-pressed')).toBe('true')
    ;(w.vm as unknown as { submit: () => void }).submit()
    const [payload, sens] = w.emitted('submit')![0] as unknown as [Record<string, unknown>, string]
    expect(sens).toBe('withdraw')
    expect(payload).toMatchObject({ category: 'liv', amount: 30000, withdrawal: true, unplanned: true })
  })

  it('une dépense n’est pas un retrait', async () => {
    const w = mountForm({ sens: 'out', amountText: '54,30', category: 'ali' })
    await nextTick()
    ;(w.vm as unknown as { submit: () => void }).submit()
    expect(w.emitted('submit')![0]![0]).toMatchObject({ category: 'ali', amount: 5430, withdrawal: false, unplanned: false })
  })
})
