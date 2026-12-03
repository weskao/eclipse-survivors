import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'

const root = new URL('../', import.meta.url)
const dryRun = (...args) => execFileSync('make', ['-n', '-o', 'node_modules', ...args], {
  cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
})

test('phone-rig launches the exact-port LAN preview without live Firebase or an automatic browser open', () => {
  const command = dryRun('phone-rig', 'PORT=5191', 'PNPM=preview-pnpm', 'embers=90')
  assert.match(command, /\?es4HeroRigQa=1/)
  assert.match(command, /VITE_ES2_FIREBASE_EMULATOR=1 VITE_ES2_UNLOCKED=1 preview-pnpm dev --host 0\.0\.0\.0 --port 5191 --strictPort --bypass-lock/)
  assert.doesNotMatch(command, /--open|phone_dev\.py|install/)
})
