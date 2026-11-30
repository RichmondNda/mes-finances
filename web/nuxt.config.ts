// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  // Arborescence à plat (components/, pages/, utils/… à la racine de web/), comme dans CLAUDE.md.
  srcDir: '.',
  // SPA générée en statique, servie par PocketBase depuis pb_public.
  ssr: false,
  devtools: { enabled: false },
  telemetry: false,

  modules: ['@vite-pwa/nuxt'],

  // PWA : installable sur le téléphone, lecture hors ligne (pas de saisie hors ligne : hors périmètre).
  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      id: '/',
      name: 'Mes Finances',
      short_name: 'Mes Finances',
      description: 'Budget mensuel : le prévu comparé au réel, mois par mois.',
      lang: 'fr',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'portrait',
      // Couleurs du thème clair (tokens.css : --brand, --bg).
      theme_color: '#107c41',
      background_color: '#ffffff',
      icons: [
        { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        { src: '/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    generateSW: {
      // L'application (HTML, JS, CSS, polices, icônes) est en cache : elle s'ouvre sans réseau.
      // (le manifeste est ajouté par le module)
      globPatterns: ['**/*.{js,css,html,woff2,png,svg}'],
      // La page de l'application est mise en cache sous « / » (le module l'enregistre ainsi).
      navigateFallback: '/',
      // L'API et l'administration de PocketBase ne passent jamais par la page de l'application.
      navigateFallbackDenylist: [/^\/api\//, /^\/_\//],
      cleanupOutdatedCaches: true,
      runtimeCaching: [
        {
          // Lecture hors ligne : réseau d'abord, dernière réponse connue sinon. Lecture seule (GET) ;
          // le temps réel (/api/realtime) et l'authentification ne sont pas mis en cache.
          urlPattern: ({ url, request }) => request.method === 'GET' && url.pathname.startsWith('/api/collections/') && !url.pathname.includes('/auth-'),
          handler: 'NetworkFirst',
          options: {
            cacheName: 'mf-api',
            networkTimeoutSeconds: 5,
            expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
            cacheableResponse: { statuses: [200] },
          },
        },
      ],
    },
    client: { installPrompt: false },
    devOptions: { enabled: false },
  },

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
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#107c41' },
        { name: 'apple-mobile-web-app-title', content: 'Mes Finances' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '64x64', href: '/favicon-64x64.png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon-180x180.png' },
      ],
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
