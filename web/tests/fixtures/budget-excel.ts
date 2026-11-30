// Feuille d'exemple reproduisant la structure du fichier « Budget mensuel » de l'utilisateur
// (montants inventés) : titre, ligne des mois en dates Excel aux jours irréguliers, solde de début,
// sections avec titre, lignes (dont des vides et des zéros) et TOTAL, total général et solde.
// Février a un total « Dépenses occasionnelles » saisi à la main (75 €) sans ligne détaillée.
import type { Cell } from '~/utils/import'

// 2025-11-01, 2025-12-01, 2026-01-01, 2026-02-04, puis 2026-12-01 (mois à venir).
export const MONTH_SERIALS = [45962, 45992, 46023, 46057, 46357]
export const MONTHS = ['2025-11', '2025-12', '2026-01', '2026-02', '2026-12']

const e = ''
export const BUDGET_SHEET: Cell[][] = [
  ['Budget Mensuelle 11/2025 - 11/2026'],
  [e, ...MONTH_SERIALS],
  ['Solde compte début du mois', 0, 0, 0, 0, 0],
  [],
  [],
  ['Mes revenus'],
  ['Salaire net 1', 2283, 2244, 2280, 2262.93, 2200],
  ['Salaire net 2', e, e, e, e, e],
  ['Apport Loyer', 230, 230, 200, 200, 200],
  ['Autres revenus 2', e, e, e, 500, e],
  [],
  ['Total revenus', 2513, 2474, 2480, 2962.93, 2400],
  [],
  ['Dépenses fixes'],
  ['Loyer', 584, 600, 770, 770, 770],
  ['Électricité et/ou gaz', 0, e, 0, e, e],
  ['Frais bancaires', 4.36, 4.36, 4.36, 4.36, 4.36],
  ['Argent Famille ', 300, 300, e, e, e],
  ['TOTAL Dépenses fixes', 888.36, 904.36, 774.36, 774.36, 774.36],
  [],
  ['Investissement et Epargne'],
  ['Epargne fixe', 500, 500, 500, 500, e],
  ['Investissement en bourse - PEA', e, e, e, e, 400],
  ['TOTAL Invest et Epargne', 500, 500, 500, 500, 400],
  [],
  ['Dépenses variables'],
  ['Coiffeur et/ou esthéticienne ', 0, e, e, 140, 100],
  ['Nourriture - chez le client  ', 0, 150, 150, 100, 150],
  ['TOTAL Dépenses variables', 0, 150, 150, 240, 250],
  [],
  ['Dépenses occasionelles '],
  ['Achat de meubles', e, e, e, e, e],
  ['Autres dépenses occasionelles 1', 0, e, e, e, e],
  ['TOTAL Dépenses occasionelles', 0, e, e, 75, e],
  [],
  ['Total des dépenses ', 1388.36, 1554.36, 1424.36, 1589.36, 1424.36],
  [],
  ['Solde disponible', 1124.64, 919.64, 1055.64, 1373.57, 975.64],
]
