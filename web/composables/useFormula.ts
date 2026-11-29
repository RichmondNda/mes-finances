import type { FormulaPart } from '~/components/FormulaBar.vue'

export interface Formula {
  name: string
  parts: FormulaPart[]
}

const EMPTY: Formula = { name: '', parts: ['Sélectionnez une cellule pour afficher son calcul.'] }

/** Contenu de la barre de formule, fixé par la feuille selon la cellule sélectionnée. */
export function useFormula() {
  const formula = useState<Formula>('formula', () => EMPTY)
  return {
    formula,
    setFormula: (f: Formula) => { formula.value = f },
    clearFormula: () => { formula.value = EMPTY },
  }
}
