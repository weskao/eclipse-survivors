<script setup lang="ts">
import Es2CardInfo from './Es2CardInfo.vue'
const props=defineProps<{ title: string; detailId?: string }>()
const emit = defineEmits<{ open: [id: string] }>()
function openCard(){if(props.detailId)emit('open',props.detailId)}
function openByKey(event:KeyboardEvent){
  if(!props.detailId||event.target!==event.currentTarget||!['Enter',' '].includes(event.key))return
  event.preventDefault()
  openCard()
}
</script>

<template>
  <article class="es2-archive-card" :class="{ 'es2-context-card': !!detailId }"
    :data-es2-context-card="detailId" :tabindex="detailId ? 0 : undefined"
    :aria-haspopup="detailId ? 'dialog' : undefined" @click="openCard" @keydown="openByKey">
    <div class="es2-archive-art"><slot name="art" /></div>
    <strong>{{ title }}</strong>
    <Es2CardInfo v-if="detailId" :id="detailId" :title="title" @open="emit('open', $event)" />
    <slot />
  </article>
</template>
