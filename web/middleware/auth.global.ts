// Garde de route : toute page exige d'être connecté, sauf celles marquées `public`.
export default defineNuxtRouteMiddleware((to) => {
  const pb = usePocketBase()
  const loggedIn = pb.authStore.isValid
  const path = to.path.length > 1 ? to.path.replace(/\/+$/, '') : to.path

  if (path === '/login') {
    if (loggedIn) return navigateTo(safeRedirect(to.query.redirect), { replace: true })
    return
  }
  if (to.meta.public) return
  if (!loggedIn) {
    return navigateTo({ path: '/login', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } }, { replace: true })
  }
})
