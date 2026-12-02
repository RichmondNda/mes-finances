// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import MonthPicker from '../../components/MonthPicker.vue'
import FormulaBar from '../../components/FormulaBar.vue'
import SheetTabs from '../../components/SheetTabs.vue'
import BottomNav from '../../components/BottomNav.vue'
import EmptyState from '../../components/EmptyState.vue'
import ShortcutsDialog from '../../components/ShortcutsDialog.vue'
import { MOBILE_NAV, SHEETS } from '../../utils/navigation'
import { formatEur } from '../../utils/money'
import { NuxtLink } from './stubs'

const global = { stubs: { NuxtLink } }

describe('MonthPicker', () => {
  it('affiche le mois et émet précédent et suivant', async () => {
    const w = mount(MonthPicker, { props: { label: 'Novembre 2026' } })
    expect(w.get('.mf-month__label').text()).toBe('Novembre 2026')
    expect(w.get('.mf-month__label').attributes('aria-live')).toBe('polite')
    await w.get('[aria-label="Mois précédent"]').trigger('click')
    await w.get('[aria-label="Mois suivant"]').trigger('click')
    expect(w.emitted('prev')).toHaveLength(1)
    expect(w.emitted('next')).toHaveLength(1)
  })

  it('désactive le mois suivant en expliquant pourquoi', () => {
    const w = mount(MonthPicker, { props: { label: 'Novembre 2026', nextDisabled: true } })
    const next = w.get('[aria-label="Mois suivant"]')
    expect(next.attributes('disabled')).toBeDefined()
    expect(next.attributes('title')).toBe('Ce mois n’a pas encore commencé')
  })

  it('utilise de vrais boutons', () => {
    const w = mount(MonthPicker, { props: { label: 'Novembre 2026' } })
    expect(w.findAll('button')).toHaveLength(2)
    w.findAll('button').forEach((b) => expect(b.attributes('type')).toBe('button'))
  })

  describe('choix direct du mois', () => {
    const props = { label: 'Novembre 2026', month: '2026-11', current: '2026-12', allowFuture: false }
    const mountPicker = (p = {}) => mount(MonthPicker, { props: { ...props, ...p }, attachTo: document.body })

    it('le libellé ouvre la grille des 12 mois de l’année affichée', async () => {
      const w = mountPicker()
      const label = w.get('.mf-month__label--button')
      expect(label.attributes('aria-expanded')).toBe('false')
      expect(label.attributes('aria-haspopup')).toBe('dialog')
      await label.trigger('click')
      expect(label.attributes('aria-expanded')).toBe('true')
      const months = w.findAll('.mf-monthpop__month')
      expect(months).toHaveLength(12)
      expect(w.get('.mf-monthpop__year').text()).toContain('2026')
      expect(w.get('[aria-current="true"]').attributes('aria-label')).toBe('Novembre 2026')
      expect(w.get('.mf-monthpop__month--current').text()).toBe('Décembre')
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Novembre 2026')
      w.unmount()
    })

    it('choisir un mois d’une autre année : deux clics, puis le panneau se ferme', async () => {
      const w = mountPicker()
      await w.get('.mf-month__label--button').trigger('click')
      await w.get('[aria-label="Année précédente"]').trigger('click')
      expect(w.get('.mf-monthpop__year').text()).toContain('2025')
      await w.get('[aria-label="Mars 2025"]').trigger('click')
      expect(w.emitted('select')).toEqual([['2025-03']])
      expect(w.find('.mf-monthpop').exists()).toBe(false)
      w.unmount()
    })

    it('sans mois futurs : les mois après le mois en cours et l’année suivante sont désactivés', async () => {
      const w = mountPicker()
      await w.get('.mf-month__label--button').trigger('click')
      expect(w.get('[aria-label="Année suivante"]').attributes('disabled')).toBeDefined()
      const w2 = mountPicker({ current: '2026-11' })
      await w2.get('.mf-month__label--button').trigger('click')
      expect(w2.get('[aria-label="Décembre 2026"]').attributes('disabled')).toBeDefined()
      w.unmount()
      w2.unmount()
    })

    it('clavier : flèches dans la grille, Entrée choisit, Échap ferme et rend le focus', async () => {
      const w = mountPicker({ allowFuture: true })
      const label = w.get('.mf-month__label--button')
      await label.trigger('click')
      await w.get('[aria-label="Novembre 2026"]').trigger('keydown', { key: 'ArrowUp' })
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Août 2026')
      await w.get('[aria-label="Août 2026"]').trigger('keydown', { key: 'PageDown' })
      expect(w.get('.mf-monthpop__year').text()).toContain('2027')
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Août 2027')
      await w.get('[aria-label="Août 2027"]').trigger('keydown', { key: 'Escape' })
      expect(w.find('.mf-monthpop').exists()).toBe(false)
      expect(document.activeElement).toBe(label.element)
      expect(w.emitted('select')).toBeUndefined()
      w.unmount()
    })
  })
})

describe('FormulaBar', () => {
  it('affiche le nom, fx et l’expression avec les termes nommés en gras', () => {
    const w = mount(FormulaBar, {
      props: {
        name: 'Solde',
        parts: ['= ', { term: 'Revenus' }, ` ${formatEur(251300)} − `, { term: 'Dépenses' }, ` ${formatEur(138607)}`],
      },
    })
    expect(w.get('.mf-formula__name').text()).toBe('Solde')
    expect(w.get('.mf-formula__fx').text()).toBe('fx')
    expect(w.findAll('.mf-formula__expr b').map((b) => b.text())).toEqual(['Revenus', 'Dépenses'])
    expect(w.get('.mf-formula__expr').text()).toContain('2 513,00 €')
  })
})

describe('SheetTabs', () => {
  it('affiche les cinq feuilles dans l’ordre du design system, l’active marquée', () => {
    const w = mount(SheetTabs, { props: { items: SHEETS, current: '/budget' }, global })
    const tabs = w.findAll('.mf-sheettab')
    expect(tabs.map((t) => t.text())).toEqual(['Accueil', 'Budget', 'Opérations', 'Épargne', 'Historique'])
    expect(tabs.filter((t) => t.attributes('aria-current') === 'page').map((t) => t.text())).toEqual(['Budget'])
    expect(w.get('nav').attributes('aria-label')).toBe('Feuilles')
  })

  it('conserve le mois dans les liens', () => {
    const w = mount(SheetTabs, { props: { items: SHEETS, current: '/', query: { mois: '2026-10' } }, global })
    expect(w.findAll('a')[1]!.attributes('href')).toBe('/budget?mois=2026-10')
  })
})

describe('BottomNav', () => {
  it('place l’ajout au centre, dans l’ordre du design system', async () => {
    const w = mount(BottomNav, { props: { ...MOBILE_NAV, current: '/' }, global })
    const cells = w.get('nav').element.children
    expect(Array.from(cells).map((c) => c.textContent?.trim() || c.getAttribute('aria-label'))).toEqual([
      'Accueil', 'Budget', 'Ajouter une opération', 'Épargne', 'Historique',
    ])
    expect(w.get('[aria-current="page"]').text()).toBe('Accueil')
    await w.get('.mf-nav__add').trigger('click')
    expect(w.emitted('ajouter')).toHaveLength(1)
  })
})

describe('EmptyState', () => {
  it('affiche le titre, le texte et les actions', () => {
    const w = mount(EmptyState, {
      props: { title: 'Aucune opération en décembre', text: 'Ajoutez votre première dépense.' },
      slots: { default: '<button class="mf-btn mf-btn--primary">Ajouter une opération</button>' },
    })
    expect(w.get('.mf-empty__title').text()).toBe('Aucune opération en décembre')
    expect(w.get('.mf-empty__text').text()).toBe('Ajoutez votre première dépense.')
    expect(w.get('.mf-btn--primary').text()).toBe('Ajouter une opération')
  })

  it('n’affiche pas de rangée d’actions vide', () => {
    const w = mount(EmptyState, { props: { title: 'Rien', text: 'Rien à afficher.' } })
    expect(w.find('.mf-row').exists()).toBe(false)
  })
})

describe('ShortcutsDialog', () => {
  it('liste les raccourcis dans un vrai tableau, en touches mf-kbd', () => {
    const w = mount(ShortcutsDialog, { attachTo: document.body })
    expect(w.get('h2').text()).toBe('Raccourcis clavier')
    expect(w.findAll('th').map((t) => t.text())).toEqual(['Touches', 'Action'])
    const keys = w.findAll('.mf-kbd').map((k) => k.text())
    for (const k of ['N', '[', ']', '?', 'Échap', 'Entrée', 'Tab']) expect(keys).toContain(k)
    w.unmount()
  })

  it('s’ouvre et se ferme', async () => {
    const w = mount(ShortcutsDialog, { attachTo: document.body })
    const dialog = w.get('dialog').element as HTMLDialogElement
    expect(dialog.open).toBe(false)
    ;(w.vm as unknown as { open: () => void }).open()
    expect(dialog.open).toBe(true)
    await w.get('.mf-dialog__foot button').trigger('click')
    expect(dialog.open).toBe(false)
    w.unmount()
  })
})
