import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const vite = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
const args = process.argv.slice(2)
const edition = args.includes('--edition')
const child = spawn(process.execPath, [vite, ...args.filter(arg => arg !== '--edition')], {
  stdio: 'inherit',
  env: {
    ...process.env,
    VITE_ES5_EDITION: edition ? '1' : '0',
    VITE_ES5_INTEGRATED: edition ? '0' : '1',
    VITE_ES2_UNLOCKED: edition ? '0' : '1',
    VITE_ES4_HALL: '1',
    VITE_ES2_FIREBASE_EMULATOR: '0',
  },
})
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
child.on('error', err => { console.error(err); process.exitCode = 1 })
child.on('exit', (code, signal) => { process.exitCode = code ?? (signal === 'SIGINT' ? 130 : 1) })
