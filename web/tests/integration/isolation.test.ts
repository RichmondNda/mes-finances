// Étape 2 — acceptation : un second compte ne peut ni lire ni écrire les données du premier,
// et la création de compte est refusée (inscription fermée).
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import PocketBase, { type RecordModel } from 'pocketbase'
import { startPocketBase, type TestServer } from './pocketbase-server'

let server: TestServer
let alice: PocketBase
let bob: PocketBase
const ids: Record<string, string> = {}

const PASSWORD = 'motdepasse-test-1234'

async function login(email: string) {
  const pb = new PocketBase(server.url)
  pb.autoCancellation(false)
  await pb.collection('users').authWithPassword(email, PASSWORD)
  return pb
}

/** Erreur attendue : la requête est refusée, quel que soit le code (400, 403 ou 404). */
async function expectRefused(p: Promise<unknown>) {
  const err = await p.then(() => null, (e: { status?: number }) => e)
  expect(err, 'la requête aurait dû être refusée').not.toBeNull()
  expect([400, 403, 404]).toContain(err!.status)
}

beforeAll(async () => {
  server = await startPocketBase()
  for (const email of ['alice@test.local', 'bob@test.local']) {
    await server.admin.collection('users').create({ email, password: PASSWORD, passwordConfirm: PASSWORD })
  }
  alice = await login('alice@test.local')
  bob = await login('bob@test.local')
  const me = alice.authStore.record!.id

  const group = await alice.collection('category_groups').create({ user: me, name: 'Dépenses variables', kind: 'variable', order: 3 })
  const category = await alice.collection('categories').create({ user: me, group: group.id, name: 'Alimentation', color: 'chart-2', order: 1 })
  const saving = await alice.collection('category_groups').create({ user: me, name: 'Épargne', kind: 'saving', order: 4 })
  const livret = await alice.collection('categories').create({ user: me, group: saving.id, name: 'Livret A', color: 'chart-1', goal: 1000000 })
  const tx = await alice.collection('transactions').create({ user: me, category: category.id, date: '2026-11-28 12:00:00.000Z', amount: 5430, label: 'Courses Leclerc', source: 'manual' })
  const budget = await alice.collection('budgets').create({ user: me, category: category.id, month: '2026-11', amount: 25000 })
  const snap = await alice.collection('investment_snapshots').create({ user: me, category: livret.id, date: '2026-11-30 12:00:00.000Z', value: 1250000 })

  Object.assign(ids, {
    category_groups: group.id, categories: category.id, transactions: tx.id,
    budgets: budget.id, investment_snapshots: snap.id, users: me, livret: livret.id,
  })
}, 30_000)

afterAll(async () => {
  await server?.stop()
})

describe('inscription fermée', () => {
  it('refuse la création de compte sans authentification', async () => {
    const anon = new PocketBase(server.url)
    await expectRefused(anon.collection('users').create({ email: 'eve@test.local', password: PASSWORD, passwordConfirm: PASSWORD }))
  })

  it('refuse la création de compte par un utilisateur connecté', async () => {
    await expectRefused(alice.collection('users').create({ email: 'eve@test.local', password: PASSWORD, passwordConfirm: PASSWORD }))
  })

  it('refuse la suppression de son propre compte depuis l’application', async () => {
    await expectRefused(alice.collection('users').delete(ids.users!))
  })
})

describe('préférences par défaut d’un nouvel utilisateur', () => {
  it('pose EUR, mois au 1er, seuil de 100 € et thème système', () => {
    const u = alice.authStore.record!
    expect(u.currency).toBe('EUR')
    expect(u.month_start_day).toBe(1)
    expect(u.comfort_threshold).toBe(10000)
    expect(u.saving_rate_goal).toBe(30)
    expect(u.theme).toBe('system')
  })
})

const COLLECTIONS = ['category_groups', 'categories', 'transactions', 'budgets', 'investment_snapshots'] as const

describe.each(COLLECTIONS)('isolement de la collection %s', (name) => {
  it('le propriétaire voit ses données', async () => {
    const list = await alice.collection(name).getFullList()
    expect(list.map((r) => r.id)).toContain(ids[name])
  })

  it('un autre compte ne les liste pas', async () => {
    expect(await bob.collection(name).getFullList()).toHaveLength(0)
  })

  it('un autre compte ne les lit pas', async () => {
    await expectRefused(bob.collection(name).getOne(ids[name]!))
  })

  it('un autre compte ne les modifie pas', async () => {
    await expectRefused(bob.collection(name).update(ids[name]!, { order: 99, amount: 1, value: 1, name: 'piraté', label: 'piraté' }))
    const after = await alice.collection(name).getOne(ids[name]!)
    expect(after.name ?? after.label ?? 'intact').not.toBe('piraté')
  })

  it('un autre compte ne les supprime pas', async () => {
    await expectRefused(bob.collection(name).delete(ids[name]!))
    await expect(alice.collection(name).getOne(ids[name]!)).resolves.toBeTruthy()
  })

  it('un visiteur non connecté ne voit rien', async () => {
    const anon = new PocketBase(server.url)
    expect(await anon.collection(name).getFullList()).toHaveLength(0)
    await expectRefused(anon.collection(name).getOne(ids[name]!))
  })
})

describe('intégrité entre comptes', () => {
  it('un compte ne crée pas d’enregistrement au nom d’un autre', async () => {
    await expectRefused(bob.collection('category_groups').create({ user: ids.users, name: 'X', kind: 'fixed' }))
  })

  it('un compte ne réattribue pas ses données à un autre', async () => {
    const bobId = bob.authStore.record!.id
    const g = await bob.collection('category_groups').create({ user: bobId, name: 'Revenus', kind: 'income' })
    await expectRefused(bob.collection('category_groups').update(g.id, { user: ids.users }))
  })

  it('un compte ne rattache pas ses opérations à la catégorie d’un autre', async () => {
    const bobId = bob.authStore.record!.id
    await expectRefused(bob.collection('transactions').create({ user: bobId, category: ids.categories, date: '2026-11-01 12:00:00.000Z', amount: 100, source: 'manual' }))
    await expectRefused(bob.collection('budgets').create({ user: bobId, category: ids.categories, month: '2026-11', amount: 100 }))
  })

  it('un compte ne déplace pas sa catégorie dans le groupe d’un autre', async () => {
    const bobId = bob.authStore.record!.id
    const g = await bob.collection('category_groups').create({ user: bobId, name: 'Fixes', kind: 'fixed' })
    const c: RecordModel = await bob.collection('categories').create({ user: bobId, group: g.id, name: 'Loyer', color: 'chart-8' })
    await expectRefused(bob.collection('categories').update(c.id, { group: ids.category_groups }))
  })
})

describe('traitement par lots (suppression groupée et Annuler)', () => {
  it('un autre compte ne supprime rien par lot', async () => {
    const batch = bob.createBatch()
    batch.collection('transactions').delete(ids.transactions!)
    await expect(batch.send()).rejects.toBeTruthy()
    await expect(alice.collection('transactions').getOne(ids.transactions!)).resolves.toBeTruthy()
  })

  it('le propriétaire supprime par lot puis restaure avec les mêmes identifiants', async () => {
    const me = ids.users!
    const a = await alice.collection('transactions').create({ user: me, category: ids.categories, date: '2026-11-03 12:00:00.000Z', amount: 100, source: 'manual' })
    const b = await alice.collection('transactions').create({ user: me, category: ids.categories, date: '2026-11-04 12:00:00.000Z', amount: 200, source: 'manual' })
    const del = alice.createBatch()
    del.collection('transactions').delete(a.id)
    del.collection('transactions').delete(b.id)
    await del.send()
    await expectRefused(alice.collection('transactions').getOne(a.id))

    const restore = alice.createBatch()
    for (const t of [a, b]) restore.collection('transactions').create({ id: t.id, user: me, category: t.category, date: t.date, amount: t.amount, source: 'manual' })
    await restore.send()
    expect((await alice.collection('transactions').getOne(a.id)).amount).toBe(100)
    expect((await alice.collection('transactions').getOne(b.id)).amount).toBe(200)
  })

  it('un autre compte ne recrée pas un enregistrement à son nom avec l’identifiant d’un autre', async () => {
    const batch = bob.createBatch()
    batch.collection('transactions').create({ id: ids.transactions, user: bob.authStore.record!.id, category: ids.categories, date: '2026-11-03 12:00:00.000Z', amount: 100, source: 'manual' })
    await expect(batch.send()).rejects.toBeTruthy()
  })
})

describe('règles sur les montants', () => {
  it('refuse un montant décimal, nul ou négatif pour une opération', async () => {
    const me = ids.users
    for (const amount of [54.3, 0, -100]) {
      await expectRefused(alice.collection('transactions').create({ user: me, category: ids.categories, date: '2026-11-02 12:00:00.000Z', amount, source: 'manual' }))
    }
  })

  it('refuse un second budget pour la même catégorie et le même mois', async () => {
    await expectRefused(alice.collection('budgets').create({ user: ids.users, category: ids.categories, month: '2026-11', amount: 1000 }))
  })

  it('refuse un mois mal formé', async () => {
    await expectRefused(alice.collection('budgets').create({ user: ids.users, category: ids.categories, month: '2026-13', amount: 1000 }))
  })
})

describe('retrait d’épargne et imprévu', () => {
  const base = () => ({ user: ids.users, date: '2026-11-29 12:00:00.000Z', amount: 30000, label: 'Retrait urgence', source: 'manual' })

  it('accepte un retrait sur une catégorie d’épargne, avec la marque « imprévu »', async () => {
    const rec = await alice.collection('transactions').create({ ...base(), category: ids.livret, withdrawal: true, unplanned: true })
    expect(rec.withdrawal).toBe(true)
    expect(rec.unplanned).toBe(true)
    expect(rec.amount).toBe(30000)
  })

  it('une opération sans ces champs vaut versement, non imprévu', async () => {
    const rec = await alice.collection('transactions').create({ ...base(), category: ids.livret })
    expect(rec.withdrawal).toBe(false)
    expect(rec.unplanned).toBe(false)
  })

  it('refuse un retrait sur une catégorie qui n’est pas de l’épargne', async () => {
    await expectRefused(alice.collection('transactions').create({ ...base(), category: ids.categories, withdrawal: true }))
  })

  it('refuse de passer en retrait une dépense, ou de déplacer un retrait hors de l’épargne', async () => {
    await expectRefused(alice.collection('transactions').update(ids.transactions!, { withdrawal: true }))
    const w = await alice.collection('transactions').create({ ...base(), category: ids.livret, withdrawal: true })
    await expectRefused(alice.collection('transactions').update(w.id, { category: ids.categories, withdrawal: true }))
    await expectRefused(alice.collection('transactions').update(w.id, { category: ids.categories }))
    const back = await alice.collection('transactions').update(w.id, { category: ids.categories, withdrawal: false })
    expect(back.withdrawal).toBe(false)
  })

  it('accepte de marquer une dépense comme imprévue', async () => {
    const rec = await alice.collection('transactions').update(ids.transactions!, { unplanned: true })
    expect(rec.unplanned).toBe(true)
  })
})

describe('couleur des groupes et suppression d’une ligne', () => {
  it('un groupe accepte une couleur du design system, vide par défaut', async () => {
    const g = await alice.collection('category_groups').create({ user: ids.users, name: 'Projets', kind: 'variable', order: 9 })
    expect(g.color).toBe('')
    const colored = await alice.collection('category_groups').update(g.id, { color: 'chart-6' })
    expect(colored.color).toBe('chart-6')
    await expectRefused(alice.collection('category_groups').update(g.id, { color: '#ff0000' }))
    await expectRefused(bob.collection('category_groups').update(g.id, { color: 'chart-2' }))
  })

  it('une ligne se supprime en un lot avec ses opérations, prévus et relevés', async () => {
    const me = ids.users
    const c = await alice.collection('categories').create({ user: me, group: ids.category_groups, name: 'À supprimer', color: 'chart-4', order: 50, archived: true })
    const t = await alice.collection('transactions').create({ user: me, category: c.id, date: '2026-10-03 12:00:00.000Z', amount: 1200, source: 'manual' })
    const b = await alice.collection('budgets').create({ user: me, category: c.id, month: '2026-10', amount: 5000 })
    const s = await alice.collection('investment_snapshots').create({ user: me, category: c.id, date: '2026-10-31 12:00:00.000Z', value: 100 })
    // Sans supprimer d'abord ce qui la référence, la ligne ne peut pas partir.
    await expectRefused(alice.collection('categories').delete(c.id))
    const batch = alice.createBatch()
    batch.collection('transactions').delete(t.id)
    batch.collection('budgets').delete(b.id)
    batch.collection('investment_snapshots').delete(s.id)
    batch.collection('categories').delete(c.id)
    await batch.send()
    await expectRefused(alice.collection('categories').getOne(c.id))
  })
})
