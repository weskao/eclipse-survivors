<script setup lang="ts">
import Es2Dialog from './Es2Dialog.vue'
import AudioMuteIcon from '../../AudioMuteIcon.vue'
import Es2Select from './Es2Select.vue'
import Es2Switch from './Es2Switch.vue'
import { es5UiEnabled } from '../../../game/audio/es5-interface'
import { currentLocale, LOCALE_OPTIONS, setLocale, t } from '../../../i18n'
import AccessibilitySettings from '../accessibility/AccessibilitySettings.vue'
import type { AccessibilityPreferences } from '../../../game/content/accessibility/preferences'
const props = withDefaults(defineProps<{
  active: boolean; upgradeEffect: 'soft' | 'still'; cameraShake: boolean; heroHpBar?: boolean; heroXpBar?: boolean
  musicOn?: boolean; sfxOn?: boolean; musicVolume?: number; sfxVolume?: number
  accessibilityPreferences?: AccessibilityPreferences
  temporaryLocale?: boolean | 'chapter'
}>(), { musicOn: true, sfxOn: true, musicVolume: 100, sfxVolume: 100, heroHpBar: true, heroXpBar: true })
const emit = defineEmits<{
  close: []; upgradeEffect: [value: 'soft' | 'still']; cameraShake: [value: boolean]; heroHpBar: [value: boolean]; heroXpBar: [value: boolean]
  musicVolume: [value: number]; sfxVolume: [value: number]; toggleMusic: []; toggleSfx: []
  accessibility: [next: AccessibilityPreferences]
}>()
const temporaryStorage = { getItem: () => null, setItem: () => {} }
function changeLanguage(value: string): void { setLocale(value, props.temporaryLocale ? temporaryStorage : undefined) }
function volume(e: Event): number { return Number((e.target as HTMLInputElement).value) }
</script>
<template>
  <Es2Dialog variant="settings" :active="active" :title="t('遊戲設定')" :subtitle="t('控制聲音、視覺效果與戰鬥體驗')" @cancel="emit('close')">
    <div class="es2-settings">
      <section :aria-label="t('語言設定')">
        <h3>{{ t('語言') }}</h3>
        <div class="es2-language-row"><span>{{ t('介面語言') }}</span>
          <Es2Select id="es2-language" :label="t('介面語言')" :model-value="currentLocale"
            :options="LOCALE_OPTIONS" @update:model-value="changeLanguage" />
        </div>
        <p class="es2-hint">{{ t(temporaryLocale === 'chapter' ? (es5UiEnabled() ? '語言和無障礙設定僅用於本次章節；音訊設定與其他 ES5 模式共用。' : '語言、音訊和無障礙設定只在本次章節試玩生效。') : temporaryLocale ? '訓練場語言設定只在本次頁面生效。' : '初次使用時依系統語言顯示；手動選擇後將記住此瀏覽器的偏好。') }}</p>
      </section>
      <section :aria-label="t('音訊設定')"><h3>{{ t('音訊') }}</h3>
        <div class="es2-slider-row"><button type="button" data-ui-sfx="change" :aria-pressed="!musicOn" :aria-label="t(musicOn ? '靜音背景音樂' : '恢復背景音樂')" @click="emit('toggleMusic')"><AudioMuteIcon channel="music" :muted="!musicOn" /></button>
          <label>{{ t('音樂') }} <output>{{ musicVolume }}%</output><input type="range" min="0" max="100" :value="musicVolume" @input="emit('musicVolume', volume($event))" /></label>
        </div>
        <div class="es2-slider-row"><button type="button" data-ui-sfx="sound-toggle" :aria-pressed="!sfxOn" :aria-label="t(sfxOn ? '靜音遊戲音效' : '恢復遊戲音效')" @click="emit('toggleSfx')"><AudioMuteIcon channel="sfx" :muted="!sfxOn" /></button>
          <label>{{ t('音效') }} <output>{{ sfxVolume }}%</output><input type="range" min="0" max="100" :value="sfxVolume" @input="emit('sfxVolume', volume($event))" /></label>
        </div>
      </section>
      <section  :aria-label="t('畫面與動態效果設定')"><h3>{{ t('畫面與動態') }}</h3><p class="es2-hint">{{ t('技能選擇畫面不觸發鏡頭震動；系統減少動態效果設定會優先套用。') }}</p>
        <div class="es2-setting-option"><span>{{ t('升級動態效果') }}</span><div class="es2-toggle-set" role="group" :aria-label="t('升級動態效果')">
          <button type="button" data-ui-sfx="tab" :aria-pressed="upgradeEffect === 'soft'" @click="emit('upgradeEffect', 'soft')">{{ t('柔和淡入') }}</button>
          <button type="button" data-ui-sfx="tab" :aria-pressed="upgradeEffect === 'still'" @click="emit('upgradeEffect', 'still')">{{ t('完全靜止') }}</button>
        </div></div>
        <div class="es2-setting-option"><span>{{ t('戰鬥時鏡頭震動') }}</span><Es2Switch :checked="cameraShake" :label="t('戰鬥時鏡頭震動')" @toggle="emit('cameraShake', !cameraShake)" /></div>
        <div class="es2-setting-option"><span>{{ t('英雄腳下生命條') }}</span><Es2Switch id="settingsHeroHpBar" :checked="heroHpBar" :label="t('英雄腳下生命條')" @toggle="emit('heroHpBar', !heroHpBar)" /></div>
        <div class="es2-setting-option"><span>{{ t('英雄腳下經驗條') }}</span><Es2Switch id="settingsHeroXpBar" :checked="heroXpBar" :label="t('英雄腳下經驗條')" @toggle="emit('heroXpBar', !heroXpBar)" /></div>
      </section>
      <AccessibilitySettings v-if="accessibilityPreferences" :model-value="accessibilityPreferences"
        @update:model-value="emit('accessibility', $event)" />
    </div>
    <template #actions><button class="es2-primary" type="button" :data-ui-sfx="es5UiEnabled() ? 'managed' : undefined" @click="emit('close')">{{ t('完成設定') }}</button></template>
  </Es2Dialog>
</template>

<style scoped>
.es2-language-row { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,210px);
  align-items: center; gap: .65rem; margin: .65rem 0; }
@media (max-width: 480px) { .es2-language-row { grid-template-columns: minmax(0,1fr); } }
</style>
