import type { XSheet } from '~/utils/export'
import type { Cell } from '~/utils/import'

/**
 * Écrit et télécharge un fichier .xlsx avec SheetJS, chargé à la demande (il pèse plusieurs
 * centaines de ko : inutile de le charger pour consulter les feuilles). Tout se passe dans le navigateur.
 */
export function useXlsx() {
  const { error } = useToast()
  const busy = ref(false)

  async function download(fileName: string, sheets: XSheet[]) {
    if (busy.value) return
    busy.value = true
    try {
      const XLSX = await import('xlsx')
      const book = XLSX.utils.book_new()
      for (const s of sheets) {
        const ws = XLSX.utils.aoa_to_sheet(s.rows.map((r) => r.map((c) => c.v)))
        s.rows.forEach((r, i) => r.forEach((c, j) => {
          const cell = ws[XLSX.utils.encode_cell({ r: i, c: j })]
          if (cell && c.z) cell.z = c.z
        }))
        ws['!cols'] = s.widths.map((wch) => ({ wch }))
        XLSX.utils.book_append_sheet(book, ws, s.name)
      }
      XLSX.writeFile(book, fileName, { compression: true })
    } catch (err) {
      console.error(err)
      error('L’export n’a pas pu être créé. Réessayez.')
    } finally {
      busy.value = false
    }
  }

  /**
   * Lit un classeur choisi par l'utilisateur. Renvoie le nom des feuilles et, pour chacune,
   * ses lignes de cellules brutes (nombres, textes ; les dates restent des numéros de série).
   */
  async function read(file: File): Promise<{ sheets: string[], rows: (sheet: string) => Cell[][] }> {
    const XLSX = await import('xlsx')
    const book = XLSX.read(await file.arrayBuffer(), { type: 'array' })
    return {
      sheets: book.SheetNames,
      rows: (sheet) => XLSX.utils.sheet_to_json<Cell[]>(book.Sheets[sheet]!, { header: 1, raw: true, defval: null }),
    }
  }

  return { download, read, busy }
}
