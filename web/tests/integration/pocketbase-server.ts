// Lance un PocketBase jetable (base vide, migrations et hooks du dépôt) pour les tests d'intégration.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:net'
import PocketBase from 'pocketbase'

const PB_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../../pocketbase')
const BIN = join(PB_DIR, 'pocketbase')

export const SUPERUSER = { email: 'admin@test.local', password: 'admin-test-1234' }

export interface TestServer {
  url: string
  admin: PocketBase
  stop: () => Promise<void>
}

function freePort(): Promise<number> {
  return new Promise((ok, ko) => {
    const s = createServer()
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as { port: number }).port
      s.close(() => ok(port))
    })
    s.on('error', ko)
  })
}

export async function startPocketBase(): Promise<TestServer> {
  if (!existsSync(BIN)) {
    throw new Error('Binaire PocketBase absent : lancez ./pocketbase/get.sh à la racine du dépôt.')
  }
  const dataDir = mkdtempSync(join(tmpdir(), 'mf-pb-'))
  const common = ['--dir', dataDir, '--migrationsDir', join(PB_DIR, 'pb_migrations'), '--hooksDir', join(PB_DIR, 'pb_hooks')]

  execFileSync(BIN, ['migrate', 'up', ...common], { stdio: 'ignore' })
  execFileSync(BIN, ['superuser', 'upsert', SUPERUSER.email, SUPERUSER.password, ...common], { stdio: 'ignore' })

  const port = await freePort()
  const url = `http://127.0.0.1:${port}`
  const proc: ChildProcess = spawn(BIN, ['serve', '--http', `127.0.0.1:${port}`, '--hooksWatch=false', ...common], { stdio: 'ignore' })

  const deadline = Date.now() + 15_000
  for (;;) {
    try {
      if ((await fetch(`${url}/api/health`)).ok) break
    } catch {}
    if (Date.now() > deadline) throw new Error('PocketBase ne répond pas')
    await new Promise((r) => setTimeout(r, 100))
  }

  const admin = new PocketBase(url)
  admin.autoCancellation(false)
  await admin.collection('_superusers').authWithPassword(SUPERUSER.email, SUPERUSER.password)

  return {
    url,
    admin,
    stop: async () => {
      proc.kill('SIGTERM')
      await new Promise((r) => proc.once('exit', r))
      rmSync(dataDir, { recursive: true, force: true })
    },
  }
}
