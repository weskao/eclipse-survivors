<script setup lang="ts">
import { getLocale, t } from '../../../i18n'
import { computed } from 'vue'
import { useTallyValue } from '../../shared/number-tally'
const props=defineProps<{ embers:number }>()
const {value:displayed,reserve}=useTallyValue(()=>props.embers)
const format=computed(()=>new Intl.NumberFormat(getLocale()).format)
</script>
<template>
  <span class="es2-embers" data-es2-ember-wallet>
    <span class="es2-embers-icon" aria-hidden="true">✧</span>
    <span class="es2-embers-copy">
      <strong class="es2-embers-value tally-number" data-es2-ember-value :aria-label="format(embers)" :data-tally-target="format(embers)" :data-tally-reserve="format(reserve)"><span class="tally-number-text">{{ format(displayed) }}</span></strong>
      <span class="es2-embers-label">{{ t('暮光餘燼') }}</span>
    </span>
  </span>
</template>
