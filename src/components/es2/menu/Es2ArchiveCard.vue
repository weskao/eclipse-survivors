<script setup lang="ts">
import { computed } from 'vue'
import Es2CardInfo from './Es2CardInfo.vue'
import { es5UiEnabled } from '../../../game/audio/es5-interface'

const props = defineProps<{ title: string; detailId?: string; unknownMessage?: string }>()
const emit = defineEmits<{ open: [id: string] }>()
const unknown = computed(() => props.unknownMessage !== undefined)
const visibleTitle = computed(() => unknown.value ? '???' : props.title)
const visibleDetailId = computed(() => unknown.value ? undefined : props.detailId)
function openCard() {
  if (visibleDetailId.value) emit('open', visibleDetailId.value)
}
function openByKey(event: KeyboardEvent) {
  if (!visibleDetailId.value || event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return
  event.preventDefault()
  if (!es5UiEnabled()) openCard()
  else if (!event.repeat) (event.currentTarget as HTMLElement).click()
}
</script>

<template>
  <article class="es2-archive-card" :class="{ 'es2-context-card': !!visibleDetailId, 'es2-locked': unknown }"
    :data-es2-context-card="visibleDetailId" :tabindex="visibleDetailId ? 0 : undefined"
    :aria-haspopup="visibleDetailId ? 'dialog' : undefined" :data-ui-sfx="visibleDetailId ? 'inspect' : undefined"
    @click="openCard" @keydown="openByKey">
    <div class="es2-archive-art">
      <span v-if="unknown" class="es2-archive-glyph" aria-hidden="true">?</span>
      <slot v-else name="art" />
    </div>
    <strong>{{ visibleTitle }}</strong>
    <Es2CardInfo v-if="visibleDetailId" :id="visibleDetailId" :title="visibleTitle" @open="emit('open', $event)" />
    <p v-if="unknown">{{ unknownMessage }}</p>
    <slot v-else />
  </article>
</template>
