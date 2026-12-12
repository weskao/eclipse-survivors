import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const env = {
  ...process.env,
  VITE_ES5_EDITION: '1',
  VITE_ES5_INTEGRATED: '0',
  VITE_ES5_ARCHIVE_PREVIEW: '0',
  VITE_ES4_HALL: '1',
  VITE_ES2_UNLOCKED: '0',
  VITE_ES2_FIREBASE_EMULATOR: '0',
}
for (const name of ['menu', 'battle', 'victory', 'defeat']) {
  const script = fileURLToPath(new URL(`./generate-${name}-theme.mjs`, import.meta.url))
  const result = spawnSync(process.execPath, [script], { stdio: 'inherit', env })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
const vite = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
const result = spawnSync(process.execPath, [vite, 'build', '--outDir', 'dist-es5'], { stdio: 'inherit', env })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
