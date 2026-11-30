---
paths:
  - "src/assets/**"
  - "src/components/**"
  - "src/game/render/**"
  - "scripts/es2/**"
  - "scripts/generate-*"
---

# Image-first asset workflow — Eclipse Survivors

Applies to every feature that needs images: characters, enemies, bosses, scenes, props, skill icons, VFX, animations, previews. Procedure lives in the [es-asset-runtime](../skills/es-asset-runtime/SKILL.md) skill; these are the hard constraints.

1. **Asset first, in two stages.** For every new player-facing illustration, first create a temporary, locally owned SVG and register its final-art brief in `TODO.md` before connecting the consumer. This is a functional layout/identity/geometry placeholder, not the visual design of the finished art. Keep existing approved WebPs unchanged; do not downgrade them. Where a new animation/atlas needs multiple poses or gameplay geometry, the SVG placeholder must use the established visual contract without inventing final frames or changing collision rules. The final production artwork must be independently authored, converted and verified under [webp-assets.md](webp-assets.md). No chat-only art or unused files count as applied.
2. **Code second.** Connect the committed placeholder through the existing shared asset resolver/catalog or typed Vite import, then exercise the actual UI/Canvas/gameplay path. Never bind temporary SVG paths directly in each consumer. Follow the architecture and migration contract below; final imagery replaces the binding without rewriting the consumer. An image sitting in a folder or isolated gallery is not applied.
3. **Spritesheets.** Use verified per-frame source rectangles, direction/pose order and alpha bounds from the full-resolution original. **Never guess the grid, cut into a neighboring frame, stretch a whole contact sheet as one sprite, or invent missing frames** — repair or re-render bad source frames first. Hitbox/telegraph geometry stays independent of visual pixels.
4. **Acceptance.** Manifest records dimensions, frame geometry, source ID, transparency, SHA-256 and size budget where appropriate. RED → GREEN → REFACTOR tests cover asset presence, mapping, source-rect bounds, atlas direction/state selection and fallback. Review contact sheets and real in-game screenshots (desktop, mobile, reduced motion, visual continuity) before calling art production-ready.
5. **Merge gate.** A functional feature may be integrated with explicitly tracked placeholder art when permitted by its release gate; it is not final art acceptance. A feature requiring approved final art cannot be released as complete while placeholder art remains. Final images, bindings, cleanup and regression tests land together.


## Reusable SVG → authored artwork lifecycle (mandatory)

### Stable asset slots; one owner

- Use the existing domain catalog/resolver and stable semantic asset ID (for example `heroes:shadow-daggers` or `offense-edge`). For UI, use the existing shared card, `Es2SkillSummary`, `HeroPortrait`, or `HallGrowthBoard` as appropriate and `vImageShimmer` for image loading. For combat, use the existing renderer/atlas owner, with unchanged logical bounds, anchors and geometry. Do not introduce a global framework, parallel component, new rendering loop, or per-card format detection.
- Keep one owned binding per asset slot (an explicit typed import or existing catalog entry) that supplies the still URL and optional animated URL, or the existing atlas contract. The placeholder stage binds a local `<id>-placeholder.svg` (in the owning directory or its existing placeholder subdirectory) as the still; omit the animated source until it exists. Consumers receive resolved URLs, never infer extensions, probe the network for files, or switch formats independently. Keep stable dimensions, aspect ratio, alt text, reserved layout, reduced-motion behavior, and content-hashed Vite URLs through the swap. Follow existing public/static asset conventions where relevant; do not create another resolver when one already exists.
- A temporary SVG is explicitly selected while final art is pending, not a load-error fallback for any approved WebP. No SVG-first runtime fallback chain, global format flag, or persistent dual-format branch. Keep functional SVG UI symbols and independent vector telegraph geometry separate from illustration placeholders. Never turn final animated WebP into a permanent HUD cost: use the existing motion policy, static HUD art and bounded cache/texture lifecycle.

### TODO entry required for each asset or independently verifiable batch

Use the template at the top of `TODO.md`. Record stable IDs, all consumer surfaces, exact placeholder and final target paths, native 3× dimensions relative to logical display size, aspect ratio, alpha/anchors and existing reference asset paths. Describe the intended independently authored **full-color, detailed production illustration**: identity, subject/action, materials, palette, lighting, composition, silhouette, visual effects and the existing game's style. A simple SVG is only a placeholder; never instruct the artist to rasterize or trace it as the final art. For animation, describe motion direction, timing, key poses/frames, loop or one-shot behavior, seamless endpoints, static frame, reduced motion and performance budget. Include PNG/GIF authoring handoff if requested; final tracked runtime files remain WebP. Give precise instructions sufficient for a future artist/agent to produce the work without rediscovering the UI or mechanics. For multiple distinct images, specify each image separately. Do not invent reference images or claim visual approval without inspecting them.

### Promotion and retirement

1. Author original high-detail production art against the brief and existing approved references; inspect it at native resolution and actual UI scale. For motion, validate frame count/order, timing, alpha, loop or endpoint and static counterpart. Encode via Polytool in isolated staging and follow the manifest/provenance/size requirements. Commit the final WebP source(s) before switching the binding (or atomically in the same integration commit).
2. Write/update regression tests before switching: the stable ID resolves to the exact final WebP(s), both still/animated paths load, reduced motion remains still, all consumers remain connected, and retired SVG paths no longer exist or appear in runtime imports. For temporarily tracked placeholders, assert the registered file and TODO brief exist. Preserve semantic IDs, layout, save compatibility, accessibility, actual hit geometry and user settings.
3. Switch **only the owning binding** and animation metadata where needed. Delete the temporary SVG and its imports, placeholder-only branches/flags, styling, fallback entries and obsolete tests/manifest references once no consumer uses them. Do not delete shared image shimmer, static WebP decode fallback, functional vector symbols, or provenance required by a separate contract. Never leave the old SVG as error fallback; if the final still fails, use the existing bounded missing-image treatment.
4. Search tracked references (including dynamic maps, CSS, tests, preloads, build manifests and cache lists), validate real assets, run RED → GREEN → REFACTOR, `make verify`, and actual desktop/mobile browser/animation QA. Check off each TODO stage only with its own evidence; a delivered ZIP or green unit test is not real-device visual approval. Record the promotion commit and test/QA evidence. Keep unresolved acceptance items open.
