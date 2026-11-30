#!/usr/bin/env node
// Charge le jeu d'essai (novembre 2026 et ses onze mois d'historique) dans un PocketBase LOCAL.
// Le compte de test est supprimé puis recréé avec toutes ses données : le script est rejouable.
//
//   PB_ADMIN_EMAIL=… PB_ADMIN_PASSWORD=… node pocketbase/seed/seed.mjs
//
// Variables : PB_URL (http://127.0.0.1:8090), SEED_EMAIL (test@mes-finances.local),
// SEED_PASSWORD (motdepasse-de-test). Ce compte de test ne sert qu'en local.
import { readFileSync } from 'node:fs'

const PB_URL = (process.env.PB_URL ?? 'http://127.0.0.1:8090').replace(/\/$/, '')
const ADMIN_EMAIL = process.env.PB_ADMIN_EMAIL
const ADMIN_PASSWORD = process.env.PB_ADMIN_PASSWORD
const SEED_EMAIL = process.env.SEED_EMAIL ?? 'test@mes-finances.local'
const SEED_PASSWORD = process.env.SEED_PASSWORD ?? 'motdepasse-de-test'

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Renseignez PB_ADMIN_EMAIL et PB_ADMIN_PASSWORD (compte superutilisateur local).')
  process.exit(1)
}
// Garde-fou : jamais sur la production.
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(PB_URL)) {
  console.error(`Refusé : ${PB_URL} n'est pas une adresse locale.`)
  process.exit(1)
}

const data = JSON.parse(readFileSync(new URL('./novembre-2026.json', import.meta.url), 'utf8'))
// Onze mois d'historique avant novembre 2026, pour la courbe du solde, les variations et le patrimoine.
const history = JSON.parse(readFileSync(new URL('./historique.json', import.meta.url), 'utf8'))
let token = ''

async function api(method, path, body) {
  const res = await fetch(`${PB_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = res.status === 204 ? null : await res.json()
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(json)}`)
  return json
}
const create = (collection, body) => api('POST', `/api/collections/${collection}/records`, body)
const list = (collection, filter) =>
  api('GET', `/api/collections/${collection}/records?perPage=500&filter=${encodeURIComponent(filter)}`).then((r) => r.items)

// Écritures groupées par lots (API batch de PocketBase, 200 requêtes au plus par lot) :
// le seed est rejoué avant chaque test de bout en bout, il doit rester rapide.
const pending = []
const later = (method, url, body) => pending.push({ method, url, body })
async function flush() {
  while (pending.length) await api('POST', '/api/batch', { requests: pending.splice(0, 200) })
}

const auth = await api('POST', '/api/collections/_superusers/auth-with-password', { identity: ADMIN_EMAIL, password: ADMIN_PASSWORD })
token = auth.token

// Suppression de l'ancien compte de test et de ses données (dans l'ordre des dépendances).
const [old] = await list('users', `email = "${SEED_EMAIL}"`)
if (old) {
  for (const c of ['transactions', 'budgets', 'investment_snapshots', 'categories', 'category_groups']) {
    for (const r of await list(c, `user = "${old.id}"`)) later('DELETE', `/api/collections/${c}/records/${r.id}`)
    await flush()
  }
  await api('DELETE', `/api/collections/users/records/${old.id}`)
}

const user = await create('users', {
  email: SEED_EMAIL, password: SEED_PASSWORD, passwordConfirm: SEED_PASSWORD, verified: true,
})

const [year, month] = data.month.split('-')
const catIds = new Map()
let nTx = 0
const tx = (category, date, amount, label) => {
  nTx++
  later('POST', '/api/collections/transactions/records', { user: user.id, category, date: `${date} 12:00:00.000Z`, amount, label, source: 'manual' })
}
for (const g of data.groups) {
  const group = await create('category_groups', { user: user.id, name: g.name, kind: g.kind, order: g.order })
  for (const c of g.categories) {
    const cat = await create('categories', { user: user.id, group: group.id, name: c.name, color: c.color, order: c.order, goal: history.goals[c.name] ?? 0 })
    catIds.set(c.name, cat.id)
    later('POST', '/api/collections/budgets/records', { user: user.id, category: cat.id, month: data.month, amount: c.budget })
    // Le même prévu sur chacun des mois d'historique.
    for (const h of history.months) later('POST', '/api/collections/budgets/records', { user: user.id, category: cat.id, month: h.month, amount: c.budget })
    for (const t of c.transactions) tx(cat.id, `${year}-${month}-${String(t.day).padStart(2, '0')}`, t.amount, t.label)
  }
}

const idOf = (name) => {
  const id = catIds.get(name)
  if (!id) throw new Error(`Catégorie inconnue dans historique.json : ${name}`)
  return id
}
for (const h of history.months) {
  for (const [name, amount] of Object.entries(h.amounts)) tx(idOf(name), `${h.month}-15`, amount, name)
}
const r = history.reprise
let repris = 0
for (const [name, amount] of Object.entries(r.amounts)) {
  tx(idOf(name), `${r.month}-01`, amount, r.label)
  repris += amount
}
tx(idOf(r.income), `${r.month}-01`, repris, r.label)
for (const s of history.snapshots) {
  later('POST', '/api/collections/investment_snapshots/records', { user: user.id, category: idOf(s.category), date: `${s.date} 12:00:00.000Z`, value: s.value })
}
await flush()

console.log(`Jeu d'essai chargé pour ${SEED_EMAIL} : ${data.groups.length} groupes, ${nTx} opérations, ${history.months.length + 1} mois (jusqu'à ${data.month}), ${history.snapshots.length} valorisations.`)
