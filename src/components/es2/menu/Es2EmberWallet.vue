<script setup lang="ts">
import { getLocale, t } from '../../../i18n'
import { computed, ref, watch } from 'vue'
import { tallyBetween, useTallyClock } from '../../shared/number-tally'
const props=defineProps<{ embers:number }>()
const {progress,begin}=useTallyClock()
const from=ref(props.embers)
const to=ref(props.embers)
const displayed=computed(()=>tallyBetween(from.value,to.value,progress.value))
watch(()=>props.embers,next=>{
  from.value=displayed.value
  to.value=next
  begin(450)
})
const format=computed(()=>new Intl.NumberFormat(getLocale()).format)
</script>
<template>
  <span class="es2-embers" data-es2-ember-wallet>
    <span class="es2-embers-icon" aria-hidden="true">✧</span>
    <span class="es2-embers-copy">
      <strong class="es2-embers-value tally-number" data-es2-ember-value :aria-label="format(embers)" :data-tally-target="format(embers)"><span class="tally-number-text">{{ format(displayed) }}</span></strong>
      <span class="es2-embers-label">{{ t('暮光餘燼') }}</span>
    </span>
  </span>
</template>
