import { createApp, defineAsyncComponent } from 'vue'
import { hallFeature } from './game/content/meta/hall-feature'
import { cloudRuntime } from './cloud/cloud-runtime'
import App from './App.vue'
import './styles/numeric-font.css'
import './style.css'

// The game is never blocked on storage or service worker availability.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(new URL('./hall-image-cache.js', document.baseURI), {
    updateViaCache: 'none',
  }).catch(() => {})
}

const apex = import.meta.env.DEV && import.meta.env.VITE_ES5_APEX === '1' && hallFeature().playable && cloudRuntime().mode !== 'emulator'
createApp(apex ? defineAsyncComponent(() => import('./components/es5/ApexPlaytest.vue')) : App).mount('#app')
