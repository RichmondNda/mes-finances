// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  // Arborescence à plat (components/, pages/, utils/… à la racine de web/), comme dans CLAUDE.md.
  srcDir: '.',
  // SPA générée en statique, servie par PocketBase depuis pb_public.
  ssr: false,
  devtools: { enabled: false },
  telemetry: false,

  // Polices servies localement (jeu latin : couvre « € » et « − ») : aucun appel à Google Fonts.
  css: [
    '@fontsource/ibm-plex-sans/latin-400.css',
    '@fontsource/ibm-plex-sans/latin-500.css',
    '@fontsource/ibm-plex-sans/latin-600.css',
    '@fontsource/ibm-plex-mono/latin-500.css',
    '~/assets/css/tokens.css',
    '~/assets/css/bundle.css',
    // Coque de l'application, reprise de maquettes/styles/app.css.
    '~/assets/css/app.css',
    '~/assets/css/shell.css',
  ],

  app: {
    head: {
      htmlAttrs: { lang: 'fr' },
      title: 'Mes Finances',
      meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1' }],
      script: [
        {
          // Thème : choix enregistré (light / dark) ou, à défaut, réglage du système.
          // Appliqué avant le premier rendu pour éviter un flash de thème clair.
          innerHTML:
            "(function(){var d=document.documentElement;function a(){var t;try{t=localStorage.getItem('mf-theme')}catch(e){}" +
            "if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}d.setAttribute('data-theme',t)}" +
            "a();matchMedia('(prefers-color-scheme: dark)').addEventListener('change',a);window.__mfApplyTheme=a})()",
        },
      ],
    },
  },

  nitro: {
    // SPA : une seule page HTML. PocketBase renvoie toute adresse inconnue vers index.html
    // (--indexFallback), sans dossiers par page ni redirection vers « /login/ ».
    // Nuxt ajoute déjà /index.html, /200.html et /404.html en SPA. Ne pas ajouter « / » : les deux
    // écrivent index.html en parallèle et le fichier peut garder la fin de l'autre (HTML dupliqué).
    prerender: { routes: [], crawlLinks: false },
    // En développement, l'API PocketBase locale est servie via l'interface.
    devProxy: {
      '/api': { target: 'http://127.0.0.1:8090/api', changeOrigin: true },
      '/_': { target: 'http://127.0.0.1:8090/_', changeOrigin: true },
    },
  },
})
