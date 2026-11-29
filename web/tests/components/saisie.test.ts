// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import AmountInput from '~/components/AmountInput.vue'
import AppTabs from '~/components/AppTabs.vue'
import AppToast from '~/components/AppToast.vue'
import CategoryChips from '~/components/CategoryChips.vue'
import ContextMenu from '~/components/ContextMenu.vue'

describe('AmountInput', () => {
  it('affiche le signe du sens et normalise le montant à la sortie du champ', async () => {
    const w = mount(AmountInput, { props: { id: 'm', sens: 'out' as const, modelValue: '54.3', 'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }) } })
    expect(w.find('.mf-amount__sign').text()).toBe('−')
    expect(w.find('label').attributes('for')).toBe('m')
    await w.find('input').trigger('blur')
    expect(w.props('modelValue')).toBe('54,30')
    await w.setProps({ sens: 'in' })
    expect(w.find('.mf-amount__sign').text()).toBe('+')
    expect(w.find('.mf-amount__sign').classes()).toContain('mf-amount__sign--in')
  })

  it('relie le message d’erreur au champ', () => {
    const w = mount(AmountInput, { props: { id: 'm', sens: 'out', modelValue: 'abc', error: 'Ce montant n’est pas valide.' } })
    const input = w.find('input')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(input.attributes('aria-describedby')).toBe('m-error')
    expect(w.find('#m-error').text()).toBe('Ce montant n’est pas valide.')
  })

  it('laisse un montant illisible tel quel pour que l’utilisateur le corrige', async () => {
    const w = mount(AmountInput, { props: { id: 'm', sens: 'out' as const, modelValue: '12,345', 'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }) } })
    await w.find('input').trigger('blur')
    expect(w.props('modelValue')).toBe('12,345')
  })
})

describe('AppTabs', () => {
  const options = [{ value: 'out', label: 'Dépense' }, { value: 'in', label: 'Revenu' }]
  it('expose un tablist et se pilote aux flèches', async () => {
    const w = mount(AppTabs, { props: { options, label: 'Sens', modelValue: 'out', 'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }) }, attachTo: document.body })
    const tabs = w.findAll('[role="tab"]')
    expect(w.find('[role="tablist"]').attributes('aria-label')).toBe('Sens')
    expect(tabs[0]!.attributes('aria-selected')).toBe('true')
    expect(tabs[1]!.attributes('tabindex')).toBe('-1')
    await tabs[0]!.trigger('keydown', { key: 'ArrowRight' })
    expect(w.props('modelValue')).toBe('in')
    await tabs[1]!.trigger('keydown', { key: 'ArrowRight' })
    expect(w.props('modelValue')).toBe('out')
    w.unmount()
  })
})

describe('CategoryChips', () => {
  it('marque la catégorie choisie avec aria-pressed', async () => {
    const options = [
      { id: 'a', name: 'Alimentation', color: 'chart-1' as const, kind: 'variable' as const },
      { id: 'b', name: 'Restaurants et sorties', color: 'chart-5' as const, kind: 'variable' as const },
    ]
    const w = mount(CategoryChips, { props: { id: 'c', options, modelValue: 'a', 'onUpdate:modelValue': (v: string | null) => w.setProps({ modelValue: v }) } })
    const chips = w.findAll('button.mf-chip')
    expect(chips.map((c) => c.text())).toEqual(['Alimentation', 'Restaurants et sorties'])
    expect(chips[0]!.attributes('aria-pressed')).toBe('true')
    await chips[1]!.trigger('click')
    expect(w.props('modelValue')).toBe('b')
    expect(w.find('.mf-chip__dot').attributes('style')).toContain('var(--chart-1)')
  })
})

describe('AppToast', () => {
  it('confirmation : role status et bouton d’action', async () => {
    const run = vi.fn()
    const w = mount(AppToast, { props: { message: { id: 1, kind: 'positive', text: 'Ajouté en ligne 1 : −54,30 € · Alimentation', action: { label: 'Annuler', run } } } })
    const toast = w.find('.mf-toast')
    expect(toast.attributes('role')).toBe('status')
    expect(toast.classes()).toContain('mf-toast--positive')
    await w.find('button').trigger('click')
    expect(run).toHaveBeenCalledOnce()
  })

  it('erreur : role alert, reste affichée jusqu’à la fermeture', async () => {
    const w = mount(AppToast, { props: { message: { id: 2, kind: 'negative', text: 'L’enregistrement a échoué.' } } })
    expect(w.find('.mf-toast').attributes('role')).toBe('alert')
    await w.find('button[aria-label="Fermer la notification"]').trigger('click')
    expect(w.emitted('dismiss')).toHaveLength(1)
  })

  it('rien quand il n’y a pas de message', () => {
    expect(mount(AppToast, { props: { message: null } }).find('.mf-toast').exists()).toBe(false)
  })
})

describe('ContextMenu', () => {
  const items = [
    { id: 'edit', label: 'Modifier', icon: 'edit' as const, kbd: 'Entrée' },
    { id: 'duplicate', label: 'Dupliquer', icon: 'copy' as const, kbd: 'Ctrl D' },
    { id: 'delete', label: 'Supprimer', icon: 'trash' as const, kbd: 'Suppr', danger: true },
  ]

  it('role menu, action destructive en dernier après un séparateur, flèches et Échap', async () => {
    const w = mount(ContextMenu, { props: { open: true, x: 10, y: 10, label: 'Ligne 1', items }, attachTo: document.body })
    await nextTick()
    await nextTick()
    const menu = w.find('[role="menu"]')
    expect(menu.attributes('aria-label')).toBe('Ligne 1')
    const entries = w.findAll('[role="menuitem"]')
    expect(entries.map((e) => e.text())).toEqual(['ModifierEntrée', 'DupliquerCtrl D', 'SupprimerSuppr'])
    expect(entries[2]!.classes()).toContain('mf-menu__item--danger')
    expect(w.find('[role="separator"]').exists()).toBe(true)

    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement?.textContent).toContain('Dupliquer')
    await menu.trigger('keydown', { key: 'ArrowUp' })
    await menu.trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement?.textContent).toContain('Supprimer')
    await entries[1]!.trigger('click')
    expect(w.emitted('select')?.[0]).toEqual(['duplicate'])
    await menu.trigger('keydown', { key: 'Escape' })
    expect(w.emitted('close')).toHaveLength(1)
    w.unmount()
  })
})
