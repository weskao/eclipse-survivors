<script setup lang="ts">
import { computed } from 'vue'
import { ART_URLS } from '../../../game/art'
import { isFactionMonster, type EnemyMonsterId } from '../../../game/monster-catalog'
import { FACTION_MASTER_URLS } from '../../../game/render/es2/production-factions'
import { WORLD_ART } from '../../../game/render/es2/production-world'
import { t } from '../../../i18n'
import { vImageShimmer } from '../../shared/image-shimmer'

const props = defineProps<{ id: EnemyMonsterId; label: string }>()
const portrait = computed(() => {
  const id = props.id
  if (!isFactionMonster(id)) {
    return { src: ART_URLS[id === 'warlock' ? 'wizard' : id] }
  }
  const master = FACTION_MASTER_URLS[id]
  return {
    src: master ?? WORLD_ART.enemies[id].body,
    size: master ? '300% 200%' : '600% 100%',
  }
})
const label = computed(() => t('{name} 插畫', { name: t(props.label) }))
</script>
<template>
  <span v-if="portrait.size" v-image-shimmer="portrait.src" data-monster-portrait class="es2-archive-atlas" role="img"
    :aria-label="label" :style="{ backgroundImage: 'url(' + portrait.src + ')', backgroundSize: portrait.size, backgroundPosition: 'left top' }" />
  <img v-else v-image-shimmer="portrait.src" data-monster-portrait :class="{ 'es2-warlock-portrait': id === 'warlock' }"
    :src="portrait.src" :alt="label" loading="lazy" decoding="async" />
</template>
