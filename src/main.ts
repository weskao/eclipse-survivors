import { createApp } from 'vue'
import App from './App.vue'
import './styles/numeric-font.css'
import './style.css'

// The game is never blocked on storage or service worker availability.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(new URL('./hall-image-cache.js', document.baseURI), {
    updateViaCache: 'none',
  }).catch(() => {})
}

createApp(App).mount('#app')
