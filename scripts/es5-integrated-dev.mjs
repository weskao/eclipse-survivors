import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const vite = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
const args = process.argv.slice(2)
const edition = args.includes('--edition')
// A clean checkout does not include generated music. Keep the hot-reload
// launcher audibly equivalent to the production build, without regenerating
// every soundtrack when restarting an already prepared workspace.
const score = {
  menu: ['eclipse-overture'],
  battle: ['battle-exploration', 'battle-combat', 'battle-intense', 'battle-elite'],
  victory: ['eclipse-victory'],
  defeat: ['eclipse-defeat'],
}
for (const [name, tracks] of Object.entries(score)) {
  if (tracks.every(track => existsSync(new URL(`../public/audio/${track}.wav`, import.meta.url)))) continue
  const script = fileURLToPath(new URL(`./generate-${name}-theme.mjs`, import.meta.url))
  const result = spawnSync(process.execPath, [script], { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
const child = spawn(process.execPath, [vite, ...args.filter(arg => arg !== '--edition')], {
  stdio: 'inherit',
  env: {
    ...process.env,
    VITE_ES5_EDITION: edition ? '1' : '0',
    VITE_ES5_INTEGRATED: edition ? '0' : '1',
    VITE_ES2_UNLOCKED: edition ? '0' : '1',
    ...(edition ? { VITE_ES5_ARCHIVE_PREVIEW: '0' } : {}),
    VITE_ES4_HALL: '1',
    VITE_ES2_FIREBASE_EMULATOR: '0',
  },
})
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
child.on('error', err => { console.error(err); process.exitCode = 1 })
child.on('exit', (code, signal) => { process.exitCode = code ?? (signal === 'SIGINT' ? 130 : 1) })
