declare module '#app' {
  interface PageMeta {
    /** Page accessible sans être connecté (connexion, démonstration). */
    public?: boolean
    /** Nom de la feuille (onglet du navigateur). */
    sheet?: string
    /**
     * Sélecteur de mois : « past » (jusqu'au mois en cours, par défaut), « future » (Budget :
     * on peut préparer les mois suivants), ou false (pas de sélecteur, par exemple Import).
     */
    month?: 'past' | 'future' | false
  }
}

export {}
