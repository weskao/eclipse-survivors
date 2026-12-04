<script setup lang="ts">
import { computed, ref } from 'vue'
import { t } from '../../../i18n'
import { BOSS_DEFINITIONS } from '../../../game/content/bosses/definitions'
import { MYTHIC_RUSH_ORDER } from '../../../game/content/objectives/mythic-rush'
import type { RushReward } from '../../../game/content/objectives/mythic-rush-reward'
import Es2Dialog from '../menu/Es2Dialog.vue'
import Es2ModeSigil from './Es2ModeSigil.vue'

const props = defineProps<{ clears: number; hpPct: number; choose?: (kind: RushReward) => boolean }>()
const emit = defineEmits<{ leave: [] }>()
const next = computed(() => MYTHIC_RUSH_ORDER[props.clears])
const error = ref(false)
const choices = [
  { id: 'heal', icon: '♥', title: '休養', detail: '恢復最多 20% 已損生命' },
  { id: 'upgrade', icon: '✦', title: '強化', detail: '隨機合法升級' },
  { id: 'relic', icon: '◇', title: '聖物', detail: '隨機合法聖物' },
] as const
function claim(kind: RushReward): void {
  error.value = props.choose?.(kind) !== true
}
</script>

<template>
  <Es2Dialog :active="true" :title="t('首領戰間休整')" :subtitle="t('選擇一項獎勵，再繼續戰鬥')" :dismissible="false" mode-theme="boss-rush" wide tone="legendary">
    <div class="rush-intermission" data-rush-intermission :style="{ '--rush-accent': next ? BOSS_DEFINITIONS[next].color : '#e9c17c' }">
      <div class="rush-heading">
        <Es2ModeSigil mode="boss-rush" class="rush-sigil" />
        <div><small>{{ t('神話連戰') }} · {{ clears }}/{{ MYTHIC_RUSH_ORDER.length }}</small>
          <strong v-if="next" data-rush-next>{{ t('下一位首領：{name}', { name: t(BOSS_DEFINITIONS[next].title) }) }}</strong>
        </div>
      </div>
      <ol class="rush-route" :aria-label="t('神話連戰')">
        <li v-for="(id, i) in MYTHIC_RUSH_ORDER" :key="id" :data-rush-boss="id" :data-status="i < clears ? 'cleared' : i === clears ? 'next' : 'pending'" :aria-current="i === clears ? 'step' : undefined" :style="{ '--boss-accent': BOSS_DEFINITIONS[id].color }">
          <span aria-hidden="true">{{ i < clears ? '✓' : i + 1 }}</span><strong>{{ t(BOSS_DEFINITIONS[id].title) }}</strong>
          <small>{{ t(i < clears ? '連戰已擊敗' : i === clears ? '連戰下一位' : '連戰待挑戰') }}</small>
        </li>
      </ol>
      <div class="rush-rewards">
        <button v-for="choice in choices" :key="choice.id" :data-rush-choice="choice.id" type="button" data-ui-sfx="managed" :disabled="choice.id === 'heal' && hpPct >= 100" @click="claim(choice.id)">
          <span class="rush-reward-icon" aria-hidden="true">{{ choice.icon }}</span>
          <strong>{{ t(choice.title) }}</strong><small>{{ t(choice.detail) }}</small>
        </button>
      </div>
      <p v-if="error" role="alert">{{ t('此獎勵目前無法領取，請選擇其他項目。') }}</p>
      <small class="rush-note">{{ t('神話連戰僅透過戰間獎勵成長，不發放永久獎勵。') }}</small>
    </div>
    <template #actions><button type="button" class="rush-leave" data-rush-leave data-ui-sfx="managed" @click="emit('leave')">{{ t('返回大廳') }}</button></template>
  </Es2Dialog>
</template>

<style scoped>
.rush-intermission{display:grid;gap:clamp(10px,2vw,20px);min-width:0;color:#f5e9d3}
.rush-heading{display:flex;align-items:center;gap:12px;min-width:0;padding:12px;border:1px solid color-mix(in srgb,var(--rush-accent) 45%,#695a49);border-radius:12px;background:radial-gradient(ellipse at left,color-mix(in srgb,var(--rush-accent) 16%,#151b2a),#141927 75%);animation:rush-arrive .36s ease-out both}
.rush-sigil{flex:0 0 48px;width:48px}
.rush-heading>div{display:grid;gap:4px;min-width:0}
.rush-heading small,.rush-note{font-size:clamp(11px,.8rem,15px);color:#c8bbad}
.rush-heading strong{font-size:clamp(15px,2.3vw,22px);color:var(--rush-accent);overflow-wrap:anywhere}
.rush-route{margin:0;padding:0;list-style:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.rush-route li{display:grid;justify-items:center;align-content:start;gap:4px;text-align:center;padding:8px 4px;border:1px solid #ffffff26;border-radius:8px;min-width:0;color:#c8bbad}
.rush-route li>span{display:grid;place-items:center;width:26px;height:26px;border:1px solid currentColor;border-radius:50%;font-weight:800;font-variant-numeric:tabular-nums}
.rush-route li>strong,.rush-route li>small{font-size:clamp(11px,.8rem,14px);overflow-wrap:anywhere}
.rush-route li[data-status="cleared"]{color:#d8e8ce;border-color:#819b6b}
.rush-route li[data-status="next"]{color:var(--boss-accent);border-color:var(--boss-accent);background:color-mix(in srgb,var(--boss-accent) 10%,transparent)}
.rush-route li[data-status="cleared"]>span{animation:rush-seal .4s ease-out both}
.rush-rewards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.rush-rewards button{display:grid;justify-items:center;align-content:center;gap:5px;min-height:92px;min-width:0;padding:10px 6px;border:1px solid #b99c72;border-radius:10px;background:linear-gradient(160deg,#29364a,#172235);color:inherit;font:inherit;cursor:pointer;overflow-wrap:anywhere;transition:transform .16s ease,border-color .16s ease;animation:rush-arrive .35s ease-out both}
.rush-rewards button:nth-child(2){animation-delay:.04s}.rush-rewards button:nth-child(3){animation-delay:.08s}
.rush-reward-icon{font-size:28px;line-height:1;color:#e9c17c}.rush-rewards button:first-child .rush-reward-icon{color:#efa5a5}
.rush-rewards button small{font-size:clamp(11px,.8rem,14px);color:#d6c8b4}
.rush-rewards button:disabled{opacity:.5;cursor:not-allowed}
.rush-rewards button:focus-visible,.rush-leave:focus-visible{outline:2px solid #e9c17c;outline-offset:2px}
@media (hover:hover) and (pointer:fine){.rush-rewards button:not(:disabled):hover{transform:translateY(-2px);border-color:#ffe8a8}}
.rush-note{text-align:center;overflow-wrap:anywhere}
.rush-intermission p[role="alert"]{margin:0;color:#ffc4ab}
.rush-leave{min-height:44px;padding:8px 18px;border:1px solid #b99c72;border-radius:8px;background:#202b3d;color:#f5e9d3;font:inherit;cursor:pointer}
@media(max-width:480px){.rush-route{grid-template-columns:repeat(2,minmax(0,1fr))}.rush-rewards{grid-template-columns:1fr}.rush-rewards button{grid-template-columns:32px 1fr;text-align:left;justify-items:start;min-height:54px;gap:2px 8px}.rush-reward-icon{grid-row:span 2}}
@media(max-height:480px) and (orientation:landscape){.rush-intermission{gap:8px}.rush-heading{padding:5px 8px}.rush-sigil{width:32px;flex-basis:32px}.rush-route li{padding:4px}.rush-rewards button{min-height:56px;padding:5px}.rush-reward-icon{font-size:20px}}
@keyframes rush-arrive{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@keyframes rush-seal{from{transform:scale(.72)}to{transform:scale(1)}}
@media(prefers-reduced-motion:reduce){.rush-intermission *{animation:none!important;transition:none!important}}
:global([data-es2-reduce-flashing="true"]) .rush-intermission *{animation:none!important}
</style>
