---
paths:
  - "src/components/es2/hud/**"
  - "src/components/GameHud.vue"
  - "src/components/TouchControls.vue"
  - "src/styles/es2/hud.css"
  - "src/styles/es2/low-health.css"
  - "src/game/input.ts"
  - "src/game/content/accessibility/**"
---

# Combat HUD and touch-control layout

Extends the always-loaded `ui-responsive-layout.md` for the in-run HUD.

- Hero foot HP/XP tracks use independent default-on, browser-persisted settings (`eclipseHeroHpBar`, `eclipseHeroXpBar`). Show the HP track only below full health or while its existing heal/damage animation is settling; hide it at settled full HP. Keep the XP track visible even at zero XP when enabled. Hide both on menu/result/death, preserve fixed positions when either is disabled, and reuse the animated shared hero HP painter rather than duplicating it. Paint foot readouts once after world/cast VFX so later effects cannot cover them; retain the old 56px red HP and cyan XP tracks, and a readable empty XP rim. Test layer order, damage/healing, zero XP, independent switches and real device viewports. The dash ring and low-health HUD warnings remain independent. Verify persistence, bilingual switches, live rendering and track bounds.
- Prioritize combat: HP, real boss health, timer and input controls stay visible. Do not permanently obscure the center battlefield with secondary objectives or status details.
- Mobile portrait <=700px: use the single existing CombatHud information drawer; start collapsed and allow explicit expand, close, outside-pointer dismissal, Escape, resize/orientation dismissal.
- On touch tablets up to 1100 CSS px, reuse the same information drawer so the permanent equipment bar never competes with joystick, dash or hero special actions. Pointer-capable desktops retain their full HUD.
- Do not clone UI projections, notices, timers or simulation systems. Reuse authoritative HUD content and modal components.
- Respect the configured handedness (existing persisted joystick side) and touch scale in every viewport, including desktop Q. Touch targets must reach at least 44 CSS px; keep special action clear of dash/joystick.
- Reward/upgrade/relic/legendary pickers freeze simulation, not physical movement ownership. Track movement keydown/keyup through the picker and keep the existing joystick pointer until its own up/cancel; closing a picker resumes held movement without a second press. Real focus loss, orientation change, leaving the run and genuine pointer release reset input. A browser toolbar resize alone is not a release.
- Movement may start on unobstructed battlefield canvas with touch/pen; never acquire an interface control's pointer. Secondary touch/pen Q and dash activate on pointerdown, deduplicate synthesized clicks, retain native keyboard/mouse activation, and never cancel another finger's movement. Test all six hero casts, both handedness settings, release during pickers and portrait/landscape.
- Compact phone portrait/landscape and touch-tablet HUD: omit the decorative hero eyebrow “ECLIPSE · 英雄” from layout flow, so name/level, HP and XP move up. Preserve low-health warning text, the portrait, all real vitals and desktop branding. Use the dedicated responsive CSS class, not a blanket hide of shared eyebrow elements.
- Avoid touching character identity, character assets or combat engine for HUD-only layout changes.

- Win and defeat reports use the same final equipped-skill snapshot captured at settlement. List only earned ranks with existing still WebP art, rarity and evolution markers, plus the run hero's Q ability (no fabricated rank). Use one click/tap/keyboard-accessible inline detail panel with the canonical localized description; never add a competing modal or scrollport. Keep mobile controls and result action dock accessible, and reset selection per run.

- Result skill inspection: fine mouse hover previews without clicking; click pins until repeated click, explicit close or a different selection. A pinned detail must survive pointer exit, hover on other icons and page changes. Touch uses click/tap only. At most six icons (including Q) per page, at most two rows, single detail panel, no cumulative list height or hover-trigger recentering. Reset on a new run.
