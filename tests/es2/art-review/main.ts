import { createApp, h } from 'vue'
import { setLocale } from '../../../src/i18n'
import '../../../src/styles/numeric-font.css'
import '../../../src/styles/es2/menu.css'
import Es2DevArtGallery from '../../../src/components/es2/menu/Es2DevArtGallery.vue'

if (import.meta.env.DEV) {
  const query = new URLSearchParams(location.search)
  setLocale(query.get('lang') === 'en' ? 'en' : 'zh-TW', {getItem:()=>null,setItem:()=>{}})
  const view = query.get('view') === 'monsters' ? 'monsters' : 'achievements'
  document.body.style.cssText='margin:0;background:#111923;overflow:auto;touch-action:pan-y'
  createApp({render:()=>h('div',{class:'es2-system',style:'box-sizing:border-box;max-width:1100px;margin:auto;padding:12px'},[
    h('nav',{style:'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px'},[
      h('a',{href:'?view=ui',style:'color:#e5c48e;padding:12px'},'UI · 17'),
      h('a',{href:'?view=monsters',style:'color:#e5c48e;padding:12px'},'World art · C104'),
    ]),
    h(Es2DevArtGallery,{view}),
  ])}).mount('#app')
}
