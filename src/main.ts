import { createApp, defineAsyncComponent } from 'vue'
import App from './App.vue'
import './styles/numeric-font.css'
import './style.css'

// The game is never blocked on storage or service worker availability.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(new URL('./hall-image-cache.js', document.baseURI), {
    updateViaCache: 'none',
  }).catch(() => {})
}

const entry = import.meta.env.VITE_ES5_EDITION === '1' || (import.meta.env.DEV && import.meta.env.VITE_ES5_INTEGRATED === '1')
  ? defineAsyncComponent(() => import('./components/es5/Es5IntegratedPlaytest.vue')) : App
createApp(entry).mount('#app')
