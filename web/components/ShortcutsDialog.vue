<script setup lang="ts">
// Aide des raccourcis clavier (touche ?), dans une fenêtre Dialog.
// <dialog> natif : focus piégé, Échap pour fermer, focus rendu à l'élément d'origine.
import { computed, ref } from 'vue'
import { isMac } from '~/utils/shortcuts'

const dialog = ref<HTMLDialogElement | null>(null)
const ctrl = computed(() => (isMac() ? '⌘' : 'Ctrl'))

const ROWS: { keys: string[], action: string }[] = [
  { keys: ['←', '↑', '→', '↓'], action: 'Se déplacer de cellule en cellule' },
  { keys: ['Entrée'], action: 'Éditer la cellule ; une seconde fois, valider et descendre' },
  { keys: ['Tab'], action: 'Valider et passer à la cellule de droite' },
  { keys: ['Échap'], action: 'Annuler l’édition, fermer un menu ou un panneau' },
  { keys: ['N'], action: 'Nouvelle opération' },
  { keys: ['CTRL', 'Z'], action: 'Annuler la dernière action' },
  { keys: ['Suppr'], action: 'Supprimer les lignes sélectionnées (annulable)' },
  { keys: ['[', ']'], action: 'Mois précédent, mois suivant' },
  { keys: ['?'], action: 'Afficher cette aide' },
]

function open() {
  if (dialog.value && !dialog.value.open) dialog.value.showModal()
}
function close() {
  dialog.value?.close()
}

defineExpose({ open, close })
</script>

<template>
  <dialog ref="dialog" class="shortcuts" aria-labelledby="shortcuts-title">
    <div class="mf-dialog">
      <div class="mf-dialog__body">
        <h2 id="shortcuts-title" class="mf-dialog__title">Raccourcis clavier</h2>
        <div class="mf-sheet">
          <table class="mf-grid">
            <thead><tr><th scope="col">Touches</th><th scope="col">Action</th></tr></thead>
            <tbody>
              <tr v-for="row in ROWS" :key="row.action">
                <td>
                  <template v-for="(k, i) in row.keys" :key="k"><template v-if="i"> </template><span class="mf-kbd">{{ k === 'CTRL' ? ctrl : k }}</span></template>
                </td>
                <td>{{ row.action }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="mf-dialog__foot">
        <button type="button" class="mf-btn mf-btn--secondary" autofocus @click="close">Fermer</button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
/* Le <dialog> natif ne sert que de conteneur : l'apparence vient de mf-dialog. */
.shortcuts { color: var(--ink); padding: 0; border: 0; background: transparent; width: min(100% - 2 * var(--space-4), 420px); max-width: none; }
.shortcuts::backdrop { background: var(--scrim); }
.shortcuts .mf-dialog__title { margin: 0; }
</style>
