import { createApp } from 'vue'
import App from '../../../src/App.vue'
import { createEngine } from '../../../src/game/engine'
import '../../../src/styles/numeric-font.css'
import '../../../src/style.css'

// Separate DEV entry; the engine independently validates Hall, unlock and emulator policy.
if (import.meta.env.DEV && import.meta.env.VITE_ES2_UNLOCKED === '1' && import.meta.env.VITE_ES2_FIREBASE_EMULATOR !== '1') {
  createApp(App, { engine: createEngine({ buildLab: true }) }).mount('#app')
}
