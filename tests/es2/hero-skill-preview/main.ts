import { createApp } from 'vue'
import { setLocale } from '../../../src/i18n'
import '../../../src/styles/numeric-font.css'
import '../../../src/style.css'
import '../../../src/game/content/accessibility/presentation.css'
import '../../../src/meta/ui.css'
import '../../../src/visual-polish.css'
import '../../../src/settings.css'
import '../../../src/ui-fidelity.css'
import '../../../src/styles/es2/menu.css'
import '../../../src/styles/es2/skill-polish.css'
import HeroSkillPreview from './HeroSkillPreview.vue'

// Separate Vite DEV HTML entry; never imported by the game or release build.
if(import.meta.env.DEV){
  setLocale('zh-TW',{getItem:()=>null,setItem:()=>{}})
  createApp(HeroSkillPreview).mount('#app')
}
