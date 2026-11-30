<script setup lang="ts">
import { useId } from 'vue'

withDefaults(defineProps<{ hot?: boolean }>(), { hot: false })
// Gradient ids must stay unique when several cards are featured at once.
const uid = useId()
</script>

<template>
  <span v-if="hot" class="es2-mode-hot" data-es2-mode-hot>
    <svg class="es2-mode-hot-fire" viewBox="0 0 24 28" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient :id="`${uid}-glow`" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#ffb347" stop-opacity=".75"/>
          <stop offset="1" stop-color="#ff6a1f" stop-opacity="0"/>
        </radialGradient>
        <!-- Real flames cool from the base upward: dark ember red at the rim, fading smoky tip. -->
        <linearGradient :id="`${uid}-outer`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ff7a2e" stop-opacity=".35"/>
          <stop offset=".3" stop-color="#ff5119"/>
          <stop offset=".72" stop-color="#d9300f"/>
          <stop offset="1" stop-color="#8e1909"/>
        </linearGradient>
        <linearGradient :id="`${uid}-middle`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffc247" stop-opacity=".7"/>
          <stop offset=".5" stop-color="#ff9a24"/>
          <stop offset="1" stop-color="#ff6c12"/>
        </linearGradient>
        <radialGradient :id="`${uid}-core`" cx="50%" cy="78%" r="70%">
          <stop offset="0" stop-color="#fffef4"/>
          <stop offset=".45" stop-color="#fff1a3"/>
          <stop offset="1" stop-color="#ffc64c" stop-opacity=".85"/>
        </radialGradient>
      </defs>
      <ellipse class="es2-mode-hot-glow" cx="12" cy="22.5" rx="11" ry="5.5" :fill="`url(#${uid}-glow)`"/>
      <path class="es2-mode-hot-flame es2-mode-hot-flame-outer" :fill="`url(#${uid}-outer)`"
        d="M12 .8C13.6 4.6 16.4 6.4 16.9 10.2C17.6 8.9 18 7.4 17.8 5.9C21.4 9.6 23 14.4 22.3 18.6C21.6 23.9 17.4 27.2 12 27.2C6.6 27.2 2.2 23.8 1.8 18.6C1.4 14.6 3.4 11.3 5.6 8.8C5.5 10.6 6.2 12 7.4 12.6C7.3 8.3 9.6 4.6 12 .8Z"/>
      <path class="es2-mode-hot-flame es2-mode-hot-flame-middle" :fill="`url(#${uid}-middle)`"
        d="M12.6 7.2C14.4 10.4 17.6 12.6 18.1 16.6C18.6 21.6 15.8 25.6 12 25.6C8.2 25.6 5.6 22.8 5.8 19C6 16.2 7.6 14.4 8.8 12.4C9 14.2 9.8 15.2 10.8 15.6C10.6 12.6 11.4 9.8 12.6 7.2Z"/>
      <path class="es2-mode-hot-flame es2-mode-hot-flame-core" :fill="`url(#${uid}-core)`"
        d="M12.2 14.2C13.6 16.6 15.6 18.4 15.6 21.2C15.6 23.8 14 25.4 12 25.4C10 25.4 8.4 23.8 8.6 21.4C8.8 19 11 17.2 12.2 14.2Z"/>
      <circle class="es2-mode-hot-ember" cx="7" cy="15" r=".9" fill="#ffc86b"/>
      <circle class="es2-mode-hot-ember" cx="16.5" cy="13" r=".7" fill="#fff0b3"/>
      <circle class="es2-mode-hot-ember" cx="11.5" cy="11" r=".6" fill="#ff8c39"/>
    </svg>
    <span class="es2-mode-hot-label">HOT</span>
  </span>
</template>

<style>
/* One shared gutter for corner badges, whether featured or not.
   HOT never changes a card's padding, height, width or content tracks. */
.es2-menu .es2-expedition-board .es2-mode-grid,
.mode-selector .mode-grid {
  --es2-hot-overhang:12px;
  row-gap:calc(var(--es2-hot-overhang) + 5px);
  padding-block-start:calc(var(--es2-hot-overhang) + 1px);
}
.es2-mode-hot[data-es2-mode-hot] {
  position:absolute; inset-block-start:calc(0px - var(--es2-hot-overhang,12px)); inset-inline-end:8px; z-index:1;
  display:inline-flex; align-items:center; justify-content:center; gap:5px;
  box-sizing:border-box; overflow:hidden; white-space:nowrap; pointer-events:none;
  padding:1px 7px 1px 5px; height:22px; border:1px solid #ffc278; border-radius:4px 9px 4px 9px;
  background:linear-gradient(155deg,#b53c17,#722018 70%,#9a3219);
  color:#fff4d2; font:900 12px/1.1 var(--es2-font-numeric),system-ui,sans-serif; letter-spacing:.08em;
  text-shadow:0 1px 2px #481309,0 0 4px #ff9b45; box-shadow:inset 0 1px 2px #ffd18b80,0 0 9px #ff752d65;
}
.es2-mode-hot-fire {
  display:block; width:16px; height:18px; flex:none; overflow:hidden;
  filter:drop-shadow(0 0 1.5px #ffb04a) drop-shadow(0 0 3px #ff5a1c99);
}
.es2-mode-hot-label { position:relative; z-index:1; }
/* Base-anchored flicker: the tip sways and stretches most, volume stays roughly constant.
   Co-prime durations keep the three layers from ever syncing into a visible loop. */
.es2-mode-hot-flame {
  transform-box:fill-box; transform-origin:50% 100%;
  animation:es2-mode-hot-flame-outer 1.7s ease-in-out infinite;
}
.es2-mode-hot-flame-middle { animation-name:es2-mode-hot-flame-middle; animation-duration:1.13s; animation-delay:-.4s; }
.es2-mode-hot-flame-core { animation-name:es2-mode-hot-flame-core; animation-duration:.79s; animation-delay:-.2s; }
.es2-mode-hot-glow { animation:es2-mode-hot-glow 2.3s ease-in-out infinite; }
.es2-mode-hot-ember {
  transform-box:fill-box; transform-origin:center; opacity:0;
  animation:es2-mode-hot-ember 1.45s cubic-bezier(.3,.6,.6,1) infinite;
}
.es2-mode-hot-ember:nth-of-type(2) { animation-name:es2-mode-hot-ember-alt; animation-delay:-.51s; animation-duration:1.81s; }
.es2-mode-hot-ember:nth-of-type(3) { animation-delay:-1.03s; animation-duration:1.62s; }
.es2-mode-hot::after {
  content:''; position:absolute; inset:0; pointer-events:none;
  background:linear-gradient(115deg,transparent 35%,#fff4bc85 50%,transparent 65%);
  transform:translateX(-120%); opacity:0;
  animation:es2-mode-hot-sweep 3.8s ease-in-out infinite;
}
@keyframes es2-mode-hot-flame-outer {
  0%,100% { transform:scale(1,1) skewX(0); }
  18% { transform:scale(.96,1.06) skewX(-4deg); }
  33% { transform:scale(1.03,.95) skewX(2deg); }
  52% { transform:scale(.97,1.08) skewX(5deg); }
  70% { transform:scale(1.02,.97) skewX(-2deg); }
  86% { transform:scale(.98,1.04) skewX(3deg); }
}
@keyframes es2-mode-hot-flame-middle {
  0%,100% { transform:scale(1,1) skewX(0); }
  22% { transform:scale(.94,1.09) skewX(5deg); }
  41% { transform:scale(1.04,.93) skewX(-3deg); }
  63% { transform:scale(.96,1.07) skewX(-6deg); }
  81% { transform:scale(1.02,.96) skewX(2deg); }
}
@keyframes es2-mode-hot-flame-core {
  0%,100% { transform:scale(1,1); opacity:1; }
  30% { transform:scale(.92,1.1); opacity:.86; }
  55% { transform:scale(1.05,.94); opacity:1; }
  78% { transform:scale(.95,1.06); opacity:.9; }
}
@keyframes es2-mode-hot-glow {
  0%,100% { opacity:.7; }
  24% { opacity:.95; }
  47% { opacity:.6; }
  71% { opacity:.88; }
}
@keyframes es2-mode-hot-ember {
  0% { opacity:0; transform:translate(0,1px) scale(.8); }
  15% { opacity:.95; }
  50% { transform:translate(-1.2px,-6px) scale(.55); }
  100% { opacity:0; transform:translate(1.4px,-13px) scale(.2); }
}
@keyframes es2-mode-hot-ember-alt {
  0% { opacity:0; transform:translate(0,1px) scale(.8); }
  15% { opacity:.95; }
  50% { transform:translate(1.3px,-5px) scale(.6); }
  100% { opacity:0; transform:translate(-1px,-12px) scale(.2); }
}
@keyframes es2-mode-hot-sweep {
  0%,35% { transform:translateX(-120%); opacity:0; }
  45% { opacity:.6; }
  68%,100% { transform:translateX(120%); opacity:0; }
}
/* No active animation on hidden menu pages, or under reduced-motion/flashing. */
:is([data-es2-reduce-motion="true"], [data-es2-reduce-flashing="true"], .es2-menu[data-es2-menu-page="heroes"], .es2-menu--archive) .es2-mode-hot :is(.es2-mode-hot-flame,.es2-mode-hot-ember,.es2-mode-hot-glow),
:is([data-es2-reduce-motion="true"], [data-es2-reduce-flashing="true"], .es2-menu[data-es2-menu-page="heroes"], .es2-menu--archive) .es2-mode-hot::after { animation:none !important; }
@media(prefers-reduced-motion:reduce),(forced-colors:active) {
  .es2-mode-hot :is(.es2-mode-hot-flame,.es2-mode-hot-ember,.es2-mode-hot-glow) { animation:none; }
  .es2-mode-hot::after { animation:none; }
}
@media(forced-colors:active) {
  .es2-mode-hot[data-es2-mode-hot] { color:CanvasText; background:Canvas; border-color:CanvasText; box-shadow:none; text-shadow:none; }
  .es2-mode-hot-fire { filter:none; }
  .es2-mode-hot-flame { fill:CanvasText; }
  .es2-mode-hot-glow { display:none; }
}
</style>
