# ES4 Hall visual and interaction implementation contract

Use the existing Eclipse Survivors dark fantasy art direction. Contemporary game conventions: compact node constellations and focused detail panels rather than dashboard card grids; restrained dark surfaces, engraved metal, meaningful palette by discipline, and legible hierarchy. References are layout inspirations, not copied visual assets.

- Preserve original core research and shared HallGrowthBoard. Add a discrete constellation entry; six medallion-shaped discipline/hero controls, distinct signature geometry, selected-state underline/rim and one action. Avoid repeated oversized rectangular buttons and gratuitous neon glow.
- Mobile: 44px hit targets, safe-area inspector, no forced scrolling; short landscape side panel; fine pointer hover preview; keyboard arrows, focus and Escape. Maintain selected category and per-tree node selection.
- Progress: actual rank, requirements, cost, owned vs equipped; no spend on preview. Until authoritative storage and gameplay are ready, show an explicit preview state with disabled transaction. Never simulate success or deduct currency for placeholders.
- Art: 72 canonical 3× transparent WebP icons, each with a stable path and visual brief. The shared HallGrowthBoard and existing vImageShimmer directive/stylesheet own all load, cached, error and reduced-motion behavior. Preserve existing hero identity, ring geometry and rank feedback.
- Motion: finite entry transition, restrained hover, inherited rank progress/Shimmer and transaction-gated celebrations; full motion/flashing alternatives, no endless decorative loops. Each rank and route sound must use existing audio bus. Signature and resonance-specific art/audio remain gated on real unlocks.
- All designs must pass bilingual viewport, text wrap, keyboard, touch and actual audiovisual review. No claimed approval before evidence.

## Completion and asset gate

- The catalog and manifest contain 72 distinct WebP paths. The five legacy nodes reuse existing art through the same HallGrowthBoard. Rank changes, locking, selection, attunement, progress rings and Shimmer are shared UI treatments, not separate raster assets.
- The owner requested WebP-only activation and retirement of the temporary skill icons. Retain individual art briefs and provenance; activation is not device or visual quality approval. On failure use the shared static image placeholder, never substitute an unrelated icon.
- Allow real talent purchases only when the corresponding effect, transaction, persistence and run snapshot are authoritative and tested. WebP-backed functional implementation and actual UI/audio/device acceptance remain required. Never keep an apparently purchasable placeholder or mark the final art checklist complete without reviewing real WebP assets.
- Use the ES4 roadmap and TODO as the work queue. Follow repository TDD: reproduce a failing test locally, implement, rerun, refactor; commit green slices rather than intentionally broken test-only commits. When a check cannot be run, leave its acceptance item unchecked and record the precise limitation. Continue other independent work instead of treating a queued CI as the only remaining action.

## Completed-node visual hierarchy
- Derive completed state from authoritative rank and cap, never a missing price or read-only state. Multi-rank maxed nodes retain a gold MAX plate, full ring, engraved side facets and crown jewel even when not selected or after reload; one-rank unlocks retain a distinct restrained seal and 1/1 (ownership is not attunement). Never recolor or replace the original icon. All share one medallion footprint and one inspector.
- Only the confirmed final purchase animates the permanent crest's finite forging/inscription sequence alongside existing milestone audio and particles. No continuous idle pulse, no fake replay on reload, no geometry or hit-area changes. Reduced-motion/flashing settings keep the permanent visual state while suppressing the animation. Verify both locales, real viewport geometry and final upgrade transitions.

## Ceremony and device QA
The 2026-11-27 Hall refresh adds bounded forge, signature blade and paired convergence overlays; no hit area or game state depends on CSS. Release/equip feedback follows a matching committed selection. Keep long success notices inside the scrollable inspector body, the 44px confirmation outside, and reserve space for the attunement notice. Correctly scope both accessibility flags to effects, never the root. Use the real Chromium/WebKit ES4 browser matrix; do not infer physical-device acceptance from static CSS or browser emulation. WebP visual and physical-device QA remain pending until evidence is recorded.

Shared battle feedback uses seven short scoped Foley cues, finite local impact/sparks, a 250 ms global presentation interval and the existing effect budgets. Shield, arcana, wind, spirit, elite/reward, phantom and blood families are deliberately distinct. This is not individual bespoke animation or art for every passive; keep numeric-only upgrades quiet. No new screen shake, damage or RNG changes.

Core and ascendancy now use one shared tree-entry and rank ceremony path. The keyed ring overlay follows actual medallion geometry in graph and list layouts. Same-rank refreshes do not consume a purchase receipt; hidden boards clear transient effects. The core maximum crest and actual prerequisite activation remain authoritative. No balance or preview-gate changes.
