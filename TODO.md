# TODO — Eclipse Survivors

## ES4 — Hero skeletal animation (QA_PENDING)

Target `feature/es4-adventurer-hall-skill-ecosystem`. Production acceptance requires
the exact hero and facing, native 3× detail, complete motion and real Battle Scene
evidence. Existing Canvas weapons, sprite atlases and portraits remain the fallback.

- [x] Trace and visually compare all six canonical battle sources at baseline `ad612673`: the original class WebPs and the active specialization idle/guard atlas cells.
- [x] Verify tracked review batches 97–100 and 102 against metadata: 74 RGBA WebPs match byte counts, dimensions and SHA-256, with 21 passing review tests. Both historical Batch 101 local archives pass ZIP integrity; their candidate redraws have no runtime approval.
- [x] Identify the native density gaps: legacy Knight 340×345, Ranger 336×390 and Wizard 327×390 fail at least one nominal 3× display axis. Existing 448px specialization cells were resized from ~313px source art.
- [x] Add a joint hierarchy with parent-relative transforms, ordered paint, rigid children, continuous gait sampling and 100ms interrupted-pose blending; focused rig and gait tests pass.
- [x] Route the selected hero to one body owner in the actual renderer and preserve reduced-motion and same-character fallback; six RED/GREEN renderer regressions pass.
- [x] Mount the review registry behind DEV, `es4HeroRigQa=1` and the directional migration switch. Ignore late imports after unmount. Release builds exclude the review query and atlases.
- [x] Verify the Knight canonical E idle partition, sword/shield sides, ground contacts and RGBA atlas fingerprint. `QA_PENDING`.
- [x] Verify the Ranger canonical E idle partition, bow socket, separate held projectile and RGBA atlas fingerprint. `QA_PENDING`.
- [x] Verify the Wizard canonical E idle partition, staff socket, separate held effect and RGBA atlas fingerprint. `QA_PENDING`.
- [x] Verify the Shadowblade canonical E and S idle partitions, dagger sides, ground contacts and RGBA atlas fingerprints. `QA_PENDING`.
- [x] Verify the Spirit Summoner canonical E and S idle partitions, staff-facing occlusion, ground contacts and RGBA atlas fingerprints. `QA_PENDING`.
- [x] Verify the Crimson Paladin canonical E, S, W and N idle partitions, anatomical right sword and left shield, direction-specific occlusion and RGBA atlas fingerprints. `QA_PENDING`.
- [x] Generate six hidden-material swatches against the exact canonical battle sources, process with bare `towebp`, and verify native crop dimensions, decoded alpha, source and output hashes. Kept as uncalibrated `QA_PENDING` source material.
- [x] Bound the selected hero's cache to three facing atlases and verify least-recently-used eviction, cleanup on clock rewind/hero switch and suppression in the menu with RED/GREEN regressions.
- [x] Register and verify native 3× idle and ordinary runs for all eight facings of all six heroes in guarded development Battle Scene desktop and portrait cases.
- [x] Register and verify all 48 exact native basic attack/cast directions and all 48 Q directions in guarded desktop and portrait Battle Scene.
- [x] Wire an empty, default-off approved native registry separately from DEV review, with full-hero admission and an opt-in 12 MiB aggregate decoded texture reservation. This does not approve any art or change the per-file release limit.
- [x] Integrate the exact native 3× authored art and all 480 required hero/facing/motion combinations in guarded development Battle Scene; preserve canonical identity, part pivots, exact atlas checksums, handedness and original gameplay effects. See `docs/art-review/es4-hero-rig/README.md` at `d86c846e`.
- [x] Validate the complete Knight rig across all eight directions and all ten native motion states in desktop and portrait development Battle Scene. Review evidence: `d86c846e`; no production promotion.
- [x] Validate the complete Ranger rig across all eight directions and all ten native motion states in desktop and portrait development Battle Scene. Review evidence: `d86c846e`; no production promotion.
- [x] Validate the complete Wizard rig across all eight directions and all ten native motion states in desktop and portrait development Battle Scene. Review evidence: `d86c846e`; no production promotion.
- [x] Validate the complete Shadowblade rig across all eight directions and all ten native motion states in desktop and portrait development Battle Scene. Review evidence: `d86c846e`; no production promotion.
- [x] Validate the complete Spirit Summoner rig across all eight directions and all ten native motion states in desktop and portrait development Battle Scene. Review evidence: `d86c846e`; no production promotion.
- [x] Validate the complete Crimson Paladin rig across all eight directions and all ten native motion states in desktop and portrait development Battle Scene. Review evidence: `d86c846e`; no production promotion.
- [ ] Verify per-hero weapon/shield grip, aiming and projectile release, all six Q sequences, movement, anticipation, execution, recovery, hurt/knockback, death and victory with unchanged simulation.
- [ ] Verify parts, direction handoffs, ground contacts and secondary clothing motion at actual battle scale, including interruption, safe atlas fallback and deliberate failure.
- [ ] Verify cleanup through restart, hero switch, reduced motion, unmount, and context failure. Check texture reuse, draw calls, memory and sustained browser frame time versus the existing renderer.
- [ ] Inspect Chromium and WebKit desktop, tablet, mobile portrait and landscape across quality presets and Reduced Motion.
- [ ] Run the full test, typecheck, build, release and browser verification for the integrated revision. Inspect the matching GitHub CI result, including WebKit Hall.
- [ ] Verify physical iOS and Android controls, art, safe areas, audio continuity, sustained FPS, peak/retained memory, thermal and battery behavior.
- [ ] Promote only fully accepted native art, exact facings and complete poses to the production registry.

## ES4 — Boss skeletal animation roadmap (all four Bosses; QA_PENDING)

Target branch: `feature/es4-adventurer-hall-skill-ecosystem`. Check an individual task immediately after it is actually completed and record its commit, CI run or visual/device evidence. Never check an entire stage because a candidate asset, prototype or isolated test exists. Preserve all existing TODO sections.

### Stage 01 — Shared switch and routing
- [x] Add one persisted opt-in `bossSkeletalAnimation` switch (default off), bilingual settings and shared presentation-policy routing; implementation `7ddeb1c1`.
- [x] Implement classic fallback for disabled switch, reduced motion, unsupported rig/phase, missing textures and GPU failure; implementation `7ddeb1c1` (runtime browser QA separately pending).
- [ ] Verify immediate toggling, saved-setting migration/reset, all four Boss identities, no double body draw, and unchanged simulation/attack timing in real battles.

### Stage 02 — Common animation player
- [x] Implement initial Pixi Container/Sprite hierarchy and deterministic idle, move, windup, attack, recover and hurt sampling for Abyss P2; `7ddeb1c1`.
- [x] Shared P2 registry routes all four Boss identities through one global switch and per-ID lazy asset cache; each preserves fallback for disabled/reduced motion and unsupported states.
- [ ] Extend rig registry/attachment schema to P1/P3 and validate all states; no Boss-specific switches.
- [x] Implement per-rig 100ms visual-only crossfade on body-pose transitions; reset across clock rewind or gaps above 250ms; isolated interruption and steady-state regression checks passed. No second ticker.
- [ ] Validate interruption blending in real battles, directional movement, stable anatomical joints and normalized scales; use the authoritative encounter clock.
- [x] Feed the actual encounter attack ID to the opt-in skeletal presentation across windup, release, and the impact-driven recovery; all 25 attack definitions have distinct bounded provisional arm profiles. Focused controller/rig regressions cover exact ID, continuous endpoints, and interrupted blending. Visual choreography sign-off remains open.
- [x] Add Vite-DEV exact-query render ownership telemetry and a browser QA matrix for all four boss IDs and all three phases. Assert that each body is painted once, that P1/P3 preserve the canonical atlas, and that the opt-in, Reduced Motion, and failed required texture take the correct paths. No candidate activation.
- [x] Add Frost P2 selection cases and repair settings switch regression (previous CI #46488883982 expected seven switches, now eight including the new opt-in). Full suite pending.
- [ ] Add focused RED/GREEN regression tests for loading, ownership, state transitions, interruption and fallback.

### Stage 03 — Abyss Monarch
- [x] Deliver and import Batch 39 nine PNG-derived WebP parts and manifest; remote tree `29cca540` contains all nine, QA_PENDING.
- [ ] Recompute hashes/decode dimensions, inspect assembled P2 character against the canonical battle phase; correct seams, pivots, scale and native 3× source density.
  - 2026-12-01 independent Batch 39 binary audit at `6626bf2a`: fetched all nine WebP files, recomputed SHA-256 against manifest (SHA-256 implementation checked with the standard abc vector), matched file bytes and RIFF dimensions/alpha flags 9/9. Inspected the nine isolated parts and four canonical battle phase atlases; possible colored edge artifacts, assembled joint alignment and actual native 3× display density remain unverified. Keep this item unchecked until assembly and corrections are verified.
- [ ] Author and validate P1/P3 rigs and phase-specific attachments; implement all actual phase-specific attack motions, transform and death.

### Stage 04 — Mesh and secondary motion
- [ ] Add bounded cloth mesh deformation and weights; prevent stretched seams, detached joints and unstable silhouettes.
- [ ] Add reusable hand/weapon/wing sockets, skill-specific curves and motion blending; avoid unnecessary IK or dependencies until justified.

### Stage 05 — Frost Sovereign
- [x] Batch 40 review-only delivery: nine separated PNG parts (head, torso, cloak, two upper arms, two forearms, staff, crystal), ZIP/README/import.sh/checksums, source pixels and edge-contact metadata, simulated WebP dimension/alpha verification. No native 3× or runtime approval implied.
- [x] Batch 40 remote inventory: nine WebP paths and manifest confirmed at `5cb43ab4`.
- [x] Batch 40 independently fetched all nine WebP binaries at `5cb43ab4`; recomputed SHA-256, byte counts, RIFF dimensions and alpha flags, 9/9 matched the manifest.
- [ ] Batch 40 assembly/pivot/staff-grip visual review; three source components have edge contact and need inspection before promotion.
- [x] Frost P3 dedicated review batches 49/50 (separate from `candidates/rigs/batch-49` and `batch-50`): remote migration commit `32b48580` contains nine migrated review WebPs and two new 853×902 ice wing WebPs under `docs/art-review/`. Owner's macOS audit confirmed 9/9 + 2/2 WebPs, including decoded dimensions, SHA-256, bytes and alpha bounds; prepare tests 5/5 and joint tests 3/3 passed. Re-running the original one-time migration is unnecessary; existing manifest guard correctly refuses a second migration.
- [ ] Frost P3 wing root separation, canonical shoulder/back overlap, assembled silhouette and native 3× display-density/live motion QA. Whole wing mounts and preview pivots remain provisional; no runtime activation.
- [x] Implement opt-in Frost P2 rigid rig route using shared registry and per-ID lazy cache; staff is a provisional hand attachment. Full CI and live visual verification pending.
- [ ] Author realistic, canonical ice-armored hood, torso, cloak, upper/forearms and staff parts (Batch 40 onwards); record native 3× part density and pivots.
- [ ] Assemble P1/P2/P3, all eight body states and every actual attack; verify staff/hand attachment and ice VFX synchronization.

### Stage 06 — Infernal Titan
- [x] Batch 41 review-only ZIP delivered: nine PNG components, provenance, source-edge metadata, README/import.sh/checksums; simulated alpha-preserving WebP preparation passed. Native 3×, knee articulation and live assembly not approved.
- [x] Batch 41 remote inventory and independent binary verification: all nine WebP hashes, byte counts, RIFF dimensions and alpha flags match manifest at `15060d8b`.
- [x] Implement opt-in Titan P2 rigid rig using shared registry and provisional hip/arm pivots; alternating rigid-leg swing during movement. Full live visual/CI acceptance pending.
- [ ] Correct joint alignment, cell-edge artifacts, knee segmentation and native detail before promotion.
- [ ] Author realistic canonical lava-rock armor, core, horns, upper/forearms, hands, thighs and lower legs/feet with joint overlap.
- [ ] Assemble P1/P2/P3; heavy locomotion, punches, slams, each actual attack, transform and collapse; preserve contact hitbox.

### Stage 07 — Eclipse Seraph
- [x] Batch 42 review ZIP delivered: nine transparent PNG parts (head with halo, torso, cloak, upper/forearms, paired whole wings), README/import.sh/checksums; simulated WebP dimensions/alpha verification passed.
- [x] Batch 42 remote import and independent binary verification: all nine WebP hashes, byte counts, RIFF dimensions and alpha flags match manifest at `cb1960e0`.
- [x] Implement opt-in Seraph P2 rigid rig using the shared registry and bounded paired wing sampling; four Bosses now have P2 prototype routes. Isolated routing/wing checks passed; CI and live visual QA pending.
- [x] Deliver Batch 43 review ZIP: five transparent PNG components (halo, paired wing roots and outer wings), original pixel/alpha metadata, README/import.sh/checksums; simulated WebP conversion passed.
- [x] Batch 43 remote import and independent binary verification: 5/5 SHA-256, byte counts, RIFF dimensions and alpha flags match at `a0fb70ad`.
- [x] Implement optional four-piece Seraph wing hierarchy with all-or-nothing loading and original whole-wing fallback; bounded outer flex and shared switch retained. Live joint/pivot QA pending.
- [x] Deliver Batch 44 review-only ZIP: ten original-pixel transparent PNG parts across all four Bosses; README/import.sh/checksums; simulated conversion and local Git commit/push succeeded.
- [x] Repair Batch 44 importer for destructive `towebp`: preserve verified PNGs, convert copies in a separate directory, validate ten WebP and four manifests, and verify simulated local Git commit/push. User macOS retry and remote import remain pending.
- [x] Batch 44 WebP-only importer: verify source hashes before conversion, convert in place in staging, remove remaining temporary PNGs; both destructive and non-destructive simulated converter cases passed with 10 WebP, 4 manifests, zero PNG and matching local test remote HEAD. Actual macOS import pending.
- [x] Batch 44 WebP-only remote import at `a31c4503`: ten WebP, four manifests, zero PNG. Independently recomputed all ten SHA-256 hashes, byte counts, dimensions and alpha flags; all matched.
- [x] Implement optional atomic Seraph head/halo pair with original head fallback, articulated Titan hip/knee parts and original legs fallback, Abyss split robe and Frost/Seraph cloak replacement. Experimental opt-in only; isolated group and motion checks passed.
- [ ] Batch 44 assembled live visual QA: knee/foot contact, robe overlap, halo placement and source-edge artifacts; verify native per-part 3× density and mesh deformation before promotion.
- [x] Batch 45 review ZIP delivered: ten transparent phase attachment PNGs (Abyss P1/P3 and Frost P1/P3), four manifests, README/import.sh/checksums. Both destructive and non-destructive simulated converter + local Git push passed with zero committed PNG.
- [x] Batch 45 remote WebP-only import at `c8557f42`: ten WebP, four manifests, zero PNG. Independently recomputed all ten SHA-256 hashes, byte counts, RIFF dimensions and alpha flags; all matched.
- [ ] Batch 45 remaining P1/P3 parts and phase-specific art/anchor validation. Three source-edge contacts; no incomplete phase activation.
- [x] Batch 46 review ZIP delivered: twelve transparent original-pixel PNG parts for Titan and Seraph P1/P3, four manifests, README/import.sh/checksums. Both destructive and non-destructive converter simulations completed local Git commit/push, twelve WebP and zero PNG.
- [x] Batch 46 remote WebP-only import at `79b43446`: twelve WebP, four manifests, zero added PNG. Independently fetched all twelve binaries; SHA-256, byte counts, RIFF dimensions and alpha flags matched the manifest for every part.
- [ ] Batch 46 visual assembly and native 3× density: inspect cutout fringes, pivots, canonical phase identity and remaining phase-specific body/limb attachments. Do not duplicate the embedded Titan core or enable incomplete rigs.
- [x] Batch 47 remote WebP-only import at `3f579ac8`: 60 WebP, eight manifests, zero added PNG; independently fetched all 60 binaries and matched SHA-256 (standard abc test vector verified), byte counts, RIFF dimensions and alpha flags 60/60. The corrected importer uses bare `towebp` inside each isolated staging directory; owner confirmed successful import.
- [x] Batch 48 remote WebP-only import at `fa84b389`: four higher-resolution torso WebPs and four manifests, zero added PNG. Independently recomputed SHA-256 (standard abc test vector verified), byte counts, RIFF dimensions and alpha flags for all four; 4/4 matched. Original-crop dimensions 416–515 × 643–647 px including guards. Visual inspection confirms isolated torsos, but integrated cloth and shoulders may overlap separate pieces; native-density and assembled pivot approval remain pending.
- [x] Batch 49 PNG handoff prepared: eight original-resolution selected parts across Abyss/Frost/Seraph phases 1 and 3 (two Seraph torsos, four cloaks, two Frost staves); six manifests, README, importer, checksums and preview. ZIP integrity, checksum and Bash syntax passed. Bare `towebp` interface simulated with both destructive and non-destructive converters; each committed 8 WebP, 6 manifests, 0 PNG and pushed to a local test remote with matching HEAD. No production runtime changes; owner import, native 3× density and joint/edge QA still pending.
- [x] Batch 50 PNG handoff prepared: 28 selected original-pixel transparent parts and seven manifests (four high-resolution Titan P1 leg attachments; 24 paired Abyss/Frost/Seraph P1/P3 upper/forearm attachments). Source PNG dimensions/alpha bounds/SHA-256, ZIP integrity and Bash syntax verified. Bare `towebp` simulated with destructive and preserving converters: both produced 28 WebP, 7 manifests, zero PNG, successful local Git commit/push and matching remote HEAD. QA_PENDING, no runtime activation; Titan P3 feet were rejected for inconsistent silhouette, and remaining joint/native-density verification is required.
- [x] Batch 49/50 attachment inventory at `a235d79f`: 8 + 28 WebP files, 6 + 7 manifests, no PNG in the two candidate rig directories; owner confirmed import. Independent binary re-audit remains separate.
- [x] Batch 51 PNG handoff prepared: six original-pixel transparent attachments (Titan P3 paired thighs/shins and waist, Seraph P1 front robe), two manifests, README/importer/checksums. ZIP checksum verified. Importer RED reproduced repeated-import failure; GREEN local Git remote tests passed for destructive and preserving bare `towebp` simulations, including unchanged repeat import and corrupted-file refusal. QA_PENDING, no runtime activation; native density, pivots and assembly remain outstanding.
- [x] Batch 51 remote inventory at `9d28fa38`: six WebPs and two manifests, zero PNG in candidate rig batch-51; owner reported import. Independent remote binary re-audit remains pending.
- [x] Batch 52 PNG handoff prepared: eight original-pixel transparent P3 attachments, four manifests, README/importer/checksums (Titan four paired arms, Frost two provisional integrated wing-root pieces, Abyss eclipse halo, Seraph front robe). Re-inspected canonical battle atlas for each boss and removed foreign white blob from left Titan upper arm with recorded manual alpha mask. ZIP and source checksums verified; reused Batch 51 importer and passed full local Git remote simulation with bare destructive/preserving converters, repeat import and corrupted RIFF refusal. QA_PENDING, no runtime activation; native-density, pivots and assembly pending.
- [x] Batch 52 remote import at `3b764087`: eight WebP and four manifests, zero PNG; independently fetched all eight WebP binaries and recomputed SHA-256 (standard abc vector passed), byte counts, RIFF dimensions and alpha flags; 8/8 matched. Decoded alpha and assembly QA remain separate.
- [x] Batch 53 PNG handoff prepared: eight original-pixel transparent attachments and three manifests (Titan P1 paired upper/forearms and alternate waist; Abyss P1 halo/front robe and P3 orb). Canonical battle atlases re-inspected. Selected connected-alpha components with 3px fringe and 12px guard; no resizing. Frost/Seraph unsuitable wing-root candidates rejected. ZIP, SHA256SUMS and Bash syntax passed; reused idempotent bare-towebp importer and verified first import, unchanged repeat, corrupt RIFF refusal and actual local test Git push for both deleting and preserving converter simulations. QA_PENDING, no runtime activation; art density, proportions, pivots and assembly unapproved.
- [x] Batch 53 remote import at `45bc52f1`: eight WebP and three manifests, zero PNG; independently fetched all eight WebP binaries and recomputed SHA-256 (standard abc vector passed), byte counts, RIFF dimensions and alpha flags; 8/8 matched. Decoded alpha and assembly QA remain separate.
- [x] Batch 54 PNG handoff prepared: eleven original-pixel transparent attachments and four manifests (Seraph P1 four separated root/outer wings, Seraph P3 two alternate whole wings plus faceless hood and halo, Frost P3 two outer ice blade clusters, Abyss P3 front robe). Canonical battle atlases inspected; P1 fringe alpha below 32 removed to clear false saturated colors. No resampling; SHA256SUMS, ZIP and shell syntax verified. Reused idempotent bare-towebp importer: both destructive/preserving converter simulations passed first import, repeat, corruption refusal and local Git push (11 WebP, 4 manifests, zero PNG). QA_PENDING; no runtime activation; true Frost/P3 Seraph root separation, joint fit, density and canonical proportions still pending.
- [x] Batch 54 remote import at `ad612673`: eleven WebP and four manifests, zero PNG; independently fetched all eleven WebP binaries and recomputed SHA-256 (standard abc vector passed), byte counts, RIFF dimensions and alpha flags; 11/11 matched. Decoded alpha and assembly QA remain separate.
- [x] Batch 55 PNG handoff prepared: eight original-pixel transparent attachments and three manifests (Seraph P3 four separated root/outer wings, Frost P3 two compact alternate shoulder/wing mounts, Abyss P3 paired floating crescents). Canonical battle atlases inspected; weak alpha and saturated exterior fringe removed from Seraph parts. ZIP, checksums and shell syntax verified; reused idempotent bare-towebp importer, both destructive/preserving local conversion simulations passed first import, repeat, corruption refusal and local Git push (8 WebP, 3 manifests, zero PNG). QA_PENDING; no runtime activation, native density or pivot approval. Frost mounts include short blades and require joint fit review.
- [x] Batch 56 PNG handoff prepared: two original-pixel transparent Frost attachments and two manifests (P1 full-length staff 426×1545, P3 floating crystal study 349×564, including 12px guards). Canonical four-boss atlases re-inspected at `e5e1e487`; rejected generated heads that changed character identity. ZIP checksums and Bash syntax passed; reused idempotent bare-towebp importer, independently exercised first import, repeat, corrupt RIFF refusal and local Git push with both destructive/preserving converter simulations (2 WebP, 2 manifests, zero PNG). QA_PENDING; no runtime activation or native 3× approval. The crystal is an art study, not a gameplay mechanic. Batch 55 candidate directory absent at checked HEAD; verify owner import before marking complete.
- [x] Batch 55/56 remote inventory at `d0bbce4b`: 8 + 2 WebP and 3 + 2 manifests, zero PNG in respective candidate directories. Independent binary re-audit remains pending.
- [x] Batch 57 PNG handoff prepared: four original-pixel transparent P1 attachments, two manifests (Seraph faceless head and independent halo, Frost crystal and hand-grip study). Canonical battle atlases inspected; weak alpha fringe removed, no resizing. ZIP, SHA-256 and shell syntax verified; fixed accidental SHA algorithm substitution before delivery. Local test Git remotes passed first import, repeated import, corruption refusal and push for both destructive and preserving bare-towebp simulations. QA_PENDING; no runtime activation or native-density/assembly approval. Grip contains a short handle and is a study only, not an overlay on existing staff.
- [x] Batch 58 PNG handoff prepared: eight original-pixel transparent attachments, four manifests (Abyss P1/P3 three matching robe segments per phase; Frost P1 mantle study; Seraph P1 front-facing robe study). Canonical four-boss atlases inspected at `e6cffc29`. Segmented original robe sources with tapered masks and 12px overlaps beneath the center panel; neutral alpha support exactly equals selected source for both phases. Local standalone HTML cloth swing preview included; not a runtime integration. ZIP/checksums/Bash syntax and both bare-towebp local Git remote simulations passed first import, repeat no-op and corrupt-file refusal (8 WebP, 4 manifests, zero PNG). QA_PENDING; seams, pivots, native density and motion still require approval. Titan halo generation rejected. Batch 57 candidate directory still absent at checked HEAD `d462bcbe`.
- [x] Batch 57 remote import at `f992b992`: four WebP and two manifests, zero PNG. Independently fetched all four binaries and matched SHA-256 (standard abc vector passed), byte counts, RIFF length/dimensions and alpha flags 4/4. Batch 58 was not found in the checked complete tree; retain pending import.
- [x] Batch 59 PNG handoff prepared: two Infernal Titan independent rear ring studies for P2/P3 (788×775 and 937×887 original-pixel crops including 12px guards), two manifests, README, importer, checksums. Re-inspected four canonical battle atlases at `f992b992`; cleaned connected alpha and saturated fringe, center fully transparent, no resizing. ZIP, checksums and shell syntax verified. Both deleting/preserving bare-towebp simulations passed actual local Git commit/push, repeat no-op and corrupt RIFF refusal. QA_PENDING; no runtime activation or native-density/pivot approval. Compare canonical ring silhouette/overlap and ensure embedded ring not drawn twice.
- [x] Batch 58 remote import at `0c4a66f0`: eight WebP, four manifests, zero PNG. Independently fetched all eight binaries, recomputed SHA-256 (standard abc vector passed), verified RIFF length, dimensions, byte counts and alpha flags 8/8. Batch 59 not found at checked HEAD; import remains pending.
- [x] Batch 60 PNG handoff prepared: four original-pixel transparent attachments, two manifests (Seraph P2 robe-front; Frost P3 front/left/right robe), canonical four-boss atlas inspected at `0c4a66f0`. Connected alpha cleanup and 12px guards; no resizing. ZIP/checksums/Bash syntax passed. Bare-towebp destructive/preserving converter simulations both passed local Git commit/push, repeat no-op, corrupt RIFF refusal (4 WebP, 2 manifests, 0 PNG). Included standalone Titan P1/P3 assembly review generator with two fixture tests passed, and inspected local partial composition of 19 actual candidate PNGs; head/torso Batch 46 not available in local workspace, full canonical joint fit pending. QA_PENDING; no runtime changes or native-density approval.
- [x] Batch 59 remote import at `870da08b`: two WebP, two manifests, zero PNG. Independently fetched both binaries and recomputed SHA-256 (standard abc vector passed); RIFF length, dimensions, byte counts and alpha flags matched 2/2. Batch 60 candidate directory not present at checked HEAD.
- [x] Batch 61 PNG handoff prepared: four original-pixel transparent ornament studies and two manifests (Frost P2 paired ice arcs; Seraph P3 paired ribbons). Canonical four-boss atlases and all 12 phase attachment inventories inspected at `870da08b`; connected-alpha cleanup, 12px guards, no resizing. ZIP/checksums/Bash syntax passed. Bare-towebp deleting/preserving simulations passed first import, repeat no-op, corrupt RIFF refusal and actual local Git commit/push (4 WebP, 2 manifests, zero PNG). QA_PENDING; optional art studies, no gameplay or runtime changes; verify silhouette, attachment pivots, z-order, native density, and avoid duplicating embedded ornaments.
- [x] Batch 61 remote import at `88adc28c`: four WebP, two manifests, zero PNG. Independently fetched all four binaries and verified SHA-256 (standard abc vector passed), RIFF length, byte counts, dimensions and alpha flags 4/4. Batch 60 absent in checked complete tree; import remains pending.
- [x] Batch 62 PNG handoff prepared: nine original-pixel transparent lower-robe segments and three manifests (Abyss P2, Frost P1/P2; left/right/center per phase). Canonical battle atlases inspected at `88adc28c`; rejected unrelated second generation. Waist cut excludes shoulder region, 12px overlaps under center, 12px exterior guards, no interpolation. All three neutral alpha-support reconstructions match cleaned source; overlap alpha/color equivalence and dynamic seams not certified. ZIP/checksums/Bash syntax passed; bare-towebp destructive/preserving converter simulations passed local Git push, repeat no-op and corrupt RIFF refusal (9 WebP, 3 manifests, zero PNG). QA_PENDING; native density, anatomical fit, pivots, motion and runtime activation remain unapproved.
- [x] Batch 60/62 remote imports at `d64ab5b4`: 4 + 9 WebP, 2 + 3 manifests, zero PNG in these candidate directories. Independently fetched all 13 binaries and matched SHA-256 (standard abc vector passed), RIFF length, byte counts, dimensions and alpha flags 13/13.
- [x] Batch 63 PNG handoff prepared: nine original-pixel transparent Seraph lower-robe panels and three manifests (P1/P2/P3 left/right/center). Canonical four-boss atlases and phase attachment inventory inspected at `d64ab5b4`. Deliberate waist cut y=235, alpha threshold 32 and 12px guards; overlaps only in fully opaque center pixels; exact neutral PNG RGBA reconstruction verified against cleaned source 3/3. No resizing. ZIP/checksums/Bash syntax passed; both bare-towebp converter simulations passed actual local Git commit/push, repeat no-op and corrupt RIFF refusal (9 WebP, 3 manifests, zero PNG). QA_PENDING; no runtime changes; WebP visual seams, dynamic mesh, canonical proportions, pivots and actual native 3x density remain unapproved.
- [x] Batch 63 remote import at `d5e33025`: nine WebP, three manifests, zero PNG. Independently fetched all nine binaries and matched SHA-256 (standard abc vector passed), RIFF length, byte counts, dimensions and alpha flags 9/9.
- [x] Batch 64 PNG handoff prepared: two original-pixel alternative P3 attachments (Frost faceless ice hood 854×889, Abyss orb 589×543), two manifests. Canonical atlases and existing heads inspected at `d5e33025`; rejected unrelated second generation. Source RGB checkerboard required matte removal; head hard matte with two crown apertures cleared, orb estimated soft alpha. 12px guards, no resizing. ZIP/checksums/Bash syntax passed; bare-towebp preserving/deleting lossless simulations passed actual local Git push, repeat no-op and corrupt RIFF refusal (2 WebP, 2 manifests, zero PNG). QA_PENDING; matte fringes, silhouette, pivots, actual native 3x density and assembly not approved. No runtime changes.
- [x] Batch 64 remote inventory and binary audit at `6492f1a6`: two WebP, two manifests, zero PNG. Independently fetched both binaries and matched SHA-256 (standard abc vector passed), RIFF length, byte counts, dimensions and alpha flags 2/2. Visual matte and native density not approved.
- [x] Batch 65 PNG handoff prepared: six original-pixel P1 arm alternatives and two manifests (Abyss paired upper/forearms 447–483 × 639–678 px, Frost paired forearms 180 × 344–345 px). Canonical battle atlases inspected at `6492f1a6`. Connected alpha cleanup >=128, 2px fringe >=96, 12px guards, no interpolation. Frost crystallization is stronger than canonical P1; no matched new upper arms, not a complete new rig. ZIP/checksums/Bash syntax verified. RED old verifier rejected six parts, GREEN revised count passed; both bare-towebp deleting/preserving simulations passed local Git push, repeat no-op and direct corrupt RIFF verifier refusal. Local test remote URL lookup shim used only for simulation. QA_PENDING; no runtime changes; elbow fit, staff grip, dynamic motion and native 3x density unapproved.
- [x] Batch 66 PNG handoff prepared: five original-pixel P3 attachment alternatives and two manifests (Abyss paired upper/forearms 471–490 × 631–666 px; Frost full staff 330×1038 px). Canonical four-boss battle atlases and existing batch 50/49 arm/staff dimensions inspected at `4571aacb`; unrelated Seraph generation rejected except usable Frost staff; alpha connected components >=128 with 2px fringe >=96, 12px guards, no interpolation. ZIP, SHA256SUMS and Bash syntax verified. RED previous six-part verifier rejected five inputs; GREEN updated count passed. Bare-towebp deleting/preserving lossless simulations passed actual local Git push, repeat no-op and direct corrupt RIFF refusal (5 WebP, 2 manifests, 0 PNG); local fixture origin URL shim only. QA_PENDING, no runtime changes or native-density/pivot approval. Batch 65 still absent at checked HEAD `4571aacb`; retain pending import.
- [x] Batch 69 Frost P3 remote inventory at `da19ec16`: four WebPs and one manifest. Recomputed SHA-256 and matched the decoded dimensions and exact 12 px alpha bounds for every part. Joint assembly and native runtime density remain unverified; no runtime activation.
- [x] Batch 70 Seraph P1/P3: independently redraw and encode eight original-resolution upper/forearm attachments, with phase-specific materials, anatomically distinct side orientations, 12 px guards, exact decoded WebP alpha and manifest hashes. No separate handoff package. Existing battle renderer unchanged by candidate import.
- [x] Add explicit, Vite-DEV-only Seraph P1/P3 rig preview with two pinned, all-or-nothing 12-layer recipes; browser captures cover move/windup/attack/recover for both. Adjust P1 shoulder/elbow and P3 wing hinge after reviewing first capture; reduced motion, broken required layer and classic unstaging verified. Preview remains QA_PENDING and does not ship to production.
- [ ] Batch 70 assembled shoulders and elbows: verify seam overlap and believable anatomy through relaxed, charging, active, recoil, recovery and phase transitions at true display size; validate weapon/robe/wing follow-through and reject any broken pose.
- [x] Batch 71: reauthor three P2 rear-cloth candidates (Abyss, Frost, Seraph), match canonical materials and verify exact alpha, bounds, original pixel height and SHA-256. Each exceeds the 703 px provisional height floor without resizing.
- [ ] Calibrate Batch 71 rear-cloth anchors and width, then compare rest, motion and mantle/robe overlap in authentic 1× gameplay. Current active prototype textures remain unchanged.
- [x] Batch 72: reauthor three candidate P2 torsos and one Frost P2 staff. Exact WebP alpha, bounds, and digest verified; all clear the nominal height screen and retain phase materials. Runtime integration and calibrated grip/joint QA remain pending.
- [x] Batch 73: reauthor Seraph P1/P3 rear robe layers at original high resolution and retain exact alpha through WebP encoding. Record silhouette measurements against Batch 47; full native 3× and visual approval remain pending.
- [x] Pin Batch 73 rear robes in the Seraph DEV P1/P3 preview. Verified phase-specific HTTP decode plus movement/windup/release/recovery in desktop and portrait, and same-boss canonical fallback with the required robe blocked. Production switch and assets remain unchanged.
- [x] Add exact-query DEV Battle controls to select a Boss/phase and start an explicitly wired candidate. Validate from the UI without relying on browser console commands, and verify the controls are absent without the query.
- [x] Add separate Abyss P1/P3 QA_PENDING rigs with phase-specific arm pivots, P3-only crescent/orb layers and atomic fallback. Actual desktop and portrait move/windup/release/recover frames captured; no production change, final material/pivot/native-density approval remains open.
- [x] Batch 74: draw two original-resolution Titan P1/P3 waist candidates; check received dimensions, exact alpha retention and metadata. P3 length is intentional; live foot and knee clearance as well as runtime integration are pending.
- [x] Add separate Titan P1/P3 QA_PENDING rigs with anatomical shoulder/elbow/hip/knee hinges, one embedded core and P3 halo. Desktop and portrait move/windup/attack/recover verified; foreign/missing art and reduced motion fail to the original atlas. Check unobstructed full motion and portrait framing separately.
- [x] Batches 75/76: native original pixels for three Abyss and two Frost phase-specific major art replacements, exact WebP alpha and hashes. The actual joint/display envelope and runtime replacement tests are still pending.
- [x] Batch 77: author original acted Frost phase heads retaining the same face and individually matched left/right greaves; verify alpha preserves the transparent bounds exactly. Pin them in the strict DEV recipes only.
- [x] Add separate Frost P1/P3 QA_PENDING rigs, with a calibrated Phase 1 staff grip and distinct empty-handed Phase 3 ice-wing rig. Inspect four poses on desktop and portrait; failed required layer and reduced motion retain the same-boss original atlas. Full natural-motion and 3× acceptance remains open.
- [x] Verify all four actual encounters change P1 → P2 → P3 through the real controller. During each transform the original same-boss atlas takes body ownership, and a phase-specific DEV request cannot paint previous-phase parts. This proves fallback only, not new articulated transformation/death.
- [x] Lift the local HP bar above verified painted candidate geometry in the explicit DEV preview. Four P3 in-game checks read body and bar in the same frame, plus a focused regression for classic/failure behavior; standard HUD and player-facing anchors are unchanged.
- [x] Pin all three Batch 75 replacements in the strict Abyss P1/P3 DEV previews. Real desktop and portrait 1× receipts captured move/windup/release/recover and same-boss atlas fallback when the required torso was unavailable. Crescents, authored phase motion and production sign-off remain open.
- [x] Batch 78: original-pixel P3 Abyss paired magic crescents replace plated candidates in the strict DEV path. Distinct side orientations, exact decoded alpha and dimensions, required-pair fallback. Production unchanged; full motion and native-density sign-off remain separate.
- [x] Add separate DEV-only incoming P3 joint motion for all four same-actor encounters. Desktop/portrait paint and midpoint samples use the real HP transition; tested default and missing-layer routes stay classic. Full visual acceptance remains open.
- [x] Add separate DEV-only same-actor P1→P2 preview using existing P2 prototypes; latch ready/fallback before the transform paints. P2 native-density and full visual acceptance remain open.
- [x] Add DEV actual-hit checks for all four P1/P2 bodies; verify nonlethal damage, same-phase hurt/recovery, and reduced-motion atlas fallback.
- [x] Add isolated DEV real-hit death fixture and body paint telemetry; staged Abyss P3 same-boss classic defeat and reduced-motion checks. No new death art or production change.
- [x] Add separate DEV P3 defeat motion for four exact staged candidate bodies, only following recent verified live rig paint. Actual hit, portrait/desktop body and expiry evidence; default, reduced and missing-art paths unchanged. Production acceptance remains open.
- [x] Verify DEV P1/P2 articulated defeat on actual recent same-actor/phase rig paint, with smaller staging-specific joint motion and original art fallback.
- [x] Wire the already-authored Abyss P2 higher-resolution rear cloak and torso in a separate DEV preview with atomic fallback. Existing side robes and final full-rig visual acceptance remain open.
- [x] Wire Eclipse Seraph P2 high-resolution rear robe and torso using original painted vertical bounds and intact wing/halo groups in the staged DEV material preview.
- [x] Wire Frost P2 higher-resolution cloak, torso and staff as a pinned DEV material set with the shaft anchored under the original gauntlet.
- [x] Make the three staged P2 material variants selectable in the existing single-query DEV Boss panel, with classic/current-settings comparison and missing-art fallback.
- [ ] Batch 47/48 native-resolution and phase assembly gate: Batch 47 sources are only 86–229 × 113–254 px, pivots unset, QA_PENDING. Re-author phase-specific torsos, limbs, staves and robe pieces at verified native density, prioritizing the larger cloth/torso/weapon envelopes; resolve phase-specific floating ornaments and head/halo ownership against the canonical battle art. Do not upscale or activate unapproved parts. Inspect each complete rig in motion.
- [ ] Batch 42/43 source fringes, pivot alignment, actual native 3× density and live assembly visual approval.
- [ ] Author realistic canonical faceless gold/ivory body, crown, halo, wings, arms and robes; segmented feather and cloth assets.
- [ ] Assemble P1/P2/P3; wing and robe motion, actual skills, transform and death, with bounded secondary motion.

### Stage 08 — All Bosses / all phases
- [ ] Complete 4 Bosses × 3 phases × 8 body states (idle/move/windup/attack/recover/hurt/transform/death) with per-skill choreography from encounter definitions, valid transitions and phase attachments.
- [ ] Keep original approved art and selected native frames as fallback/special poses; do not treat a pose study as a completed animation.

### Stage 09 — VFX integration
- [ ] Attach visuals to calibrated hand/staff/core sockets; keep authoritative warning geometry, release timing, damage and collisions unchanged.
- [ ] Verify depth order, alpha, phase/death transitions, pause/resume, reduced flashing and reduced motion.

### Stage 10 — Performance and device quality
- [ ] Reuse existing Pixi context and game frame loop; measure extra composite cost, texture memory, frame-time p95/p99 and bounded allocation; avoid per-frame uploads.
- [ ] Test quality levels, 130-enemy stress, context loss, resize, disposal, mobile portrait/landscape; physical iOS/Android FPS, battery and thermal A/B.

### Stage 11 — Verification and release
- [x] Fix stale install-manifest metadata assertion from CI #46498090978: allow numeric cache-busting query on the exact relative manifest path; preserve the approved icon update and release path checks. Isolated assertion validated; full CI rerun pending.
- [ ] Run focused and full Vitest, typecheck, build, release check and ES4 CI; fix regressions; verify real battle A/B captures on desktop and mobile.
- [ ] Human art/animation acceptance of all required parts and motions; only then promote approved rig assets or change default. Keep unverified assets QA_PENDING.

### Recurring asset handoff and hero Batch 91 follow-up
- [x] Verify that the optional Crimson Paladin Batch 91 atlas and manifest now exist in the tracked tree and that the atlas matches its manifest SHA-256. Four-frame Battle Scene timing and identity remain open below.
- [ ] Confirm Crimson Paladin Batch 91 atlas and manifest at `src/assets/es2/production/heroes/crimson-paladin/candidates/attack-sw-2026-11-30-batch-91/`; missing in tree `29cca540`, despite existing optional loader. Verify actual hashes and four-frame timing before checking this item.
- [x] Hero Batch 92 review record exists at `docs/art-review/hero-batch-92/selection.json` (6 shortlist / 11 hold, no runtime approval); source tree `29cca540`.
- [ ] Hero Batch 93: verify shortlisted candidates against the exact 147px battle art, measure ground anchors, scale and contact/flight, recompute hashes and integrate only complete accepted cycles.

For every new batch: inspect the canonical **in-battle** portrait/atlas and existing candidates before drawing; preserve realistic premium fantasy rendering (not anime, pixel, flat/vector or cartoon), original anatomy, equipment, proportions, palette and handedness. Prefer genuinely independent transparent 3× PNG components/frames, multiple characters per batch when identity permits; use actual maximum per-part displayed dimensions to determine native 3×. No resampling or duplicate poses to satisfy a count. Record provenance, pixel sizes, alpha, anchors and QA status. Deliver PNGs, README.md, import.sh and checksums in a ZIP; the script must use the user's `towebp`, target ES4, verify output, commit/push safely, and keep Terminal open. Supply `eval "$(unzip -p "$HOME/Downloads/<batch>.zip" import.sh)"`. Continue independent code/tests while assets are pending; after each import verify remote files and immediately update the applicable checkboxes only on evidence.

## ES4 whole-app performance optimization

Dedicated branch: `feature/es4-app-performance-optimization`.

- [x] Establish [performance roadmap](docs/performance-optimization.md) and [evidence log](docs/performance-optimization-results.md).
- [x] Implement focused regression-tested bounded tint/particle cache eviction (four retained isolated tests passed).
- [x] Measure minimap batching and revert it after Chromium pixel differences; keep a pixel-preserving draw optimization open.
- [x] Enable existing ES3/ES4 verification workflows for this branch and configure fixed-SHA baseline browser evidence on the same runner.
- [x] Cache menu shade gradients; six retained isolated tests passed, eight real Chromium shade cases have zero changed channels.
- [ ] Complete all remaining roadmap items, including actual browser measurements, Pixi draw calls, simulation, scheduling, asset loading, UI/audio/cloud, full CI and device validation. Do not mark complete until verified.

## ES4 — Body contact damage and unified hero hurt feedback

- [x] Add explicit contact damage tuning for all catalog identities, shared collision damage and immunity gate.
- [x] Add bilingual dossier contact damage field, shared by hover and touch detail.
- [x] Add local body recoil and accessible hit marker for all heroes, without normal-hit camera shake.
- [x] Initial focused contact, hero feedback, render, step and dossier suites passed on ES4 verification run #46434848779 (281 files / 2685 tests passed, 1 skipped; typecheck failed on a circular balance type, subsequently changed to derive faction keys from raw tuning).
- [x] All-identity/mode/shield and bilingual dossier regressions plus typecheck/build/release passed on b64e46a7, ES4 run #46453564285 (281 files, 2726 passed, 1 skipped; Hall WebKit landscape failed separately).
- [x] Browser controls passed at 5 viewports each in Chromium/WebKit on #46453564285.
- [ ] Latest full CI including Hall hit-target regression, RED/GREEN contact proof and real browser contact/130-mob stress evidence.
- [ ] Physical iOS/Android browser, battery/thermal/FPS measurements and human six-hero combat balance/readability playtest.

## Pending artwork — mandatory SVG-to-WebP handoff template

Governing rules: [asset-workflow.md](.claude/rules/asset-workflow.md) and [webp-assets.md](.claude/rules/webp-assets.md). Add a real entry using the following template whenever a new temporary illustration is introduced; this template itself is not an outstanding asset. Reuse the same entry through promotion. Each stage is checked only with evidence. Existing approved WebPs must not be replaced by placeholders.

```markdown
### ART-<stable-id> — <feature / asset name>
- Owner / stable asset ID: <domain catalog or resolver; exact ID>
- Consumers: <all actual UI tabs/cards/HUD/dialogs or renderer/animation states>
- Placeholder: <repo-relative id-placeholder.svg; binding file and symbol>
- Final targets: <exact id@3x.webp; id@3x-animated.webp if applicable; manifest/atlas>
- References: <existing approved art paths and character identity; inspect before generating>
- Production brief: <independently authored high-detail full-color fantasy artwork; subject, pose/action, materials, palette, lighting, composition, silhouette, particles/effects, style; NOT a rasterized SVG>
- Dimensions: <logical W×H, native 3× W×H, aspect, transparency, anchors/safe area, no text or UI border unless required>
- Motion: <static or animation; direction/keyframes, duration/FPS, loop/one-shot, seamless endpoints, static frame, reduced motion and memory/size budget>
- Handoff: <source/PNG/GIF preview if requested; Polytool conversion; final WebP, manifest and provenance>
- [ ] Temporary SVG, stable binding, real consumer and brief implemented; test evidence: <link>
- [ ] Final art independently generated and verified against brief; files/dimensions/decode/hash/animation: <evidence>
- [ ] Final WebP applied through the same binding, all consumers and reduced motion verified; commit: <SHA>
- [ ] Temporary SVG and obsolete placeholder code/imports/branches/styles removed; reference scan and regression: <evidence>
- [ ] Full verification and real desktop/mobile visual/animation acceptance; CI/device evidence: <links or explicit blocker>
```

## Six-hero base art and animation completion (2026-11-27, QA_PENDING)

Audit baseline: `cd719ce9b12e54e8453b3ddfc097fd8ef8cc7e6f`. This is a source/CI inventory, not human visual approval. The existing six heroes have artwork and a render path; this is not proof of complete native-3× motion. Do not count isolated candidate keyframes, generated rig poses, mirrored reuse, or nominal upscaled atlas dimensions as independently authored native frames.

| Hero | Current combat artwork | Native directional motion status |
|---|---|---|
| Knight | Original `src/assets/knight.webp` + rig/weapon layers | Existing functional pipeline; native source resolution and complete independently authored action coverage not verified |
| Ranger | Original `src/assets/ranger.webp` + rig/weapon layers | Same |
| Wizard | Original `src/assets/wizard.webp` + rig/weapon layers | Same |
| Shadowblade | Canonical portrait + split direction/action/special sheets | East 8-frame action strips; DEV candidate running in 7 authored facings plus explicitly opt-in E-to-W reflection |
| Spirit Summoner | Canonical portrait + split direction/action/special sheets | East 8-frame action strips; DEV candidates in 6 run facings; independent W/NW run candidates are present but not admitted |
| Crimson Paladin | Canonical portrait + split direction/action/special sheets | East 8-frame action strips; DEV candidates in all 8 run facings |

The original three WebP headers were inspected: Knight 340×345, Ranger 336×390, Wizard 327×390. At the current nominal renderer DIMS (108×134, 111×144, 117×147), their 3× source envelopes would be 324×402, 333×432, 351×441 respectively. Each falls short in at least one dimension; procedural baking does not add native detail. Actual visible bounds, rig masks and maximum UI display still require review before replacing any original source.

The three specializations have nominal 448px split cells from ~313px sources; the older 384px atlas has ~198px originals. Release non-East active poses hold the directional guard rather than playing complete authored actions. Hurt/death/victory hold the directional idle in the split-sheet path. No automatic portrait reflection is approved for these heroes. DEV preview currently inventories 27 selected four-frame atlases, 21 additional pending atlases, 24 independent keyframes, and separate mirrored review panels. These are distinct from production gameplay admission.

- [x] Inventory the six base hero render paths and distinguish candidate preview from runtime and native-art acceptance.
- [x] Register Batch 40 south shield brace and southeast run launch as review-only candidates; dedicated Hero Candidate Visual Review QA passed 27/27 at the audit baseline.
- [ ] Review original Knight/Ranger/Wizard source resolution, actual pose rendering, equipped weapon handedness and runtime max CSS bounds against the native-3× rule; preserve their existing functional rig unless replacement is warranted.
- [ ] Compare all three specialization candidate sets with their exact canonical portraits (face, hair, costume, equipment, facing and anatomical feet); reject mismatches and reuse valid originals. Preserve QA gates.
- [ ] Review Spirit Summoner independent W/NW run alternatives (batches 8/13 and 6/12); all remain `eligibleForDevWiring: false`. Static visual inspection of W batch 13 and NW batch 12 found metal boots instead of the canonical strapped shoes and changed headpiece/outfit details; NW batch 6 also adds a fox mask and different hairstyle. W batch 8 was inventoried by manifest only. Confirm actual right-hand staff, identity and anchors before admission; do not reflect East.
- [ ] Complete authored specialization run/dash (10), attack/cast (12) and special (8) frames per required facing, including transitions and consistent anchors. The strict eight-independent-direction reference target is 720 active frames across the three heroes; an explicitly approved reflection may reduce newly authored work but must be counted separately. Existing 4-frame candidates and 8-frame legacy sequences are not complete replacements.
- [ ] Complete native idle/ready, hurt, death, victory and recovery sequences; replace existing static/guard fallbacks only after validated art exists.
- [ ] For approved complete sequences, update manifests, measured foot anchors, exact crop geometry and the production renderer together; retain same-character decode fallback, reduced-motion and bounded caches; do not alter attack origins or hitboxes.
- [ ] Verify native source pixels versus displayed bounding dimensions, transparent source edges, unique authored frames, SHA-256, Polytool WebP conversion, actual mobile texture/memory budgets and full gameplay video evidence; retain manual production-art approval gate.
- [ ] Run full test/typecheck/build/release verification and desktop, tablet, phone portrait/landscape browser QA. Baseline integration CI: 1954 passed, 27 failed, 1 skipped; dedicated candidate QA: 27 passed; browser smoke failed. Art gate still blocks all three new heroes.

### Native run candidates — batches 78–81 (2026-11-30, QA_PENDING)

- [x] Batch 78: confirm three Crimson Paladin SW WebP candidates A08–A10 (with source WebPs and manifest) at `e2705936`. Manifest remains review-only.
- [x] Batch 79: maintainer-reported local manifest inventory found 10 Shadowblade SW, 16 Spirit Summoner SW, 10 Crimson Paladin SW and 12 Crimson Paladin N independent entries (48 total; zero approved). This is not visual acceptance.
- [ ] Batch 79: grouped review-page source implemented in `4ae0feda` with navigation in `177f283b` and test-first commit `a62fcf65`. Verify the four groups in the existing DEV page `src/game/render/es2/hero-candidate-preview.html?runReview=crimson-paladin-SW` (other group IDs: shadowblade-SW, spirit-summoner-SW, crimson-paladin-N). Inspect the real 147px panels, decode, hashes and alpha; automated test execution and browser evidence pending. Existing four-frame SW/N gameplay QA clips remain active in DEV; no independent keyframes are admitted.
- [x] Batch 79: visually inspected all 48 independent GitHub WebPs; selected 25 priority candidates and held 23 without deleting originals. Per-frame reasons, provisional phase references and open gaps: `docs/art-review/hero-batch-80/selection.json` (`8573bd20`). No approval, exact anchor or continuous sequence asserted.
- [x] Batch 80: record 25 provisional visual head/hip/foot landmarks in `docs/art-review/hero-batch-80/landmarks.json` (`1f773e6f`); these are estimates, not approved ground anchors or verified contact phases.
- [ ] ES4 hero directional migration: tracked `.env` / `.env.example` default `VITE_HERO_DIRECTIONAL_ANIMATIONS=1`; explicitly registered 27 four-frame clips preferred in DEV and production, missing/unready clip falls back to same-character legacy. `0` disables migration. Renderer, tests and narrow release asset allowlist implemented; full test/build/check-release and desktop/mobile real-game verification pending. Retain `QA_PENDING`; independent keyframes are not admitted by the flag alone. Remove switch after final migration acceptance; keep fallback.
- [ ] Batch 80: select actual alternate-leg contact/passing/flight poses, verify canonical identity and weapon hand, measure stable body scale and per-frame ground anchors (including flight offsets), and establish verified cyclic timing before binding to the existing renderer. Do not infer continuity from manifest IDs or counts.
- [ ] Batch 81+: author only verified gaps; retain existing safe same-character fallbacks and avoid duplicate or unapproved mirrored exports. Keep source provenance, native resolution, runtime admission, reduced motion, lazy decode and mobile memory checks separate from art approval.
- [x] Batches 81–84: confirm 17 additional independent run candidate WebPs and six manifests on `13eb9f3d` after the import staging fix; 65 independent candidates total (15 Shadowblade SW, 19 Spirit Summoner SW, 13 Crimson Paladin SW, 18 Crimson Paladin N), not approved animation frames.
- [x] Batch 92: visually inspect all 17 additional independent run candidates; record per-frame disposition and source manifest provenance in `docs/art-review/hero-batch-92/selection.json`. 6 shortlist / 11 hold, no runtime approval. Existing 48-frame review remains intact. Summoner SW battle atlas binary unavailable in this inspection; compare directly before approval.
- [ ] Batch 93: verify all shortlisted candidates against exact runtime art at 147px, independently recompute hashes, measure actual body scale and anatomical ground anchors, confirm alternating contact/flight and full gait cycles; only then pack and bind a complete sequence.
- [ ] Batch 85: Crimson Paladin SW basic attack remains incomplete. Two generated concept sheets rejected for import (opaque background / core alpha heights 419, 418, 411, 431px below conservative 441px native-detail threshold); four padded review crops are HOLD, not native3x accepted. Other generated results diverged in style or action. Author isolated full-resolution realistic anticipation, strike, follow-through and recovery frames, retain canonical left shield/right sword; do not reflect or activate these drafts.
- [x] Batch 91: visually review all 12 SW attack candidate PNGs (A01–A12) against the original battle art; shortlist A01 → A06 → A03 → A05, retain other candidates. Verify original PNG hashes against remote manifests, pack translated 768px cells in a 1536px RGBA atlas without resize/reflection, add optional SW normal-attack migration binding and regression coverage.
- [ ] ES4 hybrid rig: verify the default-on articulated held-pose fallback for idle, basic attack/cast, hurt, death (kneel only), victory and missing Q art on all three specializations, all eight facings, reduced motion and mobile. This is visual-only procedural motion with baked equipment, not independent limb/weapon art or native-frame acceptance. Flag 0 retains the previous held-cell behavior. No new art or combat timing changes.
- [ ] Batch 91: import the generated atlas WebP and manifest, verify remote hashes, run the renderer in DEV and production, check four-frame timing/identity/anchors at real game size, and complete CI. Provisional migration only; QA_PENDING. Canonical horizontal mid-swing/impact and detailed recovery still need review.


See `docs/es2/hero-native-3x-remaining-2026-11-23.md` for historical source details and `.claude/rules/character-art-3x.md` / `character-directions-atlas.md` for the governing contract. The separate costume work below is not included in base art completion.

## Hero costume artwork (not complete)

- [ ] Replace aura-only legacy cosmetics (knight-gilded, ranger-moonlit, wizard-astral) with actual approved costume variants. Current equipped IDs persist and drive the existing world aura and lobby preview, but do not change garment/armor pixels.
- [ ] Produce canonical costume portraits and native 3× transparent WebP idle/run/attack/cast/hurt/death/victory assets using the existing character art and rigid-weapon contracts. Reuse mirrored directions only where silhouette and weapon handedness stay correct; preserve each hero identity. Do not use full-character tint as a substitute for authored clothing.
- [ ] Extend the cosmetic catalog to the three specialization heroes with explicit per-hero ownership/unlock/save migration; ensure legacy base-class mapping cannot accidentally select a different hero's costume.
- [ ] Connect each cosmetic to the menu preview, HUD and actual animation atlas for every supported direction/pose, with identity-safe load fallback, bounded caching, no per-frame image creation, and unchanged hitboxes, stats, weapons and attack origins.
- [ ] Add TDD for selection/save/reload, locked states, all six heroes, actual selected asset/render identity, both locales, all devices and reduced-motion. Capture real menu/game screenshots and motion clips; verify native 3× quality, WebP workflow and performance before accepting the costumes as complete.


### Six-hero costume runtime audit (2026-11-26)

Verified against `06063349438f5ca5dec848afba938643580df6b4`: `src/meta/cosmetics.ts` defines only three non-default legacy aura palettes; `src/game/engine.ts` persists/equips by legacy JobId and sets the selected aura at run start; `src/game/render/characters.ts` draws that aura but selects character artwork independently of the cosmetic ID. `HeroPortrait.vue` also resolves by HeroId only. The original three lobby cards bind the equipped palette, whereas `HeroRoster.vue` has no equipped-cosmetic binding. All six costume cards have their correct base-hero portrait and unlock text, but none has a distinct equipped costume artwork path. No actual costume variants were found in the inspected repository tree. This is source inspection, not real-browser acceptance.

| Hero | Current advanced aura / ownership | Actual costume portrait + motion |
|---|---|---|
| Knight | knight-gilded — 曙光鎏金 | Pending |
| Ranger | ranger-moonlit — 月影獵裝 | Pending |
| Wizard | wizard-astral — 星界法衣 | Pending |
| Shadowblade | shares knight-gilded | Pending; needs own cosmetic ID |
| Spirit Summoner | shares wizard-astral | Pending; needs own cosmetic ID |
| Crimson Paladin | shares knight-gilded | Pending; needs own cosmetic ID |

- [ ] Knight: author and integrate the actual 曙光鎏金 costume (distinct gilded armor, preserve knight identity).
- [ ] Ranger: author and integrate the actual 月影獵裝 costume (distinct lunar hunter garments, preserve ranger identity).
- [ ] Wizard: author and integrate the actual 星界法衣 costume (distinct astral robes, preserve wizard identity).
- [ ] Shadowblade: design, author and integrate a distinct specialization-specific costume, localized name, real unlock condition and stable ID.
- [ ] Spirit Summoner: design, author and integrate a distinct specialization-specific costume, localized name, real unlock condition and stable ID.
- [ ] Crimson Paladin: design, author and integrate a distinct specialization-specific costume, localized name, real unlock condition and stable ID.
- [ ] Make the three specialization lobby cards reflect the equipped cosmetic immediately; keep their own canonical portraits and selection state, shared visual component/style and only the selected hero's prominent gold glow. Use the same authoritative equipped-cosmetic resolver for all six heroes.
- [ ] For each of the six costumes, demonstrate an actual outfit change (not merely aura, whole-character tint, or a different preview thumbnail) in the cosmetic picker, lobby, hero details, loading/result portraits, HUD wherever hero art is displayed, and live battle through idle, movement, dash, attack, active skill, hurt, death and victory; switch back to default and verify save/reload and account changes. Verify correct assets, unchanged combat stats/physics, locked equip denial, and independent hero ownership with no cross-hero bleed. Keep all individual entries unchecked until actual assets, runtime integration and regression/browser QA have passed.

### Six-hero active and specialization art — transparent animated upgrade variants (2026-12-02, QA_PENDING)

Animation refresh follow-up: all six ES2 choice IDs already resolve to animated WebP by default; add actual dialog regression for animation, static fallback, remount after image error and close. New generated motion candidates are pending native source resolution and identity/visual review; do not mark approved or replace Ranger with Spirit Summoner. Ranger (second hero) needs its own brighter spectral-arrow animation and matching HUD still; keep shared spectral-bow weapon art unchanged.

Import evidence: `838c95ce` contains all 18 original-derived cutout WebP files and the nine-entry manifest. All nine animated file sizes are within 1,200,000 bytes (largest 1,150,296). User observed the intended resolver RED locally before import. Test expansion `cf1a73c`; runtime integration `aaa6e17` routes hero choice cards and all six Q controls through the cutout resolver; the DEV-only `make dev-hero-skills` preview uses the production choice dialog and Q control. Result skill selection now uses transparent button/detail surfaces, with icon-only selection/focus cues. Source audit and upload verified; full RED/GREEN, browser QA, individual frame appearance and physical-device acceptance remain pending. The imported animation uses the existing source animation, not newly authored motion. No main/develop merge.


Source audit at `75bdde02b725dd6b3113e811726117c81aa4a46a`: the three classic Q skills currently reuse weapon stills in `src/game/content/heroes/classic-active.ts`; the three ES2 hero Q skills reuse their starting-skill stills in `src/game/content/heroes/index.ts`. `src/game/ui-art.ts` already resolves still/animated variants for six ES2 starting/progression IDs, and the existing hero-choice manifest records 384×384, 12 frames at 100 ms but pending visual QA. Direct inspection of the nine original stills shows rectangular dark painted backgrounds on the ES2 six and residual light background on the classic weapon reference art. A WebP alpha flag alone is not proof of a clean cutout.

| Hero / source stem relative to `src/assets/es2/production/` | Active skill / choice reference |
| --- | --- |
| `weapons/holy-lance` | Knight — 曙鋼裂地 |
| `weapons/spectral-bow` | Ranger — 星痕穿矢 |
| `weapons/gravity-orbs` | Wizard — 虛空坍縮 |
| `heroes/shadowblade-special` | Shadowblade — 影襲 / heroes:shadow-daggers |
| `heroes/shadowblade-precision` | heroes:shadow-precision |
| `heroes/spirit-summoner-special` | Spirit Summoner — 靈潮集結 / heroes:spirit-orb |
| `heroes/spirit-summoner-bond` | heroes:spirit-bond |
| `heroes/crimson-paladin-special` | Crimson Paladin — 血誓屏障 / heroes:crimson-guard |
| `heroes/crimson-paladin-vow` | heroes:crimson-vow |

- [ ] Inspect the canonical original still, existing animation and applicable in-battle/portrait art for each hero. Audit any additional actual hero specialization choice IDs; preserve original subject, silhouette, weapons, realistic dark-fantasy style and palette. Keep ordinary shared weapon art unchanged.
- [ ] Produce genuine 3× transparent PNG stills and native animated source frames for all six Q skills and the three separately authored ES2 progression choices. For existing ES2 images retain the illustrated subject and skill effects, removing the opaque scenery/rectangular background. The three classic Q skills need dedicated hero-owned variants rather than overwriting shared weapon files. Use proposed 384×384, 12×100 ms seamless loops unless the actual display size demands larger native frames. Animate skill-specific energy, blade afterimages, spectral projectiles, spirits and barriers; not merely a full-tile opacity pulse. Verify every frame has real transparent exterior and no matte fringe on light/dark cards.
- [ ] Convert with the existing local `towebp` staging workflow and encode animated WebP using the verified PNG frames. Preserve original full paintings for other consumers; proposed upgrade stems are `<hero-or-mastery>@3x-cutout.webp` and `<hero-or-mastery>@3x-cutout-animated.webp`. Record actual dimensions, duration, frame count, source/output hashes, file sizes and QA status in the owning art manifest; no fabricated provenance or approval.
- [ ] TDD: cover six distinct active definitions, existing six ES2 choice IDs and every additional actual specialization choice ID, correct animated/still selection in the actual ES2 and legacy level-up paths, reduced-motion/still setting, alpha/animation checks and no shared-weapon or cross-hero regression. Observe RED before implementing and GREEN afterward. Use `src/game/ui-art.ts`, `LevelUpOverlay.vue`, `Es2ChoiceCards.vue`, `HeroActiveSummary.vue` and existing active-definition registry as applicable; do not invent new playable upgrade choices or alter combat mechanics.
- [ ] Display true cutout animations on the upgrade cards with contain sizing and card-owned background; reuse existing shimmer/image lifecycle and static reduced-motion fallbacks. Only animate relevant visible UI; stop hidden animation, keep battle Q HUD still where needed for performance, avoid new draw calls/timers/dependencies, and preserve keyboard/touch controls.
- [ ] Verify actual browser decoding and side-by-side original/cutout visual QA on desktop, iOS and Android portrait/landscape, layout, memory/lifecycle and CI/typecheck/build. Mark each checkbox only after its evidence exists.

## Skill level-up choice card artwork (not complete)

- [ ] Audit every item displayed in the in-combat skill level-up selection screen, including weapons, passive skills, hero passive upgrades, evolutions and other eligible upgrade choices. Inventory all items that do not already use actual WebP artwork, including SVG icons, inline SVG, CSS-drawn or Canvas-drawn illustrations, emoji, text-only placeholders and fallback glyphs.
- [ ] Replace every identified non-WebP illustration with newly authored, stylistically consistent, high-quality native 3× WebP artwork, preserving each skill's identity and recognizable effect. Follow the existing image-first asset workflow, mandatory Polytool `towebp` conversion and WebP-only delivery rules; preserve transparency where required.
- [ ] Wire the committed WebP assets into the actual skill selection cards, reuse the existing shared image mapping, and remove superseded illustration fallbacks and unused assets only after checking all consumers. Keep functional UI icons, accessibility labels, rarity indicators and numerical/text descriptions intact.
- [ ] Add regression coverage for all eligible upgrade IDs and image mappings, asset decoding, missing-art detection and desktop/mobile portrait/mobile landscape/tablet/foldable layouts in both locales. Verify real in-game level-up selection screenshots and ensure image loading does not introduce layout shifts or gameplay regressions.

### Legacy skill illustrations — 10 replacement assets (2026-11-26)

The following checkboxes track delivered static and animated WebP files and verified resolver integration, not final visual/physical-device acceptance. Evidence: [ES4 verification 46248778295 / verify](https://github.com/weskao/eclipse-survivors/actions/runs/46248778295/job/141301935773) at `cbf3b77`.

History audit: commit `2c17c81eb27d1621e57b0be443cf3228276e3e4b` redrew these ten SVGs; the preceding revision also used SVGs, and no corresponding original raster assets were found in the inspected history. Author genuine skill-specific illustrations rather than merely rasterizing the existing SVGs or reusing unrelated artwork. Preserve all existing approved still/animated WebPs.

- [x] `assets/skill-icons/speed@3x.webp` — movement speed
- [x] `assets/skill-icons/haste@3x.webp` — attack speed/cooldown
- [x] `assets/skill-icons/maxhp@3x.webp` — maximum health
- [x] `assets/skill-icons/magnet@3x.webp` — pickup attraction
- [x] `assets/skill-icons/bolt@3x.webp` — lightning bolt
- [x] `assets/skill-icons/frozen-thunderstorm@3x.webp` — ice/lightning evolution
- [x] `assets/skill-icons/infernal-singularity@3x.webp` — fire/gravity evolution
- [x] `assets/skill-icons/apocalypse-rain@3x.webp` — apocalypse rain evolution
- [x] `assets/skill-icons/blade-tempest@3x.webp` — blade evolution
- [x] `assets/skill-icons/guardian-sanctuary@3x.webp` — defensive evolution

**Production and acceptance specification**

- [ ] Author square, native 3× art (1:1 aspect ratio; **384 × 384 px** for a 128 × 128 logical-pixel target, consistent with ES2 weapon/evolution art; existing legacy 96 × 96 logical-pixel / 288 × 288 px WebPs remain unchanged). Do not upscale low-resolution art. Preserve responsive 1× logical presentation; use contain/aspect-ratio-safe scaling without cropping or stretching. Review the actual responsive card sizes, including larger art areas, before approval.
- [ ] Match existing realistic dark-fantasy skill paintings, with distinct skill silhouettes, readable effects at small sizes, transparent alpha, clean edges, no baked text/rarity borders, no neighboring sprite pixels, and no generic SVG/emoji/CSS substitutes. Review a contact sheet beside approved legacy and ES2 illustrations.
- [ ] Use the existing mandatory Polytool `towebp` workflow in isolated staging with suitable high quality (prefer `-q 100`); commit genuine encoded WebP only. Verify dimensions, alpha, decoding, unique SHA-256, byte size and provenance. Static WebP is mandatory; if animated art is authored, also supply `<id>@3x-animated.webp` with matching still fallback, native 3× frames and manifest. Do not fabricate animation or require an animated file that does not exist.
- [x] Wire committed still/animated WebP assets through `src/game/ui-art.ts`, live ES2 choice cards and legacy `LevelUpOverlay.vue`; remove all 20 superseded built-in skill/evolution SVGs and format fallback. Preserve HUD atlas, hero-specific art and reduced-motion stills; unrelated functional SVGs and combat VFX unchanged. Verified by the skill-art, animated-skill and AI-art integration regression suites at [ES4 verification 46248778295 / verify](https://github.com/weskao/eclipse-survivors/actions/runs/46248778295/job/141301935773) at `cbf3b77`.
- [x] Replace obsolete SVG expectations; automated still/animated mapping and missing-image fallback tests pass for the built-in skills, with existing HUD atlas and reduced-motion coverage. `pnpm test`, `pnpm typecheck`, `pnpm build`, and `pnpm check-release` passed at [ES4 verification 46248778295 / verify](https://github.com/weskao/eclipse-survivors/actions/runs/46248778295/job/141301935773) at `cbf3b77`. No claim of a separately executed Vitest RED run.
- [ ] Complete real in-game browser/device QA of the choice illustrations, native image decode, visual quality and layout across desktop/mobile portrait/mobile landscape/tablet/foldable in en/zh-TW; retain the production art specifications above.

## ES3 — Combat & Replayability Expansion

Design reference: https://chatgpt.com/s/t_6b072b23233c8191b99e375f1b41e17d

Approved direction: C — hybrid: large-scale horde-clearing power fantasy, dark-fantasy RPG build depth, long-term progression. Initial design emphasis 50% combat, 30% strategy, 20% meta; not a fixed resource allocation or version bump.
Implementation branch: `feature/es3-combat-juice-power-pacing-rewards`. First delivery: discussion sections 4, 5, 8, 9; all other items remain tracked. Check off implemented behavior after observed RED/GREEN and automated player-path acceptance; retain existing TODO sections. For this ES3 branch only, the owner explicitly waives manual visual/audio/device review, physical thermals, screenshots/MP4 delivery and other manual-only gates (2026-11-26). Record these as WAIVED (not measured or performed); do not let them block this delivery. Automated regressions, build and release checks remain required; the existing three-hero manual art acceptance failure is an acknowledged exception, not an approval or a reason to change the gate. Preserve input, audio lifecycle, hitboxes, saves, bilingual UI, and mobile accessibility. Prefer existing renderer; PixiJS allowed only with measured benefits, single-owner drawing, bounded particles, batching, draw-call/overdraw budgets and comparable mobile visual quality.

Implementation status (2026-11-26): substantial implementation integrated. See [ES3 evidence report](docs/es3-combat-acceptance.md). Run 45696301536 at f9ca7928: 1,942 passed, 1 skipped, 1 acknowledged manual art gate failure. Run 45696301552: all five diagnostic tests, typecheck, build and release checks passed; real browser found a 1024x768 tablet hero-card clipping regression. Corrective implementation 99b12c5f and subsequent faction dissolve test/implementation await final exact-HEAD acceptance. Owner authorized implementation-first batching without waiting on CI between batches. Unchecked items remain unverified; tests written before implementation but not observed RED/GREEN must not be claimed as completed TDD. Original manual art gate remains unchanged. Intermediate integrated run 45688647153 (ac1ccfd0): 1,846 passed, 1 skipped, only the acknowledged three-hero manual art gate failed; subsequent commits require final verification.

### Wave 0 — Baseline [P0]
- [x] Count only living faction actors in same-tick encounter pressure telemetry (observed RED 45701923875; GREEN 45702064115).
- [x] Deterministic seed scenarios and per-run combat statistics. Implemented: bounded 10-second combat telemetry, deterministic opening fixtures and run-result fields. Verified: 45798704355 (73562cf2).
- [x] Measure XP, DPS, kill speed, and encounter pressure curves. Implementation and deterministic GREEN evidence in 45696301552; measured four-mode curves and comparison recorded in docs/es3-combat-acceptance.md. Formal RED evidence not reconstructed. Verified: 45798704355 (73562cf2).
- [x] Establish automated frame-time, memory and draw-operation baselines using comparable workloads; two comparable diagnostic runs recorded in docs/es3-combat-acceptance.md; browser GPU measurements not inferred from mocked Canvas. Physical-device thermal and manual hardware sign-off WAIVED for ES3. Verified: 45798704355 (73562cf2).

### Wave 1 — Combat Juice [P0; first delivery]
- [x] Share typed elemental/evolution/hero impact audio and directional camera kick across legacy and faction damage (observed RED 45701923875; GREEN 45702064115).
- [x] Normal/heavy/critical contact differentiation with single cached rendering path and priority preservation (RED 45683517312; GREEN 45683993331).
- [x] Remaining tiered impact feedback: evolved, mass kill, boss stagger, hero active and boss death. Implemented distinct mass-kill feedback, boss break/cleanse, typed elemental/evolution/hero contact, existing skill-specific owners and bounded authored-contact texture reuse. Six native vector-rasterized 480×360 WebP contact textures uploaded in 0f4bbb8. RED 45805083905; GREEN 45811884654 and 45812374428 (7 contact tests). Actual Chromium decoded and painted all six uploaded textures, including critical priority and reduced-flashing alpha, at d16f6e79 (45815206266). Static checks initially rejected valid VP8L; corrected parser for VP8L/VP8X. Verified at 54cad221: real Chromium desktop/mobile-low decoded and painted all six contact textures and critical priority (45951315351); full regression 2199 passed, 1 skipped, only acknowledged hero art gate failed (45951315231). Manual visual review WAIVED for ES3.
- [x] Legacy heavy/critical local animation hit stop (35/50ms) without pausing simulation or input (RED 45684497744; GREEN 45685008359).
- [x] Extend local hit stop to faction and boss-specific poses; directional knockback acceptance. Implemented local pose hold for faction and boss;  Verified: 45804676946 (ade37dc7; only known three-hero art gate failed). Observed boss production-renderer RED 45804252908 → GREEN 45804676946; warning progresses while body is held.
- [x] Authored enemy hit, death and dissolve animations; preserve art identity. Implemented bounded original-art death fade/pose, material-colored dissolves and elite/large-enemy lifetime differentiation; preserve boss identity/phase after death. Existing canonical artwork retained. Five new concept references are REVIEW_ONLY, ~250px native per cell, not valid 420px native content; no replacement art admitted. All five native 2×2 candidates uploaded at 3d9bc75e (20 frames), with canonical source provenance; opt-in DEV review implemented at e645a10c. Real Chromium verified all 20 cells on desktop and mobile-low at 47ab3adc (45945481180). Owner requested normal gameplay integration on 2026-11-27; exact nativeDeathRuntime map now activates the five preferred atlases without a QA flag. Earlier mismatched atlases remain gated; individual visual review is pending. Verified at 54cad221: desktop/mobile-low painted 20 native cells and completed actual hit-to-expiry lifecycle, including reduced-motion and reduced-flashing checks (45951315351); full regression 2199 passed with only acknowledged hero art gate failure (45951315231). Individual visual review WAIVED for ES3; no approval recorded.
- [x] Critical and damage-number hierarchy; preserve danger readability. Implemented incoming/critical/normal priorities and heavy/elemental/evolved/hero/healing labels.  Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Authoritative kill streak and burst multikill counts, expiry/reset, legacy and faction kill ownership; no damage bonus (RED: 45680983083; GREEN test log: 45681389783, combat.test.ts; later workflow steps cancelled by newer HEAD).
- [x] Live combo HUD, game-clock expiry and bilingual highest streak/multikill run results (RED 45681795019; GREEN 45682705645, engine/HUD/result tests).
- [x] Six kill streak milestones (10/25/50/100/200/500), highest-per-tick feedback and rate-limited layered cue (RED 45684497744; GREEN 45685008359).
- [x] Further distinct milestone visual/audio presentation and multikill feedback. Implemented capped per-tick milestone and burst cues with six separate layered audio sequences, bounded impact waves; GREEN full suite at f9ca7928. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Layered combat/kill SFX, rate limiting, preserve complete active-skill playback. Implemented normal/heavy/critical/elite cues and preserved existing active skill lifecycle; gameplay tests passed at f9ca7928 and e81f7fdd. Test-first 8ded420c and implementation 2b6d9e97 share living legacy/faction pressure with adaptive combat music;  Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Camera impact and accessibility controls; reduced motion/flashing, supported mobile haptics. Implemented opt-in touch-only haptics and reduced-flashing lightning;  Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).

### Wave 2 — Power Fantasy [P0; first delivery]
- [x] Five distinct rarity-specific claim signatures routed from the actual acquired relic; preserve one claim. Test-first b7bdd9f2, implementation 786d1405; unit suite GREEN for gameplay at cc87cf77 and e81f7fdd (45754080001); historical test-only RED not observed. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Review skill Lv.1–5 power curves; keep tuning in balance config. Reviewed legacy and arsenal rank previews; added config-driven capstones for all 12 ES2 weapons with corresponding previews; unified legacy/faction targeting for six area skills, chain, 12 weapons and 12 ES2 evolutions; GREEN full suite at f9ca7928. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Chain lightning Lv.1–5 target progression, Lv.4 shock and bounded Lv.5 kill discharge; actual damage and upgrade preview (RED 45684497744; GREEN 45685008359).
- [x] Other qualitative rank breakthroughs: projectile count, AoE, elemental effects or summons. Implemented orb extra blade, bolt shock, frost/vortex/blaze/meteor outer-range bonuses and all twelve arsenal Lv.5 qualitative bonuses. GREEN full suite at f9ca7928. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Improve first-upgrade timing with mode-specific balance tests. Implemented mode-specific first XP thresholds, unchanged subsequent growth, and deterministic opening test. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Coalesce same-tick XP gem pickup audio while preserving exact per-gem XP and pickup receipts (RED: run 45677562464; GREEN: run 45678439675, step.test.ts).
- [x] XP gem acceleration and same-tick collection, preserving exact XP and pickup receipts (RED: run 45680019938; GREEN: run 45680367799, step.test.ts; player simulation path verified).
- [x] XP gem trails and exact bounded overflow conservation, including all original per-drop receipts in legacy/faction paths. Trail RED 45680983083 / GREEN 45681389783; overflow RED 45683517312 / GREEN 45683993331; manual visual acceptance WAIVED.
- [x] Optional global magnet reward and enhanced absorption feedback. Implemented 5-second global magnet event, exact receipt-preserving collection and coalesced burst cue; GREEN full suite at f9ca7928. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Rare/epic/legendary chest reveal animations with skip, single claim and uninterrupted essential audio. Implemented five tiers (including cursed), deterministic offers, matching reveal/claim cues, original WebP art and skip/reduced-motion controls. Independent Epic WebP is now uploaded and wired; manifest/overlay/loader tests passed at ade37dc7. GREEN full suite at f9ca7928; specific live chest reveal browser acceptance subsequently passed. Verified at 54cad221: real engine + production Vue chest flow passed rare/epic/legendary decode, skip, single claim, claim cue and system reduced motion in both browser presets (45951315351); full regression including existing audio continuity tests passed except the acknowledged hero art gate (45951315231). Manual audio review WAIVED for ES3.
- [x] Distinct evolution reveal and actual gameplay transformation. Implemented upgrade-specific reveal and unified damage ownership with actual gameplay evolution effects; GREEN full suite at f9ca7928. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).

### Wave 3 — Build Synergy [P1]
- [ ] Unified element/build tags.
- [ ] Freeze shatter, burn spread, shock chain.
- [ ] Eight viable builds: frost shatter, lightning chain, infernal burn, spirit summons, shadow crit, holy counter, blood berserker, void gravity.
- [ ] Branching weapon evolution (e.g. storm, void lightning, divine lightning).
- [ ] Show build compatibility on upgrade choices.
- [ ] Bound proc recursion and avoid runaway damage.
- [ ] Build balance and weighted-selection tests.

### Wave 4 — Encounter Director [P1; first delivery]
- [x] Opening-wave legacy and faction actors use bounded terrain-safe placement without moving the hero (RED 45701540066; GREEN 45702064115).
- [x] Objective-mode-specific ordinary encounter cycle configuration, preserving explicit boss/wave gates (test-first b7bdd9f2; implementation 786d1405; unit suite GREEN for gameplay at e81f7fdd (45754080001); historical test-only RED not observed). Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Audit and extend existing director, single authoritative spawn owner. Implemented ordinary and faction spawn pulse integration with shared actor caps. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Eight encounter identities and legacy spawn composition policies; deterministic rotation, swarm/elite live tests (RED 45684497744; GREEN 45685008359).
- [x] Integrated encounter acceptance across all eight compositions and faction spawn ownership. Added production-pulse tests for seven assaults plus recovery, per-run seed, distinct intervals and shared faction treasure XP; GREEN full suite at f9ca7928. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Pressure peaks and recovery windows scaled by mode duration; preserve boss timing, win rules and actor caps. Live assault/reward interval multipliers implemented; RED 45680983083 / GREEN 45681389783; mode-specific cycle scaling RED 45684497744 / GREEN 45685008359; full integrated suite GREEN for automated behavior at f9ca7928.
- [x] Risk/reward world events, cursed offers and optional dangerous treasure. Implemented optional guarded legendary vault payout using confirmed deaths, existing curse/transaction UI. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Boss stagger, weakness windows and phase transitions with readable telegraphs; preserve collisions. Implemented recovery-only break, one per phase, 1.25s weakness and 1.25× damage. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).
- [x] Boss kill and battlefield cleansing audiovisual presentation. Implemented hostile projectile/hazard cleanup on actual boss death; four identity-specific bilingual defeat notices and palettes, plus objective-boss death pose retention until the next scheduled encounter. Tests passed at e81f7fdd (45754080001); test-only runs cancelled. Verified: 45804676946 (ade37dc7; only known three-hero art gate failed).

### Wave 5 — Hero Identity [P1]
- [ ] Unique combat loops for all six heroes (warrior rage, ranger focus, wizard elements, shadow crit, spirit souls, paladin shield).
- [ ] Distinct active skill charge and cooldown interactions.
- [ ] Hero-specific skill synergies.
- [ ] Hero mastery/specialization live combat integration.
- [ ] Actual costume and appearance variation.

### Wave 6 — Replayability & Endgame [P2]
- [ ] Hero mastery and hero-specific challenges.
- [ ] Ascension difficulty modifiers.
- [ ] Daily and weekly seeded challenges (local scoring initially).
- [ ] Skill, evolution, relic and boss codex.
- [ ] Secret unlocks and transformative legendary relics.
- [ ] Build sharing, damage/DPS/kill contribution statistics.
- [ ] Results, next unlock goals and quick retry.
- [ ] Endless endgame with staged rule changes.
- [ ] Equipment/cosmetic collections, personal records and horizontal unlocks rather than mandatory currency grinding.

### Wave 7 — Integration & QA [P0; continuous]
- [ ] Observed RED → GREEN → REFACTOR and full regression suite. Current round observed production boss RED 45804252908 / GREEN 45804676946 and contact routing RED 45805083905; historical RED evidence is incomplete; global art gate remains.
- [x] Gameplay parity across all quality settings. Fixed-seed low/medium/high parity test passed in 45696301552 and 45696950248; formal RED not observed. Verified: 45798704355 (73562cf2).
- [x] Automated responsive and localization regression coverage for desktop, phone portrait/landscape, tablet and foldable; manual device review WAIVED. Real Chromium run 45702064486 at ba34d948 passed 11/12 profiles, including tablet landscape and desktop 1280/1440/1920. At cc87cf77 (45703042822) the 640×360 hover still timed out; test-first e93d8787, implementation 4fd0e1e1 and test typing fix d11be7d5 preserve/reposition active hover details on scroll. Unit regression passed at e81f7fdd;  Verified: 45798704355 (73562cf2).
- [ ] Reduced Motion and Reduced Flashing; no HUD or telegraph occlusion. Relevant unit suites passed at ade37dc7; responsive 12/12 at 73562cf2. Full danger-telegraph occlusion review still pending.
- [x] Actual gameplay screenshots and MP4 clips — WAIVED by owner for this ES3 delivery; no capture or review claimed.
- [x] Automated long-run diagnostics: p95/p99 timing, memory and comparable draw operations/overdraw; manual FPS and physical-device thermals WAIVED, do not invent metrics. Verified: 45798704355 (73562cf2).
- [ ] All required automated checks pass at exact HEAD, except the explicitly acknowledged three-hero manual art acceptance failure. Preserve original gate; never claim a red workflow is green. At ade37dc7, 2017 passed, 1 skipped, 1 known art gate failure; typecheck/build/release checks passed. At merged 3eda1848: 2022 passed, 1 skipped, 1 known art gate failure (45812374428); all 12 browser profiles and diagnostics passed (45812374133). Exact HEAD after new acceptance coverage remains pending.
- [x] Document game-feel design rules (meaningful upgrades, hero identity, build diversity, fair difficulty, risk/reward, visual clarity, performance, accessibility, real evidence); see `.claude/rules/game-feel.md` and CLAUDE.md.

## Failing unit tests on `feature/es2-release-readiness-integration` (2026-11-26)

`pnpm test` at `d3bc0821`: 13 failed / 1800 passed / 1 skipped across 10 files. Deterministic (the same 13 fail when the files run alone) and unrelated to the Firebase cloud wallet. They block the release gate: `pnpm typecheck`, `pnpm build` and `pnpm check-release` are not reached in the chained command.

- [ ] `src/game/critical-feedback.test.ts` — a Shadowblade critical hit no longer emits `combat-vfx:critical-hit`
- [ ] `src/game/render/hit-impact.test.ts` — the critical contact impact lacks `contact: 'critical'`
- [ ] `src/game/render/es2/production-direction-no-flip.test.ts` — a left-octant attack no longer calls `scale` to mirror the 900px portrait
- [ ] `tests/es2/mobile/mobile-a11y-regressions.test.ts` — a stateful settings switch lacks `aria-pressed="false"`
- [ ] `src/components/es2/hud/style.test.ts` — the short-landscape info toggle rule (`font: 700 0/1.2 system-ui`) is missing
- [ ] `src/components/es2/menu/Es2AppliedArt.test.ts` — the archives render 0 of 4 biome scene images
- [ ] `src/components/es2/menu/Es2HeroStatParity.test.ts` — the hero card `radial-gradient(ellipse at 50% 50%` is missing
- [ ] `src/components/es2/menu/Es2SourceFramePreview.test.ts` (4 tests) — enemy/boss/decor preview animations and the `.es2-world-art-scene` `object-fit` rule are missing
- [ ] `src/assets/es2/production/ui/ui-runtime-sizing.test.ts` — the 3× art budget computes `NaN`
- [ ] `src/assets/es2/production/heroes/production-art.test.ts` — shadowblade, spirit-summoner and crimson-paladin are still unreviewed; this clears only with human visual approval, not a code change


## Adventurer Hall — Celestial Legacy growth board (2026-11-27)
- [x] Wave 1: derive research routes, rank totals, prerequisites and current/next benefits from the authoritative catalog; preserve prices, save and cloud transaction contracts.
- [x] Wave 2: shared circular WebP node template for research, starting equipment/blessings and legacy archive; desktop hover/focus, touch selection and explicit purchase; mastery progress.
- [x] Wave 3: consistent dark-fantasy art direction, existing 3x WebP icons, readable progress rings and connected paths, responsive narrow/landscape/tablet/foldable/desktop.
- [x] Wave 4: accepted-purchase-only finite upgrade animation, newly available route highlighting, original layered audio through existing SFX/mute bus; reduced motion/flashing.
- [ ] Add behavior regressions, execute RED → GREEN → REFACTOR, verify full CI and actual browser viewport matrix in both locales.
- [ ] Review actual game screenshots and audition the upgrade cue on desktop/mobile; do not claim manual art/audio approval from automated tests.

Implementation checkboxes above denote source changes only; actual Chromium matrix and art/audio review remain independent gates below. No balance changes or new prerequisites introduced.

Added original deterministic PCM rank (0.74s) and milestone (1.05s) cues using the existing audio context, cached buffer and mute bus; no new audio dependency. Browser matrix now visits the growth board on each existing viewport profile, checks no-spend inspection and captures screenshots. Full runtime verification remains unchecked.

- [x] Hall motion polish: interpolated rank/XP fill, finite metallic shimmer, newly unlocked route sweep, layered particles and distinct max-rank celebration; respect motion/flashing settings.
- [ ] Fix CI TS2339 in progression regression and confirm typecheck, Hall tests, and responsive gameplay.

Motion polish uses finite CSS-only effects, no continuous animation loop. Added cap, newly revealed connection, rank-progress and cached/muted audio regression tests; type error fixed in test source, CI confirmation pending.

Browser acceptance now checks actual WebP decode, different-node inspection, both game accessibility flags and English/Traditional Chinese screenshots on every existing viewport profile. Latest CI must confirm; no manual art/audio approval claimed.

- [x] Correct legacy Hall prices, rank caps, and bonuses to match the authoritative research configuration. Display the actual selected specialization's namespaced mastery while retaining existing classic equipment eligibility. Regression coverage added; runtime CI verification pending.

- [x] Hall sound palette: distinct original hover, inspection, transaction denial, rank, route reveal, max rank, equipment, and blessing Foley; single managed bus, bounded voices and no duplicate generic click. Add waveform and routing regressions; audition final audio in game.

Hall sound source implementation and regressions added; waveform checks and full integration CI recorded separately. Manual listening remains unchecked.

- [x] Compact Hall layout: remove repeated card descriptions/purchase controls, one selected-node detail per board, compact topology at all sizes, refined layered metal progress rings and destination unlock animation. Preserve existing assets, sounds and transaction rules; verify actual responsive render.

Compact topology implementation: one visible confirmation per board; unchanged WebP art; metal bezel, inset, tick marks, moving progress head; destination pulse on true prerequisite unlock. Runtime viewport matrix and aesthetic approval remain pending.

- [x] Hall compact confirmation safety: hover/focus previews never authorize a different node's purchase; only explicit selection enables the single confirmation. Added a behavioral regression; runtime verification pending.

- [x] Hall UX: one accessible category at a time (research, mastery, equipment/blessings, achievements); touch viewport inspector with close and safe-area handling, no forced scroll; desktop hover stays inline; preserve selection, explicit spend, art, audio and motion. Add regression and viewport checks.

Hall UX source implemented with one detail template (teleported only for floating layouts), no forced scrolling, four accessible category tabs, category-change dismissal and viewport regressions. Runtime CI and device validation remain open.

- [x] Hall rank ceremonies: distinct rank 1–4 and mastery sounds, combined destination-unlock finale (only complete prerequisites), synchronized sculpted ring and rank-specific particles, unlock notice visible in touch inspector; waveform and transaction regressions, actual audiovisual QA.

Rank-specific source and full-prerequisite destination finale implemented; manual audiovisual acceptance and full CI remain open.


## ES4 — Eclipse Ascendancy / 冒險者殿堂技能生態（2026-11-27）
Target: `feature/es4-adventurer-hall-skill-ecosystem`; base: `54cad2219010381e14ab8db5f2baf87bf5a921ef`.
Design: [spec](docs/superpowers/specs/2026-11-27-es4-skill-ecosystem-design.md); [implementation plan](docs/superpowers/plans/2026-11-27-es4-skill-ecosystem.md).
- [x] Draft the proposed 77-node ecosystem, six hero identities, dependency graph, attunement, economy, storage safety, visual/audio direction and staged plan (documentation only).
- [ ] Wave 0: baseline CI, runtime and economy inventory, migration/cloud risk gate.
- [ ] Wave 1: 72-node new catalog, validated DAG, v4 migration, purchase transactions, ownership tests.
- [ ] Wave 2 / offense: six universal nodes with real gameplay effects and TDD.
- [ ] Wave 2 / defense: six universal nodes with real gameplay effects and TDD.
- [ ] Wave 2 / arcana: six universal nodes with real gameplay effects and TDD.
- [ ] Wave 2 / mobility: six universal nodes with real gameplay effects and TDD.
- [ ] Wave 2 / hunt: six universal nodes with real gameplay effects and TDD.
- [ ] Wave 2 / summons: six universal nodes with real gameplay effects and TDD.
- [ ] Wave 3 / knight: five hero-specific nodes, mastery gates, two signature choices, runtime and TDD.
- [ ] Wave 3 / ranger: five hero-specific nodes, mastery gates, two signature choices, runtime and TDD.
- [ ] Wave 3 / wizard: five hero-specific nodes, mastery gates, two signature choices, runtime and TDD.
- [ ] Wave 3 / shadowblade: five hero-specific nodes, mastery gates, two signature choices, runtime and TDD.
- [ ] Wave 3 / spirit-summoner: five hero-specific nodes, mastery gates, two signature choices, runtime and TDD.
- [ ] Wave 3 / crimson-paladin: five hero-specific nodes, mastery gates, two signature choices, runtime and TDD.
- [ ] Wave 4: attunement slots and six cross-tree resonances; immutable run snapshot, conflict tests.
- [ ] Wave 5: mobile-first graph, categories, inspector, 72 WebP assets, bilingual layouts.
- [ ] Wave 6: distinct rank, signature, resonance and unlock ceremonies; audio/VFX/accessibility tests.
- [ ] Wave 7: balance and performance report, full CI, real device/browser, WebP legibility/audio review, release readiness.
No gameplay implementation or asset admission is claimed by the planning checkbox. Existing Hall QA remains open above.


### ES4 UI/UX and WebP art (skill-tree scope)
- [x] Semantic, bilingual 72-node catalog with validated DAG, price, mastery and art contract.
- [x] Compact constellation navigation, medallion controls, shared graph and inspector, clear read-only state until real transactions exist (source implemented; runtime QA pending).
- [x] 72 WebP files present with individual canonical paths and art briefs (repository tree and provenance inventory).
- [x] Verify all 72 WebP paths, unique file SHA-256, 192×192 dimensions, encoded alpha and individual briefs against the catalog/provenance with automated tests (`hall-talents.test.ts`, 7 passed). Evidence: [ES4 verification 46248778295 / verify](https://github.com/weskao/eclipse-survivors/actions/runs/46248778295/job/141301935773) at `cbf3b77`.
- [x] Verify the WebP-only migration: 72 temporary SVG files removed, canonical WebP-only catalog/resolver, shared `HallGrowthBoard` and `vImageShimmer` for original and new Hall nodes. All 72 mappings and loading state covered by `HallTalentExplorer.test.ts` (10 passed), `HallGrowthBoard.completion.test.ts` (9 passed), and `ProgressionPanel.test.ts` (26 passed). Evidence: [ES4 verification 46248778295 / verify](https://github.com/weskao/eclipse-survivors/actions/runs/46248778295/job/141301935773) at `cbf3b77`.
- [ ] Verify WebP decode, Shimmer, image identity and visual appearance in actual browser/device screenshots; do not infer visual approval from unit tests.
- [x] Verify all 20 legacy built-in skill/evolution still and animated WebP files (40 files), zero remaining canonical skill SVGs, no SVG format fallback, and preserved HUD atlas/reduced-motion behavior by automated regression. Evidence: [ES4 verification 46248778295 / verify](https://github.com/weskao/eclipse-survivors/actions/runs/46248778295/job/141301935773) at `cbf3b77`.
- [ ] Verify legacy still/animated image presentation in real browser/device QA. See the [ES4 image paths and briefs](docs/es4/hall-art-manifest.md) for the separate 72-node catalog.
- [x] Verify the 72 replacement colorful WebPs and updated provenance are pushed (72 file replacements and matching recorded sizes audited on GitHub).
- [ ] Inspect all 72 colorful WebPs at actual display size, confirm actual browser decode, correct illustration-to-skill semantics and visual/device acceptance. File hash/header verification is completed above; no manual art approval claimed.
- [x] Implement production Hall cache-first storage for content-hashed WebP stills; cache tests 4/4 passed (reuse, changed-image invalidation, obsolete hash pruning, isolation, storage failure), and release check confirmed 92 emitted stills (72 ES4 + 20 legacy). Evidence: [ES4 verification 46248778295 / verify](https://github.com/weskao/eclipse-survivors/actions/runs/46248778295/job/141301935773) at `cbf3b77`.
- [ ] Verify production Hall image cache in actual Chromium/WebKit: warm/reopened Hall and reload reuse Cache Storage, a changed image alone downloads again, old hashes retire, storage failure preserves native Shimmer/load/error, and no other traffic is intercepted.
- [ ] Real owned/equipped progression, signature/resonance purchase and run effects; enable purchase only after persistence and runtime integration.
- [ ] Actual responsive matrix, keyboard and touch behavior, motion and audio quality; WebP legibility and CI.

### Deferred endgame — transferred to ES5 planning; no ES4 gameplay implementation

- [x] Consolidate the deferred **design and planning** work into the [ES5 design specification](docs/superpowers/specs/2026-11-28-es5-eclipse-ascension-design.md) and [master implementation plan](docs/superpowers/plans/2026-11-28-es5-00-master-plan.md). This is documentation only; all runtime, balance, art and QA tasks remain open.
- Monster ecology, elite combinations and bosses → ES5 W02–03.
- New chapter mechanics and progression objectives → ES5 W05–06.
- Mode selection, challenge tiers and mature-build difficulty → ES5 W00–01, W04–05.
- Reward/time/risk, early/mid/late simulations and performance → ES5 W00, W07–08.
- Art, animation, sound, UI and gameplay TDD/QA → ES5 W02–08, with continuous W08 gates.

See [deferred endgame scope](docs/es4/deferred-endgame-scope.md) and the ES5 section below. Existing enemy/chapter/mode/difficulty implementation stays unchanged in this skill-tree workstream.

Catalog and WebP source present; full CI and runtime transactions are not yet verified. Do not enable talent purchases until the authoritative runtime is ready.

ES4 explorer is read-only in normal builds; the isolated unlocked DEV strategy now implements V4 migration, ownership, combat hooks and attunement. Full end-to-end verification and remaining gameplay gaps are still open. The original core research remains active.

### ES4 continuation checkpoint — 2026-11-27
- [x] Resolve the historical ES4 typecheck regression in `HallTalentExplorer.test.ts`; the focused suite (10 tests) and full typecheck pass at [ES4 verification 46248778295 / verify](https://github.com/weskao/eclipse-survivors/actions/runs/46248778295/job/141301935773) at `cbf3b77`.
- [ ] Reconcile inherited manual production-art gate for shadowblade, spirit-summoner and crimson-paladin; obtain legitimate visual approval, never remove or weaken the blocking test. Separate this from the ES4 functional implementation.
Latest art/code evidence: [ES4 verification 46248778295 / verify](https://github.com/weskao/eclipse-survivors/actions/runs/46248778295/job/141301935773) at `cbf3b77`: 279/279 Vitest files, 2,604 tests passed, 1 skipped; typecheck, production build and release check passed. The separate [Hall browser job](https://github.com/weskao/eclipse-survivors/actions/runs/46248778295/job/141301935968) still fails the isolated V4 purchase-enabled assertion (`false !== true`), so full browser/CI and visual approval remain open.

Historical baseline evidence: [ES4 verification 45961478312](https://github.com/weskao/eclipse-survivors/actions/runs/45961478312), commit `24d9d07b82fad3f057fb51dccae56084c3f52939`: 255 test files passed, one failed; 2,204 tests passed, one failed, one skipped. Typecheck failed with TS2339. No full CI green claimed. SVG 72/72 present; final WebP 0/72. Preserve the deferred scope above. See the mandatory ES4 references in CLAUDE.md.

### ES4 completed-node visual refinement
- [x] Shared permanent max-rank crest, full gold bezel, MAX plate and distinct one-rank ownership seal; rank-derived state and bounded final-purchase animation implemented.
- [ ] Verify completed-node regression suite, actual browser/device screenshots, reduced-motion/flashing and final-rank audio/animation timing in CI. No final art approval implied.

### Hall mastered sound refinement
- [x] Distinct advanced maximum-rank cue retaining the prior rank's exact musical opening, adding a richer harmonized finale; independent waveform regression verified at 22,050/48,000 Hz, unrelated cues unchanged.
- [ ] Verify Vitest audio scheduler and full CI; audition the 1.42s mastered cue and 1.60s combined route cue in actual game with music, mobile speakers and headphones.

## Monster / Boss dossier — final 3× WebP art (2026-11-27)

- [ ] Produce 25 boss-specific static WebP dossier icons using the existing `boss-attacks/<id>@3x.webp` combat textures (or their SVG masters from `scripts/render-boss-attack-art.mjs <dir>`) as mandatory geometry/palette references. Those combat WebPs are the temporary dossier fallback until the complete WebP migration and runtime QA below pass.
- [x] Ship 15 dedicated ordinary/Faction enemy attack WebP illustrations (15 native 256px stills, six optional loops with static fallback). Real Chromium and WebKit archive/dossier checks passed; see [enemy acceptance ledger](docs/art-review/es4-enemy-rig/acceptance.md). Scope does not mark boss icons or final art approval complete.
- [ ] Art QA: preserve the existing dark-fantasy identity, distinct silhouette and phase/attack geometry; transparent alpha, no lettering, no background tile or border, centered subject with ~8–12% transparent padding; high contrast at 44 CSS px; static square 132×132 px (3×44), lossless or high-quality WebP with alpha, no animation. Do not upscale low-resolution source art. Source master may be larger.
- [ ] Runtime QA: verify each ID resolves to its own new image, image decode succeeds in the actual hover preview and Info dialog, both locales and all viewport profiles. Keep SVG/generic fallback only during the transition; review images before retiring every superseded SVG.

Boss output directory: `src/assets/es2/production/skills/boss-dossier/`. Each filename is exactly `<id>@3x.webp`; `bossAttackImageSrc` already prefers that path via Vite glob and falls back to the combat `boss-attacks/<id>@3x.webp` texture. Adding files and rebuilding applies the dossier icons during the transition; the combat asset migration and SVG cleanup below are done (2026-11-28).

| ID / filename stem | Art brief (zh-TW) |
|---|---|
| shadow-fan | 紫黑扇形多枚暗影飛刃，亮紫尖端與煙霧軌跡 |
| darkness-field | 地面深紫腐蝕法陣，暗霧向外擴散 |
| shadow-cross | 兩道交叉的紫黑能量斬 |
| abyss-summon | 深淵裂口中冒出暗影爪牙剪影 |
| abyss-collapse | 紫黑重力核心向內坍縮，碎片被吸入 |
| shadow-storm | 旋轉暗影風暴，紫色弧線和碎片 |
| ice-fan | 扇形鋒利冰晶飛矛，冷藍霜霧 |
| frost-patch | 地面霜凍晶簇與薄冰裂紋 |
| glacial-ring | 空心冰晶環，中央清楚留空 |
| rotating-shelter | 冰霜環形危險區與清晰安全扇形缺口 |
| winter-burst | 冰晶核心向外瞬間爆裂 |
| ice-storm | 旋轉冰雪暴風，細長冰晶和雪霧 |
| titan-slam | 熔岩岩拳重擊地面，放射裂紋 |
| ember-line | 直線橙紅餘燼火浪 |
| eruption | 熔岩柱從破裂地面噴發 |
| flame-wave | 弧形橙紅烈焰浪潮 |
| titan-rage | 怒火包裹的岩石核心，熱浪向外爆發 |
| radiant-lance | 金白聖光長矛，筆直光束 |
| light-ring | 金白聖光環，中央留空 |
| void-fan | 扇形紫黑虛空飛刃與星塵 |
| shadow-sweep | 寬弧紫黑橫掃斬擊 |
| twilight-ground | 地面暮光法陣，金紫交錯 |
| eclipse-wedge | 金紫星蝕扇區，明確楔形邊界 |
| eclipse-cross | 金紫雙色十字交叉能量 |
| seraph-finale | 金白與深紫星蝕核心，放射終曲光芒 |

Legacy enemy output directory: `src/assets/es2/production/skills/enemy-dossier/`. Each filename is `<id>@3x.webp`. The Vite glob URL resolver in `monster-details.ts` already prefers this file and preserves the generic WebP fallback and shared original-boss attack IDs. Add the file and rebuild; no further source change is required. No per-card UI branches. 

| ID / filename stem | Art brief (zh-TW) |
|---|---|
| pounce | 史萊姆壓縮彈跳向前撲擊，黏液飛濺 |
| dive | 蝙蝠收翼高速俯衝，冷色風切線 |
| jab | 哥布林短兵器向前突刺，銳利斬光 |
| slam | 巨像岩拳震地，碎石與衝擊環 |
| bolt | 術士發射單枚紫色魔力彈 |
| summon | 暗影召喚法陣與爪牙剪影 |

### Mandatory SVG retirement after WebP migration

- [ ] After all 31 dedicated `@3x.webp` dossier images are produced, integrated and visually verified, replace every corresponding SVG reference with the final WebP source and remove the temporary SVG fallback paths. This is a mandatory completion gate, not optional cleanup.
- [x] Migrate all 25 original `src/assets/es2/production/skills/boss-attacks/<id>.svg` assets used by the combat renderer to equivalent transparent `<id>@3x.webp` assets before deleting them. Preserve the original telegraph shape, safe sectors, origin, aspect ratio, alpha and in-game visual scale; use 3× the actual combat display size, not the 132×132 dossier icon resolution. Keep combat collision geometry and balance unchanged. Update shared asset lookup/globs, loaders, manifests and tests to resolve WebP only. (2026-11-28: `scripts/rasterize-boss-attack-art.py` renders the byte-identical deterministic SVG masters from `render-boss-attack-art.mjs` in Chromium at 3× each attack's combat box — circle/ring/arena `6·radius`, beam `3·(length+2·width)` at 4:1, projectile 384 px for its ≤110 px launch disk — then Polytool `towebp -q 90`; 25/25 VP8X+alpha, 632 KB SVG → 6.3 MB WebP, all preloaded at combat start. Guarded by `attack-textures.test.ts`. `boss-projectiles/*.svg` missiles are out of scope and unchanged.)
- [x] Delete all 25 superseded boss-attack SVG files, plus any temporary SVGs created for these 31 dossier skills. Audit other direct and indirect consumers (including preloads, Canvas/GPU rendering, asset tests and documentation). If an affected SVG is shared by another feature, migrate that consumer to WebP first. Do not delete unrelated SVG assets outside this scope. (Consumers: `attack-art.ts` glob + dossier fallback, `render.ts` `loadSprites` → Canvas and Pixi `bossVfxImages`; no docs/manifests referenced them.)
- [ ] Verify that no superseded SVG files or runtime SVG references remain, every affected ID resolves to a valid 3× WebP, and no missing-image or decode errors occur. Run typecheck, build, unit tests, responsive browser QA (desktop hover and Info dialog, mobile Info dialog), and actual Boss combat telegraph/impact QA across graphics quality settings. Only mark this section complete after migration, physical deletion and verification all pass.

### ES5 chapter boss dossier motion

The Monster Encyclopedia's shared skill rows use centered square dossier art on a dark opaque field, following `titan-slam@3x.webp`. Each ID below occupies `src/assets/es2/production/skills/boss-dossier/<id>@3x.webp` and `src/assets/es2/production/archive-motion/boss/<id>@3x-animated.webp`. The 288×288 exports cover the 44 CSS px icon at 3×. Use the authored release frame for the still, including reduced motion. Loop the warning, windup, release and recovery on demand with a budget of 500 KiB per animation.

| ID | Motion |
|---|---|
| light-verdict | Ivory-gold light draws into a marked disk before a vertical beam strikes and fades into embers. |
| dark-verdict | Violet shadow builds and travels around an open annulus edged in dim gold. |
| broken-seal | A cracked gold-lavender seal breaks outward and its fragments cool around the open center. |
| corruption | Wine-magenta veins spread across a disk, flare and smolder near the ground. |
| devour | Garnet shards and rose wisps spiral toward a collapsing void maw. |
| eclipse-ring | A scarlet corona surges within an annulus and decays into sparks around the open center. |

- [ ] Review all six previews on physical iOS and Android. Source geometry, timings and checksums are in the archive motion manifest.

## ES5 — Eclipse Ascension / 暮蝕昇華：戰鬥生態與終局進化 (2026-11-28)

**Status: PLANNING STORED — implementation not started.** Owner-approved direction: dual-track C (D0–D2 power fantasy, D3–D5 mastery challenge), full legitimate permanent talents in both tracks with separate standardized Apex Trials, and semi-open chapters. All numeric candidates require measured approval. The original ES4 design snapshot was `e561550c3473d175661d5c7d4552020c830a282f`; documents are stored on ES4 at parent `1084ed56f759154b84bb5545bb8d07619bad1a1a` for handoff, not authorization to change gameplay. Reconcile against the accepted ES4 runtime before ES5 implementation.

- [x] Consolidate ES4 deferred scope and owner-approved ES5 direction into the [document index](docs/es5/README.md), [design spec](docs/superpowers/specs/2026-11-28-es5-eclipse-ascension-design.md), [master plan](docs/superpowers/plans/2026-11-28-es5-00-master-plan.md) and nine Wave plans.
- [ ] **G0:** Accept ES4 runtime, save/migration, QA and rollout gates; retain G0 as a release gate; for Stage 01 only, owner authorized isolated development on the ES4-derived branch before integration into develop (2026-11-30). Pin and reverify the accepted baseline before release.
- [ ] **[W00 — Balance Foundation](docs/superpowers/plans/2026-11-28-es5-wave-00-balance-foundation.md):** six heroes × five investment stages × nine existing modes × three policies × ten seeds = 8,100 proposed simulations; paired DPS/TTK, Q/proc/mitigation, XP, embers/min, pressure and performance.
- [ ] **[W01 — Hero & Talent Balance](docs/superpowers/plans/2026-11-28-es5-wave-01-hero-talent-balance.md):** all 77 permanent nodes (5 legacy + 72 ES4), six Q skills, caps, stacking, hero identity and build viability; no hidden enemy power scaling.
- [ ] **[W02 — Monster Ecology](docs/superpowers/plans/2026-11-28-es5-wave-02-monster-ecology.md):** E01–10, EL01–08, EN01–08, readable counters, threat budget, actor cap; original art identity and runtime QA.
- [ ] **[W03 — Boss Evolution](docs/superpowers/plans/2026-11-28-es5-wave-03-boss-evolution.md):** B01–04, preserve 25 attacks and propose 12 mythic mechanics, exactly-once damage multipliers and phase transition regression; safe routes, audiovisual QA.
- [ ] **[W04 — Difficulty & Oaths](docs/superpowers/plans/2026-11-28-es5-wave-04-difficulty-oaths.md):** D0–D5, A01–12, compatible run config, unlocks, additive capped multipliers, D1 parity, feature flag, responsive UI.
- [ ] **[W05 — Endgame Modes](docs/superpowers/plans/2026-11-28-es5-wave-05-endgame-modes.md):** M01–07, 18 staged hero trials, mythic rush, endless abyss, Build Lab, AT01–04 standardized loadouts; no mutation of actual Hall or wallet, no untrusted public ranking.
- [ ] **[W06 — World Expansion](docs/superpowers/plans/2026-11-28-es5-wave-06-world-expansion.md):** semi-open progression, WLD01–06, Chapter III then IV, B05/06, preserve existing unlocks; separate detailed geometry, asset and encounter approval.
- [ ] **[W07 — Progression & Economy](docs/superpowers/plans/2026-11-28-es5-wave-07-progression-economy.md):** existing Twilight Embers only, measure early/mid/mature investment and risk-adjusted rewards, idempotent receipts, cosmetic rewards and local records; cloud/ranking trust gate.
- [ ] **[W08 — Release Readiness](docs/superpowers/plans/2026-11-28-es5-wave-08-release-readiness.md):** QA01–15, RED/GREEN/refactor, `make verify`, exact-HEAD CI, RWD, actual device/audio/art and performance; verify each independent Release Stage separately.
- [ ] Remove temporary ES5 feature policy only after approved permanent rollout, migration and rollback verification. No automatic merge, PR or deploy.

**Cross-wave acceptance:** W00 measures the ES4 power increase before W01–04 tuning; W02/03/04 and W05/06 must use those same legal investment fixtures (fresh, legacy max, early, mid, mature) and identical paired seeds. W07 verifies reward/min and time-to-upgrade across both tracks without forcing high difficulty. W08 independently checks all six heroes, legacy flag-off parity, D1 baseline, Apex isolation and semi-open chapter persistence. No test, simulation, asset or release gate is marked passed by this planning commit.

**Dependency order:** Stage 01 isolated development may run in parallel with G0 (owner authorization 2026-11-30); G0 remains required before release. Stage 01 → other independently releasable stages as their own prerequisites are met; W08 continuous. [Release stages](docs/es5/release-stages.md) supersede A/B/C batching. See master plan for exact branch ownership and task dependencies. Original ES3, ES4 and art/QA items retain their existing states; historical CI evidence is not a claim about current HEAD.

## ES5 — Release Stages (independent player releases)

- [x] Document the staged delivery strategy, Balance JSON ownership and Stage 01 plan; documentation only.
G0 release prerequisite: use the single G0 checkbox in the ES5 Wave section above; no duplicate status. Stage 01 development exception and evidence: [Stage 01 evidence](docs/es5/evidence/stage-01-combat-balance.md).

[Roadmap / Balance ownership / evidence rules](docs/es5/release-stages.md) · [Stage 01 plan](docs/superpowers/plans/2026-11-28-es5-stage-01-combat-balance.md). The following Stage gates are not implementation claims. Wave checkboxes above are aggregate views; keep them open until all mapped work is verified.


#### Cross-stage development snapshot — 2026-12-01 (Asia/Taipei)

All eleven dedicated branches exist. This is an evidence index, not acceptance or a merge. Later branches remain isolated candidates until their own prerequisites and all gates are met. The pinned code heads below have independent CI evidence; subsequent documentation-only heads require their own CI.

| Stage | Pinned development head | Evidence / outstanding gate |
|---|---|---|
| 01 | `8102bf41` | CI #46575736342 and ecosystem #46575736295 green; 24,300 contact screen rows and 324 matched build pairs recorded; per-cell, talent/build balance and G0 remain open. |
| 02 | `dce2499b` | CI #46575917931 and full native matrix #46575917945 green; #46575045496 at 8158f80 measured 792 cases; public selector/settlement and paired fairness open. Evidence follow-up 4c33e961. |
| 03 | `b44390dc` | CI #46575991981 and ecosystem #46575991971 green; EN01–04 existing-identity composition and EL01 candidate; new enemy identities/remaining affixes/art pending. |
| 04 | `679b7541` | CI #46478615376 and ecosystem #46478615483 green; isolated B01/B02 ordered and lethal-overflow phases; unique attacks, mythic forms, art and D3 host integration pending. |
| 05 | `61de9b5d` | CI #46575295238 and ecosystem #46575295199 green; EN05–08 and EL05 candidates; remaining affixes, new actors and art pending. |
| 06 | `d4883194` | CI #46478703153, ecosystem #46478703754 and 402-case role screen #46478703099 green; Ranger 1/57 and 0/30 paired movement wins; all six tier-II groups zero wins; public trials/lab and fairness open. Evidence follow-up 990a2975. |
| 07 | `8a7b48f6` | Prior #46575429623 verify passed, Linux WebKit portrait page crashed; port tested native matrix, isolated RED 2 failed → GREEN 3/3, general CI #46577165258 green, ecosystem pending. Evidence follow-up 1304037e. B03/B04, A07–10/A12 and public activation open. |
| 08 | `100f0950` | CI #46575618364 and ecosystem #46575618370 green; isolated M02/M03/M06 runtimes; actual mythic encounters, epochs, UI and settlement open. |
| 09 | `858c445e` | CI #46575481855 and ecosystem #46575481732 green; isolated Apex snapshot, record identity/storage; actual run host, AT02/03, UI and fairness open. |
| 10 | `eaab1677` | CI #46575525003 and ecosystem #46575524942 green; validated Chapter III receipt guard; actual registry, chapter, B05 and art pending. |
| 11 | `ba0c7043` | CI #46563249917 and ecosystem #46563250049 green; Chapter IV receipt guard and actor cap candidate; actual chapter, B06 and achievements pending. |

No Stage release gates are marked complete. Do not interpret a green build or synthetic screening as player balance, public integration or release readiness. Native macOS WebKit Hall verification retains all 14 engine/viewport assertions and separate Linux gameplay/contact checks; Linux WPE crash root cause and physical device, manual art/audio gates remain open. No PR, merge into develop/main, force push or deployment.

### Stage 01 — Combat Balance & Quality
- [x] Hostile faction final-lifetime collision parity: port Stage 03 ed1e8283 regression to the identical projectile function; extracted RED 2 failed / 4 passed → GREEN 6/6, runtime Vitest 29/29, full ecosystem #46659377486 at 9a37c62d passed (2848 tests); paired balance acceptance remains open.
- [ ] S01-00: Preflight — Verify accepted ES4 final SHA ancestry of develop, runtime/save/wallet/rollout and all gates. Read latest rules; record baseline; owner authorized creation before G0, which remains open for release.
  - [x] Create isolated Stage 01 from ES4 and merge pinned develop without changing upstream refs; see [Stage 01 evidence](docs/es5/evidence/stage-01-combat-balance.md).
- [ ] S01-01: Combat baseline — Inventory 15 JSON/catalog domains; measure six heroes × five legal investment states × existing modes; record baseline config SHA/hash and telemetry.
  - [x] Record all 15 balance blob hashes and confirm static catalog counts (six heroes, nine modes, 77 nodes / 289 ranks); actual combat measurement remains open.
- [x] S01-02: Deterministic simulation — Reuse engine/harness; fixed seed/step/policy, smoke and 8,100 screening matrix (6×5×9×3×10), endless 15-min horizon; record actual coverage/censored runs; do not claim unrun matrix.
  - [x] Implement legal six-hero × five-investment fixtures using actual research, Hall purchase/equip and validation APIs; isolated 30/30 passed; full engine runs remain open.
  - [x] Validate fixed 1/60s real-engine screening driver and 30-case short smoke + deterministic replay on CI: runner 31/31 and fixtures 32/32 passed at `976b2a6`, run 46352161857. Full 8,100-run matrix remains open.
  - [x] Execute pinned 10-seed × 810-scenario full-horizon screening workflow: 8,100/8,100 measured, 0 missing/errors; JSON/CSV/810-cell summary retained in successful run 46361873795 at `c3fe914`.
  - [x] Re-screen fixed SHA including 26 actual crash tuples (26/26 passed), boss timing and corrected projectile sweep; all 76 error identities in original 8,100-run report recovered, no missing/error rows in new report.
  - [x] Enumerate 8,100 unique screening input tuples in stable order; reject invalid/duplicate seeds and pin 900s endless horizon. Node fixture RED 3 failed → GREEN 3 passed, commit `21ce9dfc`; real engine execution remains open.
  - [x] Existing game `seeded()` rejects out-of-range/noninteger seeds without aliasing; repeatability and original RNG-hook reset verified in isolated Node tests, RED 1 failed / 2 passed → combined GREEN 6 passed, commit `b04b6bd9`. Full engine replay/CI remains open.
- [ ] S01-03: Hero active skills — Verify six Q damage, CD, range, targets, hit parity, rejection/reset, animation/SFX; preserve original CD initially.
  - [x] Classic Q cinematic audio owns live impact playback, matching specialization Q; real engine strike test RED 3/27 failed → GREEN 56/56 across audio/hero/VFX. Damage, cooldown and hit presentation unchanged; device listening remains open.
- [ ] S01-04: Permanent talent audit — Audit 77 nodes/289 ranks, all effects and prerequisites, 2+1+1 attunement, actual UI/runtime parity, legacy/disabled path; preserve legitimate investment.
- [x] S01-05a: Blood Coin applies its advertised healing penalty once at the shared recovery owner, preserving post-penalty lifesteal cap, no-relic parity and reset. Isolated actual-source RED 1/9 → GREEN 9/9; real relic and upgrade integration test added; full CI #46478491900 at fb5f1b3 passed; paired fairness review open.
- [ ] S01-05: Combat calculation — Reproduce and fix source attribution, crit, DR, heal, shield, invulnerability, cooldown, proc recursion, summon interactions, duplicate multipliers.
  - [x] Effective recovery and shield-absorption aggregate helpers (no new arrays/dependencies; original telemetry 120-sample cap retained): isolated Node RED 3 failed → GREEN 3 passed. Integrated normal/Hall/event/evolution/relic/hero recovery, Hall and Paladin actual shield consumption, accepted classic/specialized Q counters; focused Vitest integration guards added but unexecuted locally. Commit `0b55dd60`.
  - [x] Shared outgoing damage telemetry separates effective HP damage and post-mitigation overkill; fixed-size source counters and 120-sample time history now also track actual HP and incoming damage. Isolated Node RED 3 failed → GREEN 3 passed. Legacy/faction integration tests added; full runtime verification pending. Commit `e892c5ef` (module evidence only).
- [x] S01-06a: Measure 324 matched first-vs-adaptive legal build pairs (6 heroes × 2 investment fixtures × 9 modes × 3 seeds), same action policy/seed/HEAD, record actual offers/choices, relic stacks and outcomes. Selector isolated RED 4/7 → GREEN 7/7; full engine screening #46475784087 completed 324 pairs / 648 battles and three uploaded evidence artifacts; policy fairness review open. No change to gameplay choice odds or numbers.
- [ ] S01-06: Existing build balance — Measure weapon, skill, evolution, relic, contract, hero role and interaction viability; maintain build choice.
  - [x] Repair AoE iteration after boss-owned summon removal; actual isolated source RED reproduced original TypeError, GREEN retains correct three targets and excludes removed summon; integration and re-screening pending.
- [ ] S01-CONTACT: Rebaseline after ES4 body contact: paired same-seed hero/mode/investment/policy outcomes, effective body HP damage, hit frequency, damage share; assess melee vs ranged, early/mid/late, elite and Boss risk, then tune JSON with candidate evidence. Historical 8,100 runs are not current balance acceptance. Preserve telegraph and shared immunity; evaluate time growth and elite candidates independently. See [contact reconciliation](docs/es5/release-stages.md#es4-contact-damage--es5-balance-reconciliation-2026-11-30).
  - [x] Exact paired A and A+B+C reports: 46463801573, 8,100 matched rows per comparison, 0 error/missing; 528 → 576 → 596 wins; median body damage/min 70.22 → 65.38 → 63.39. Per-cell review and current-build policy re-screen remain open.
  - [x] Verify full automated pnpm test/typecheck/build/check-release at c9c77ae (142007065233; 2839 tests passed, 28 skipped); Hall browser and newer HEAD still separately gated.
  - [x] Correct fractional HP in relic regeneration: no free HP on zero regen; negative curse cannot heal below 1 HP; actual positive recovery uses shared healHero. Isolated actual source RED 4/7 failed → GREEN 7/7 passed; verify job 142013275859 at `6f295ea3` passed all 2,841 active tests/typecheck/build/check-release. Hall browser gate remains separate.
  - [x] Run exact cloud paired comparison of baseline 46453277084, A 46455330263 and combined 46456348564: report 46463801573, 8,100 valid matched rows per comparison, zero missing/error. Per-cell review/acceptance remains open.
  - [x] Measure 8,100/8,100 post-contact baseline at 1b6a6e9 (46453277084), 528 win / 7199 loss / 373 censored / 0 error; candidate A at 447e06d (46455330263), 576 win / 7029 loss / 495 censored / 0 error. Both collectors green; aggregate delta only, paired per-cell comparison remains open.
  - [ ] Compare the complete matched rows for contact HP loss, source DPS, survival and fresh/mature builds; evaluate candidate B/C and targeted build policies before numeric acceptance.
  - [x] Reverify all exact-HEAD CI after correcting stale Ranger/Shadowblade test expectations and protecting all pinned ES5 evidence workflows; code HEAD 0a498c3a, CI #46671633111 and all six ecosystem jobs #46671633078 succeeded after reruns. This historical regression gate does not waive G0 or later exact-HEAD validation.
  - [ ] Reconcile permanent talent, upgrade, chest/relic and evolution balance: effective recovery accounting fixed, offline build offers/accepted picks and final ranks/stacks added; validate tests and measured build outcomes before further changes.
  - [ ] Candidates B/C: elite contact 1.25→1.10; Ranger HP 135→145 and ATK 22→24; Shadowblade HP 125→135. Combined 8,100-case screen; separate Stage 06 A/B/C comparison; full acceptance pending.
  - [ ] Candidate A: implement 50% positive legacy contact growth, preserve opening/elite/mode and active attack, run same-seed paired screening against 46453277084; isolated formula regression passed, full CI pending.
- [ ] S01-07: Existing monster balance — Legacy and faction HP/ATK/speed/attack/recovery/telegraph/spawn/elite/wave pressure; no new identities, affixes or encounters.
  - [x] Fix legacy enemy projectile expiry sweep: isolated actual function RED 3 failed / 1 passed → GREEN 4 passed; integrated tests pending.
- [ ] S01-08: Existing boss balance — Audit BAL-01 exactly-once mode damage for contact/projectile/area/summon and BAL-02 phase correctness; preserve normal burst skip; legacy + four existing bosses, no mythic.
  - [x] BAL-01 mode scaling repair and isolated function checks (225 attacks + 9 summons); integrated controller tests passed at `976b2a6` (run 46352161857).
  - [x] BAL-02 remove duplicate named-boss phase updates from legacy AI; isolated RED 8/20 failed, GREEN 20/20 passed; integrated controller tests passed at `976b2a6` (run 46352161857).
  - [x] Add bounded boss phase dwell / TTK aggregate; exact-source Node RED 3 failed → GREEN 3 passed. Integration tests and actual measurements remain open.
- [ ] S01-09: Progression and economy — Measure XP/first upgrade/curve, cost and embers/min including losses; no unapproved cost/reward/schema/currency changes.
  - [x] Fix objective gameplay clock dropping simulated frames that open level/treasure choices; isolated actual engine advance RED 0/0/.125 → GREEN .125/.125/.25. Real engine regression pending.
  - [x] Implement Chaos Arena actual director cohorts and exclusive spawn ownership; isolated source contract RED 3 failed → GREEN 3 passed. Actual engine and browser regression pending.
  - [x] Implement real Relic Hunt terrain-placed collision pickup and scene discard/retry; actual pickup loop isolated RED 2 failed / 1 passed → GREEN 3/3. Real runtime and engine tests pending.
  - [ ] Validate all eight Chaos cohorts, four real Relic Hunt pickups and final bosses; connect actual relic integrity damage and re-screen. No fabricated progress.
  - [x] Correct fixed-step floating-point clock drift at whole-second settlement gates; six isolated duration cases and four boundary checks passed. Integrated objective/mode regression and updated screening evidence pending.
- [ ] S01-10: Balance configuration & reports — Identify owner per tunable field; existing JSON only as needed; register/typed validation for touched domains, guard tests, same-seed paired report; approved tuning only.
  - [x] Compare downloaded original and repaired 8,100-row artifacts by exact scenario identity and matching policy/config context; 8,024 numeric pairs, 76 recovered errors, no numeric retuning; report linked below. Further anomaly screening and owner review remain open.
  - [x] Extend paired evidence with per-cell before/after outcomes, numeric pair counts, error counts and both code/config identities; isolated report RED 4 failed / 1 passed, GREEN 5/5; full six report tests passed in JS isolate. Actual complete reports and expanded flagged seeds remain open.
  - [x] Offline matched-pair report validates scenario/seed and policy/fixture versions, step and flags, retains error/censored counts and only aggregates metrics measured on both sides (median and p90 delta). Four focused Node tests passed; real engine outputs, CSV export and full CI remain pending. Commit `d442d949`.
- [ ] S01-11: Full regression — Run focused RED/GREEN/refactor per change, balance.test.ts, make verify and all applicable regressions. Record commands and actual results.
- [ ] S01-12: Browser/device QA — Real player path, both locales, desktop/tablet/foldable/phone portrait+landscape, numeric UI parity, music continuity, performance and applicable art/device manual gates.
  - [x] Guard Hall purchase selection from stationary same-coordinate pointermove (not only pointerenter); isolated handler regression RED stationary failed, GREEN stationary/movement/leave passed; real component/browser CI pending.
  - [x] Defer combat-only hero/faction/VFX preloads until actual first expedition; isolated mount RED eager 1/1/1 → GREEN menu 0/0/0, twice warm 1/1/1; real browser and performance measurements pending.
- [ ] S01-13: Documentation and changelog — Update root TODO IDs, Wave steps and Master references with evidence, bilingual player-visible changelog per release-process; version only coordinated with actual authorized release.
  - [x] Matched build-policy screening: 324 pairs / 648 battles, all three seed jobs passed (#46475784087). Results require review before numeric changes.
- [ ] S01-14: Exact HEAD CI — Commit/push only target, check every applicable workflow at exact HEAD; canceled/stale not pass; record blockers and separate Release-ready/Published gates.
  - [x] Native Hall CI portability: Stage 01 #46577559586 verify passed, Linux WebKit desktop page crashed. Reuse Stage 07's fully green native matrix (#46577484549), original 14 Hall assertions and Linux gameplay/contact retained; local isolated old enumeration RED 2 failed / 1 passed → exact selector GREEN 3/3;  Full native matrix and gameplay passed at 249e79f1 (#46581235270), all six jobs.
  - [x] Verify repair of baseline CI #46301628873: native @3x run-review filename validation and scroll-stable Hall purchase; verify 142802001746 and Chromium/WebKit viewport jobs at code HEAD 0a498c3a succeeded (2850 tests, 29 skipped; 14 real viewport checks).
- [ ] S01-GATE: Release-ready (all required TDD/CI/QA evidence and scope complete).
- [ ] S01-MERGED: Authorized integration into develop, reverified.
- [ ] S01-PUBLISHED: Authorized deployment/tag/Release verified.
- [ ] S01-PRODUCTION: Actual public gameplay verified on desktop/mobile.

### Stage 02 — Difficulty Selection
- [ ] S02-SCOPE: D0–D2, D1 parity, unlock, eligible reward, accessible selector; no future variants; domain ownership, TDD and evidence per roadmap.
  - [ ] Inherit fractional relic recovery regression fix from 6f295ea: zero regen and curse drain cannot create HP, positive recovery uses shared accounting. Isolated RED 4/7 failures → GREEN 7/7; branch full CI pending.
  - [x] Execute 792 paired candidate scenarios at 36be40f (run 46456925200): all three 264-case seed jobs succeeded. Artifact-level comparison and current-HEAD recovery parity remain open.
  - [x] Correct obsolete projectile/chain/roster assertions; preserve pinned tier screening across subsequent commits and reverify exact code HEAD 697eb5b: CI #46689571940, all 6 ecosystem jobs #46689571876, all 3 paired screening jobs #46689571887 succeeded. Numeric approval and real-device acceptance still open.
  - [ ] Execute pinned 792 full-horizon D0/D1/D2 real engine runs and approve tiers: exact 792/792 rows and paired outcomes verified from actual artifacts at 8158f80 (#46575045496); analysis tool RED 3 failed → GREEN 3/3, full CI pending. Tier approval/current-HEAD screening remain open. D1/D2 both 41 wins; investigate role/mode cells before tuning.
  - [ ] Candidates B/C: match Stage 01 elite contact 1.10, Ranger 145 HP/24 ATK, Shadowblade 135 HP; preserve tier coefficients; validate full CI and paired difficulty outcomes.
  - [ ] Candidate A: match Stage 01 legacy contact growth 0.5, preserve D0/D1/D2 combined scaling; verify focused tests and paired tier outcomes.
  - [x] Implement isolated D0–D2 candidate modifier resolver and registered balance domain; isolated RED 6 failed → GREEN 6 passed; resolver 13/13 and actual consumer tests passed at b009b9f (run 46368835357).
  - [x] Implement candidate-only DEV engine snapshot and legacy/faction/Boss/summon spawn and attack consumers. Faction spawn isolated RED 2 failed / 1 passed → GREEN 3/3; actual actor tests 3/3 and runner 34/34 passed at b009b9f.
  - [x] Actual seeded D1 parity, D0/D2 opening actor smoke and production rejection passed at b009b9f.
  - [ ] Verify objective/director coverage, paired full candidate measurements and selector integration; do not enable production.
  - [ ] Revalidate body contact after ES4 inbound: combined mode/tier coefficient once for named bosses and faction bodies, D1 parity, normal/elite coverage; isolated source regression passed, full Vitest and new paired screening pending.
  - [x] Implement isolated committed-receipt D2 unlock policy and base-only bonus preview, sharing original run base formula. Isolated RED 6 failed → GREEN 6/6; actual store integration tests added.
  - [ ] Integrate unlock persistence and eligible reward settlement only after save/wallet review and numeric approval; preview is not a payout.
  - [ ] Pair actual candidate runs against Stage 01 and obtain numeric approval before enabling; verify bilingual responsive selector and real device gates.
  - [ ] Reverify named boss/faction body scaling, D1 parity and D0/D2 outcomes against the post-contact Stage 01 baseline.
- [ ] S02-GATE: Independently release-ready (all applicable verification).
- [ ] S02-MERGED: Authorized integration and reverify.
- [ ] S02-PUBLISHED: Authorized deployment/tag/Release.
- [ ] S02-PRODUCTION: Public gameplay verified.

### Stage 03 — Monster Evolution I
- [ ] S03-THREAT: D2 assault shared 40-point candidate budget; normal and faction accepted spawns consume weight, denied placements/actor cap do not, reset per cycle/run, D1 unchanged. Actual-source isolated RED 4/6 → GREEN 6/6;  Actual spawn.test.ts (26 tests) and full CI #46575991971 passed; paired pressure acceptance remains open.
- [ ] S03-SCOPE: E01–05, EL01–04, EN01–04; only complete assets and dossier; domain ownership, TDD and evidence per roadmap.
  - [x] Resolve hostile faction projectiles on the final swept lifetime segment (no hit after expiry, no extra reach, wall/one-hit/status preserved); extracted runtime RED 2 failed / 4 passed → GREEN 6/6, real runtime Vitest 39/39 and full ecosystem #46658337435 at ed1e8283 passed all six jobs. Paired balance evidence remains open.
  - [x] Inherit fractional relic recovery regression fix from 6f295ea: zero regen and curse drain cannot create HP, positive recovery uses shared accounting. Isolated RED 4/7 failures → GREEN 7/7; full CI #46478587341 at 1d218b5 passed.
  - [x] EN01–04 candidate faction composition in real D2 assault pulse using authored existing faction identities; preserves D1, recovery, shared cap and one pulse. Isolated RED 2 failures → GREEN 16/16; full CI #46478587341 at 1d218b5 passed. Unique variants and paired acceptance pending.
  - [x] EL01 Ironwall isolated D2 candidate: periodic 25% DR, 2s in each 6s cycle, no stacked permanent armor; actual extracted spawn/damage/clock RED 2 failed → GREEN 5/5, real runtime/bridge tests and full CI #46575991971 at b44390dc passed all six jobs. Art/cue and paired fairness remain open.
  - [x] EL02 Fury explicit isolated D2 candidate: dark-archer/fire-imp/crystal-sentinel, below 40% HP nominal windup+recovery attack cycle rate ×1.15 by shortening recovery only; isolated RED 2/4 → GREEN 4/4, actual runtime/bridge/config Vitest and all six CI jobs #46590130593 passed at aa328f40. No random selection until distinct cue/art and paired pressure acceptance.
  - [x] EL03 isolated D2 Soul-link: one arena-wide shield on a necromancer's own ordinary summon, candidate 20% max HP capped at 20 HP for 3s; no stacking or refresh, break on caster/target death; existing HP damage accounting and static visible ring. Local new module RED 3 missing → GREEN 3/3, real runtime/bridge tests and full CI #46640807651 at d0f9a1bb passed all six jobs on attempt 2 (first attempt had three cancelled WebKit jobs). Dedicated art/cue and paired acceptance open.
  - [x] EL04 isolated D2 Frost candidate: explicit frost-wraith replaces projectile with one arena-wide locked warning (75px radius, 1s, one hit), shared zone cap, no refresh, death cancels, same freeze status/LOS; local helper RED 4 failed → GREEN 4/4, runtime 39/39, bridge 22/22, balance 16/16 and full ecosystem #46658337435 at ed1e8283 passed all six jobs. Dedicated art/cue and paired pressure acceptance remain open.
  - [ ] Implement full threat-budget allocation and distinct E01–05/EL02–04 variants, original art/audio/dossier and verified contact pressure. No placeholders or public activation.
  - [x] Hall CI portability: verified native macOS WebKit matrix, all 14 Hall checks and Linux gameplay/contact retained;  All six jobs passed at b44390dc (#46575991971).
- [ ] S03-GATE: Independently release-ready (all applicable verification).
- [ ] S03-MERGED: Authorized integration and reverify.
- [ ] S03-PUBLISHED: Authorized deployment/tag/Release.
- [ ] S03-PRODUCTION: Public gameplay verified.

### Stage 04 — Mythic Awakening I
- [ ] Hostile faction final-lifetime collision parity: port Stage 03 ed1e8283 regression to identical projectile function; extracted RED 2 failed / 4 passed → GREEN 6/6, actual runtime Vitest/CI and renewed paired balance evidence pending.
- [x] S04-OVERFLOW: Isolated B01/B02 lethal remainder conserved through P2/P3, shared finalized kill/XP/telemetry exactly once, reset cancels pending. Actual hit-path RED 4/11 → GREEN 11/11;  Actual controller Vitest (60 tests) and full CI #46478615483 passed at 679b7541; isolated candidate only.
- [ ] S04-SCOPE: B01/B02, D3; mythic forms only in compatible encounters; domain ownership, TDD and evidence per roadmap.
  - [x] Explicit B01/B02 D3 mastery HP screening: replace ordinary base with spec candidate before combined mode/tier scaling, reject missing/lower/mismatched snapshots, no public variant or attack change; isolated spawn calculation RED 3 failed / 1 passed → GREEN 4/4, controller Vitest 66/66 and all six ecosystem jobs #46671912348 passed at b5cbf113.
  - [x] B01/B02 candidate nonlethal burst phase order: P2 then P3, preserve effective HP loss and pause, no stale attacks; isolated RED 3/6 → GREEN 6/6;  Explicit isolated controller option only, no normal change. Actual controller Vitest and full CI #46478615483 passed; actual mythic content/host remains open.
  - [x] D3 isolated mastery snapshot: authored candidate HP/ATK/speed/spawn and base-only reward preview coefficient, shared additive caps, rejects Quick, locked tiers and all unimplemented oaths; local actual-source RED 3 failed / 1 passed → GREEN 4/4, run-config Vitest 16/16 and all six ecosystem jobs #46671912348 passed at b5cbf113. Unlock/host/payout remain open.
  - [x] D3 isolated committed Standard D2 clear unlock: retains prior canonical tiers, requires actual settlement and existing D2 prerequisite, rejects invalid/replayed/mismatched and non-expedition results; local actual-source RED 2 failed / 2 passed → GREEN 4/4, store-backed unlocks Vitest 9/9 and all six ecosystem jobs #46671912348 passed at b5cbf113. Actual account persistence and payout remain open.
  - [ ] Complete lethal overflow conservation and receipt, D3 compatibility/unlock, unique mythic mechanics and authored assets/QA before any public availability.
- [ ] S04-GATE: Independently release-ready (all applicable verification).
- [ ] S04-MERGED: Authorized integration and reverify.
- [ ] S04-PUBLISHED: Authorized deployment/tag/Release.
- [ ] S04-PRODUCTION: Public gameplay verified.

### Stage 05 — Monster Evolution II
- [ ] S05-THREAT: Inherit shared D2 assault threat budget from Stage 03 (78033c3); eight rosters retained.  Actual spawn.test.ts (27 tests), including eight rosters and shared budget, and full CI #46575295199 passed; paired pressure acceptance remains open.
- [ ] S05-SCOPE: E06–10, EL05–08, EN05–08; domain ownership, TDD and evidence per roadmap.
  - [x] Resolve hostile faction projectiles on the final swept lifetime segment (no hit after expiry, no extra reach, wall/one-hit/status preserved); extracted runtime RED 3 failed / 4 passed → GREEN 7/7, runtime Vitest 37/37, full ecosystem #46658363363 at b1046c7a passed (2901 tests); paired balance acceptance remains open.
  - [x] EN05–08 candidate existing-identity faction rosters: fire/ice, heavy, artillery/chaser, mixed; same live pulse and original cap. Isolated RED 9/18 → GREEN 18/18; full CI #46562528721 at 396bb61 passed. Paired threat acceptance and unique variants remain open.
  - [x] EL05 isolated D2 Swift candidate: replace continuous speed and reduced tell with 10% approach speed for 2s in each 8s cycle and full original warning, using shared windup duration for renderer. Extracted RED 3 failed → GREEN 5/5; actual runtime/bridge/config Vitest and full CI #46587962730 at aec53877 passed. Distinct cue and paired acceptance remain open.
  - [x] EL08 isolated D2 Revenge candidate: compatible heavy actors, 1s visible warning, one elite burst (existing explosive radius/damage), existing zone cap and wall/range checks; actual extracted RED 2 failed / 2 passed → GREEN 4/4; runtime/bridge/balance Vitest and all six CI jobs #46595050875 passed at 527869bf. Distinct cue and paired acceptance remain open.
  - [x] EL06 isolated D2 Erosion candidate: compatible dark-archer projectile, 10% slow for 2s on accepted HP damage, refresh only, freeze takes precedence and clears erosion, no DoT or new actor/timer owner. Local extracted status-owner RED 3 failed / 1 passed → GREEN 4/4; runtime/bridge/balance Vitest and full CI #46625771438 at 9267ad68 passed all six jobs. Dedicated cue and paired acceptance remain open.
  - [x] EL07 isolated D2 Quake: berserker replaces original melee radius with 90px candidate circle and 1s windup, shared hit/telegraph radius and existing attack damage, no stun or extra hit. Local windup/radius RED 2 failed / 1 passed → GREEN 3/3; actual runtime/bridge/Canvas Vitest and full CI #46641240054 at 65ef32f1 passed all six jobs on attempt 2; first portrait-320 Hall animation assertion failed, root cause unconfirmed. Dedicated art/cue and paired acceptance remain open.
  - [ ] E06–10 and EL06–08 unique variants/affixes, original assets and real pressure/fairness acceptance pending.
  - [x] Hall CI portability: all six jobs passed at 396bb61 (#46562528721); 14 Hall checks and Linux gameplay/contact retained. Native WPE root cause remains open.
- [ ] S05-GATE: Independently release-ready (all applicable verification).
- [ ] S05-MERGED: Authorized integration and reverify.
- [ ] S05-PUBLISHED: Authorized deployment/tag/Release.
- [ ] S05-PRODUCTION: Public gameplay verified.

### Stage 06 — Hero Trials + Build Lab
- [x] Hostile faction final-lifetime collision parity: port Stage 03 ed1e8283 regression to identical projectile function; extracted RED 2 failed / 4 passed → GREEN 6/6, runtime Vitest 29/29, full ecosystem #46659517306 at 55ba5d09 passed (2908 tests); actual screening #46659517212 passed 432/432 with identical aggregate outcomes; trial fairness remains open.
- [x] S06-RECEIPT: Require matching trial mode and minimum real victory time in addition to actual boss identity and hero; preserve role-only stars on legitimate losses. Isolated actual evaluator RED 2/4 → GREEN 4/4; full CI #46478703754 at d4883194 passed.
- [ ] S06-SCOPE: M01 six first-tier trials, then remaining 12 as independently complete; M07 isolated reward-free lab; domain ownership, TDD and evidence per roadmap.
  - [x] Inherit fractional relic recovery regression fix from 6f295ea: zero regen and curse drain cannot create HP, positive recovery uses shared accounting. Isolated RED 4/7 failures → GREEN 7/7; full CI #46478703754 at d4883194 passed.
  - [x] Repeat actual role screen at d4883194 (#46478703099): 402/402 valid, no errors/missing; Ranger 1/57 and 0/30 paired movement wins; all six tier-II groups 0/6 wins (censored kept separate). Fairness and legal-build comparison remain open.
  - [x] Candidate B screening 46456034775 at cd565bc: 402/402 valid, zero errors/missing; Ranger 0/57.
  - [x] Candidate C screening 46456190848 at 0ce8a3f: 402/402 valid, zero errors/missing; Ranger 1/57 (tier III), tier I/II still zero.
  - [x] Add actual selected-build and choice trace to all 402 screening observations (offers, commands, UI acceptance, final skills/evolutions/content/relics, effective outgoing damage, total incoming damage, healing/shields and boss timings). Local exact-runner RED 2 failed → GREEN 2/2; real engine regression and full ecosystem #46603944026 passed; all 402 diagnostic rows independently validated from pinned #46603943389 artifacts at ffc2c0d6. Incoming damage source attribution and actual build/policy fairness remain open.
  - [x] Run 15 matched Ranger survival-priority upgrade candidates against the existing fixed-movement expert control (417 total exact rows). Same legal build/seed/input/encounter/criteria; maxhp → shield → heal → first offered, no runtime tuning. Local selector + collector RED 3 failed / 1 passed → GREEN 4/4; actual engine, ecosystem #46626528936 and screening #46626529062 passed at 9aafccc7. Raw 15 matched control/candidate pairs verified: 0 wins in both, 15 losses → 14 losses + 1 censored; no balance acceptance.
  - [ ] Review matched outcomes and actual selected builds; improve Ranger viability without changing trial criteria; rerun current-HEAD recovery parity and verify full CI. Screening collector now requires finite nonnegative elapsed seconds for all five groups (local RED 1 failed / GREEN 5/5; fresh screening #46644628318 at ffba5277 passed 417/417, 5/5 collector tests; full ecosystem #46644628321 passed).
  - [x] Candidate C: Ranger 145 HP / 24 ATK; Shadowblade 135 HP; actual 402/402 B/C matched artifact rows verified (#46456034775 / #46456190848), base clears 33→35; Ranger 0→1 and Shadowblade 4→5, trial criteria unchanged. Final role fairness and numeric acceptance open.
  - [x] Candidate B: elite contact-only premium 1.25 → 1.10, independent from active ATK; actual 402/402 A/B matched artifact rows verified (#46455627387 / #46456034775), base clears 31→33. Numeric acceptance open.
  - [x] Post-ES4 role baseline: run 46453374096 at d0b6942, 402/402 valid, all workflows green; Ranger 0/57 and 0/30 paired movement wins. Historical baseline only.
  - [x] Candidate A: same contact growth 0.5 as Stage 01; actual 402/402 matched baseline/A rows verified (#46453374096 / #46455627387); base clears 29→31, Ranger remains 0/57. No changed star criteria. Isolated candidate comparison only; numerical acceptance open.
  - [x] Implement isolated DEV Build Lab engine controls and reward/XP/selection boundaries; actual XP owner isolated RED grants level/XP → GREEN grants neither, normal parity passed. Full engine tests pending.
  - [x] Prior Build Lab engine tests passed at `f940d95` (run 46384613025, verify: 2,718 passed / 28 skipped); Hall Browser failed WebKit desktop, so release gate remains open.
  - [x] Prevent random interactive world-event director installation in Build Lab; actual initialization expression isolated RED 1 failed / 1 passed → GREEN 2/2. Real engine regression added; current-HEAD CI pending.
  - [x] Suppress XP drop creation in both authoritative legacy/faction kill owners while preserving damage, kill telemetry and ordinary rewards; isolated actual drop expressions RED 2 failed / 2 passed → GREEN 4/4; full combat/engine regression pending.
  - [x] Add explicit guarded training reset using the existing run start owner, without settlement; isolated command contract RED 5 failed → GREEN 5/5, actual engine reset regression added; full CI pending.
  - [x] Verify prior isolation, XP suppression and training reset engine tests at `98ef2f9`: 2,722 Vitest passed / 28 skipped; verify and Hall Browser passed (run 46392685575), general CI passed (46392685685). Browser training UI still pending.
  - [x] Extend Build Lab target command to existing faction and named boss catalogs; reuse bounded terrain placement and combat spawn owners. Isolated routing RED 2 failed / 3 passed → GREEN 5/5; actual engine tests added, latest CI pending.
  - [x] Expanded target real engine regression passed at `5bae088` (2,723 Vitest passed / 28 skipped; verify job 141762900468). Hall Browser failed on WebKit portrait-320; full gate still open.
  - [x] Isolate Build Lab audio/accessibility storage and disable auth-only Firebase initialization; actual composition expressions RED 3 failed / 3 passed → GREEN 6/6, engine/App/composable regressions added; current CI pending.
  - [x] Audio/accessibility/auth isolation regressions passed at `7bcab95` (2,726 Vitest passed / 28 skipped; verify 141772832901); WebKit portrait crash persists, full gate open.
  - [x] Add dedicated `make dev-build-lab` entry and pause controls for existing eligible skills/19 targets/reset/finish; isolate language preference; add release guards and engine/UI regression tests. Source contracts verified; full CI and browser acceptance pending.
  - [x] Add menu-only in-memory Hall configuration command using canonical prerequisite/rank/attunement validation, defensive copy and immutable real run snapshot. Engine regression added; full CI pending.
  - [x] Build Lab entry, control, locale and Hall configuration regressions passed at `9715756` (283 files, 2,730 tests / 28 skipped; verify 141780710898). WebKit portrait-320 crash remains open.
  - [x] Route the existing Hall tree purchase/attunement UI to a disposable training projection, using canonical talent validation and virtual embers; clear training build without touching permanent progression. Mounted real App regression added; current CI pending.
  - [x] Add real Build Lab Chromium/WebKit browser gate for representative portrait/landscape/desktop, 19 target buttons, boss spawn/reset, zero reward and no localStorage changes; preserve Hall gate and add crash resource diagnostics. First run pending.
  - [x] Prior full CI passed at `8a46d99`: 2,731 tests / 28 skipped, 6 Build Lab browser checks and Hall Browser passed (run 46401252024); prior intermittent crash root cause remains unconfirmed.
  - [x] Investigate WebKit failure at `77ffd8f`: real Build Lab 6/6 passed; Hall desktop WPEWebProcess RSS grew from 208152 to 1424632 KiB with scroll stability timeout, followed by crash. Remove invisible combat Canvas rendering in opaque menu/Hall while preserving audio/rAF and live combat; isolated callback RED menu draws 1 → GREEN 0. Actual browser frame-counter assertions added; full CI pending, crash cause not proven.
  - [x] Fix false timed-boss arrival warning in manual Build Lab (real countdown RED returned 5s; GREEN null, ordinary endless unchanged). Add actual engine catalog coverage for all 19 selectable targets and extend existing mounted App regression to a legal keystone purchase + attunement + run snapshot + reset. Add real desktop browser attunement checks; full CI pending.
  - [x] Exact HEAD `4ae5aaf`: all CI succeeded, 2,751 Vitest / 30 skipped, 286 files, Build Lab 6/6, Hero Trial 6/6, Hall 14/14 browser checks. Target/attunement engine and browser tests passed; intermittent WebKit root cause and physical device acceptance remain unconfirmed.
  - [x] Hero Trial panel UX: individual tier history and selected-state styling, separate menu/HUD/result identity, localized targets, 11px minimum secondary copy, touch and keyboard affordances. Isolated presentation-model 3/3, mounted component 1/1, full ecosystem #46646875304 at 3b17b59f passed (291 files, 2905 tests, 33 skipped; 6/6 Hero Trial and 6/6 Build Lab browser checks). Physical devices remain open.
  - [x] Measure all four Ranger movement/build combinations with 15 matched stage/seed pairs each, extending the real screening to 432 rows and preserving existing control identities; local exact collector RED 3 failed / 3 passed → GREEN 6/6; pinned screening #46654545667 at da2c7d65 passed all seven jobs, 432/432 valid, zero errors/missing. Fixed/movement/survival/combined role events met in 15/13/14/10 of 15 runs; all four groups zero wins (survival 1 censored). No fairness or numeric acceptance.
  - [ ] Verify real physical device layout and continued WebKit stability.
  - [x] Add actual owner-derived role evidence for all six heroes: distinct priority targets, multi-target active damage, hostile guard block, ambush, companion damage and actual ward absorption. Weak deduplication resets with the run; no Lab credit or new balance numbers. Isolated helper verified; real owner Vitest pending.
  - [x] Export role-event counts in existing real-engine screening; add isolated six-hero CI measurement matrix (five legal build stages × three policies × three paired seeds, candidate 180s horizon in existing quick mode). Evidence job pending; not a trial acceptance result.
  - [x] Role screening completed 270/270 at `77ffd8f`, workflow 46402849380, all six jobs success. Full Verify 2,738 tests / 29 skipped. Knight measured 0–3 guard events and Paladin 2–11 ward events: universal 15 invalid for these observed proxies; use measured per-role candidates after encounter design/approval.
  - [x] Implement six stable Tier I IDs and independent clear/role/time evaluation against authoritative completed run evidence; reject foreign heroes, invalid clock or false victory, merge stars monotonically without issuing rewards. Isolated actual module test RED missing import → GREEN 13 checks; Vitest and offline proxy star-screening added, CI pending.
  - [x] Exact HEAD `92c5338` passed all three workflows: 285 test files, 2,744 passed / 29 skipped, six Build Lab browsers and Hall QA, 270/270 second screening runs. Prior intermittent crash cause remains unconfirmed.
  - [x] Centralize measured candidate trial criteria under modes.json, add bounded V4-only trial star records and atomic zero-reward settlement using existing receipt ledger; cover replay, failed commit pointer, reload, invalid data, ordinary progression parity. Actual Vitest pending; no real profile/production entry enabled.
  - [x] Add isolated DEV Tier I launch for each selected hero, reuse existing actual quick encounter and owned build, independent clear/role/time stars, zero-reward transaction and same-trial retry/normal-mode restoration. Bilingual lobby/HUD/result panel and production artifact guard. Actual regression tests added, CI pending. Candidate 180s is a time-star target, not a hard deadline; late clear can earn clear without time. No production enablement.
  - [x] Switch six-hero seeded screening from ordinary quick proxy to actual Tier I entry/receipt (all five investment stages, three policies, three seeds); migrate V3 fixtures through real V4 loader, assert terminal stars and zero ordinary progression, censored no-write. Add six real browser lobby/HUD/abandonment checks, retain Hall and Lab gates. CI pending.
  - [x] At `af29487`, actual Tier I receipt screening passed 270/270 and Verify passed 285 files / 2,748 tests / 29 skipped. Build Lab 6/6 passed. Hero Trial browser failed because the mounted HUD is intentionally hidden in the collapsed mobile information drawer (CI 46413866053). Correct the test to assert initial collapse, expand/inspect/close, then abandon; use existing stable pause leave ID and record failure diagnostics. Current-head browser evidence pending.
  - [x] Downloaded and analyzed all six actual CI artifact ZIPs at `af29487`, pinned config `1c545746`: 36 clears, 191 losses, 43 censored, 28 three-star results. Knight 2/45 three-star vs 10/45 clears; fresh builds only 2/54 clears across heroes. Record per-hero metrics and preserve tuning pending paired evidence.
  - [x] Add isolated paired Knight guard timing measurement (15 expert seed/build pairs, 30 runs) using actual visible projectile/aimed slam threat, actual Q/dash commands, no artificial hits or gameplay tuning. Add focused policy tests; CI pending.
  - [x] `4ae5aaf` paired Knight policy results: fixed vs timed 5/15 vs 14/15 role targets, 7 vs 4 clears, 2 vs 4 three stars; actual 300/300 screenings and full CI passed. No tuning changes on this evidence alone.
  - [x] Author six distinct Tier I assault/boss combinations using existing spawn and boss owners; stable warning/spawn/audio identity, no ordinary boss rotation pollution, reset/home isolation and unchanged recovery/actor cap. Bilingual menu preview, actual engine/spawn tests and pinned encounter screening metadata added; latest CI pending.
  - [x] Require the assigned named boss's actual kill evidence at both victory and atomic star evaluation owners; reject missing/wrong/zero/non-finite identity. Isolated evaluation RED 4/6 failed → GREEN 6/6, actual engine regression uses the live spawned boss and real damage owner. Full CI pending.
  - [x] Downloaded all 6 authored Tier I artifacts at `d0107f9` (270 observations + 30 guard comparison runs). 30 wins / 166 losses / 74 censored, 25 three-star. Ranger 0 wins and 14 censored; actual tuning still open. Verify at d0107f9 passed 2,763 tests / 30 skipped.
  - [x] Add remaining 12 candidate Tier II (actual challenge mode) and Tier III (actual standard endurance) encounters in isolated DEV only, distinct assigned bosses and assault compositions, separate persistent star IDs and mode validation, bilingual tier selection, actual engine/store regressions and 72 extra real screening runs. No new tuning values; thresholds reuse existing role targets and time-star grace. CI pending; not released or approved.
  - [x] Add browser checks of all three tier selectors, touch bounds, mutually exclusive selection, localized heading/time and selected tier HUD in Chromium/WebKit across 320 portrait, 844 landscape and desktop; verify abandonment writes no stars to any tier. CI pending.
  - [x] Exact HEAD `ecfb922` general and full ecosystem CI passed: 286 files / 2,774 Vitest / 31 skipped, six Build Lab and six Hero Trial browser cases passed including three tiers. Screening run 46419619088 partially cancelled; retry requested, not a 372/372 result.
  - [x] Project live trial role progress and remaining time from actual gameplay clock at existing HUD cadence; distinguish expired time-star from failed clear, show final role count and actual elapsed time, native progress control and bilingual labels. Isolated source RED missing progress fields → GREEN five cases; actual engine, component and browser regressions added, CI pending.
  - [x] Add SHA-pinned aggregate CI evidence gate for exact 372 expected observations (270 Tier I, 30 Knight pairs, 72 later tiers); reject missing, duplicate, mismatched context, errors and contradictory stars, summarize wins/losses/censored separately. Focused isolated collector checks passed; workflow and Node tests pending. Explicit immutable SHA concurrency, cover spawn/step/boss/director changes in paths.
  - [x] At `a6c09ed` all three workflows passed, 287 files / 2,776 tests / 31 skipped and 26 browser checks; exact pinned aggregate 372/372, no missing/errors. All 18 trials measured. Ranger 0/57 clears (42 losses, 15 censored), so balance acceptance remains open.
  - [x] Add paired Ranger movement screening (15 legal stage/seed pairs, 30 additional observations). Use existing terrain collision and real input commands to keep range, retreat from legacy threats and collect nearby XP, no changes to actual gameplay or numeric balance. Extend aggregate gate to 402. Focused policy/collector regressions added; current CI pending.
  - [x] Add collapsible Build Lab combat measurements (actual clock, effective damage, average DPS, kills, damage taken, effective heal/shield absorption, overkill, casts) using existing bounded telemetry without extra frame work, rewards or writes. Test actual damage owner, pause/reset and six browser cases; current CI pending.
  - [ ] Tune/approve role goals and encounter balance; verify current exact-head results and physical device QA.
  - [ ] Re-screen all 18 trials after inbound ES4 contact, including Ranger spacing and Shadowblade melee survival; review thresholds and Build Lab incoming-pressure evidence.
- [ ] S06-GATE: Independently release-ready (all applicable verification).
- [ ] S06-MERGED: Authorized integration and reverify.
- [ ] S06-PUBLISHED: Authorized deployment/tag/Release.
- [ ] S06-PRODUCTION: Public gameplay verified.

### Stage 07 — Mythic Awakening II
- [ ] Hostile faction final-lifetime collision parity: port Stage 03 ed1e8283 regression to byte-identical projectile function; extracted RED 2 failed / 4 passed → GREEN 6/6, actual runtime Vitest/CI and renewed paired balance evidence pending.
- [x] S07-OVERFLOW: Inherit Stage 04 lethal overflow conservation and extend isolated ordered phase gate to all four bosses; actual-source gate RED 2/8 → GREEN 8/8,  No public mythic form or attacks. Real controller.test.ts (64 tests) and full CI #46581615738 passed at f41f1fdf; actual mythic content/host remains open.
- [ ] S07-SCOPE: B03/B04, D4–D5 and compatible A01–12; no unimplemented oath; domain ownership, TDD and evidence per roadmap.
  - [ ] Explicit B01/B02 D3+, B03/B04 D4–5 mastery HP screening: replace ordinary base with spec candidate before combined mode/tier scaling, reject missing/lower/mismatched snapshots, no public variant or attack change; isolated spawn calculation RED 4 failed / 1 passed → GREEN 5/5, actual controller Vitest and CI pending.
  - [x] Isolated D3–D5 stat resolver with only A01–03 effective stat oaths, immutable capped combined modifiers and ordinary tier parity; 11 isolated checks passed, real spawn Vitest and full CI #46562974636 at b951987 passed. No UI/settlement or mythic activation.
  - [x] A05 Barren Land candidate: immutable two-point snapshot, shared healing owner, relic/cap interactions and D1 parity; isolated Node RED 5 failed → GREEN 7 passed; real Vitest and full CI #46562974636 at b951987 passed; paired screening pending.
  - [x] A06 Broken Pact candidate: one fewer ordinary reroll, same display/action allowance, special tiers and Hall ownership preserved; isolated RED 4 failed → GREEN 8 passed; full CI #46494484300 at d4e5cd0 passed (candidate only, paired screening/public activation pending).
  - [x] A04 Blood Moon Horde candidate: replaces scheduled swarm composition without increasing count or cadence; legacy/faction, mode and duplicate guards. Isolated RED 4 failed → GREEN 6 passed; full CI #46496746900 at e160880 passed; UI/paired screening remains open.
  - [x] A11 Chaos Gate candidate: one extra distinct challenge marker per run within current event budget, no extra scheduler, compatible standard/endless/challenge only. Isolated source RED 2/5 → GREEN 5/5; actual runtime Vitest and full CI #46562974636 at b951987 passed; paired balance pending.
  - [x] A08 Eternal Hunter existing-identity candidate: replaces one planned slot per eligible 10-pulse roster period, +10pp nominal share capped at 50% for changed rosters; preserves already-capped compositions, no extra actors or RNG. Local RED 2 failed / 2 passed → GREEN 4/4; real spawn/resolver/balance Vitest and all six CI jobs #46596469688 passed at d38824dd. New pursuit variants and paired pressure remain open.
  - [ ] B03/B04 mechanics, remaining A07–10/A12, unlock compatibility and actual reward acceptance pending; no public selection until complete.
  - [x] Port Hall matrix from verified Stage 02 dce2499b: actual original unsharded enumeration isolated RED 2 failed / 1 passed → exact port GREEN 3/3, both tested file blob hashes matched; 14 original checks retained.
  - [x] Confirm complete native Hall and gameplay CI after portability port: all six jobs passed at 1304037e (#46577484549); Linux WPE crash root cause and physical-device gates remain open.
- [ ] S07-GATE: Independently release-ready (all applicable verification).
- [ ] S07-MERGED: Authorized integration and reverify.
- [ ] S07-PUBLISHED: Authorized deployment/tag/Release.
- [ ] S07-PRODUCTION: Public gameplay verified.

### Stage 08 — Endgame Expansion
- [x] Hostile faction final-lifetime collision parity: port Stage 03 ed1e8283 regression to byte-identical projectile function; extracted RED 2 failed / 4 passed → GREEN 6/6, runtime Vitest 29/29, full ecosystem #46659961396 at 917aec9e passed (2903 tests); paired balance acceptance remains open.
- [x] S08-OVERFLOW: Inherit Stage 04 lethal overflow conservation and extend isolated ordered phase gate to all four bosses; actual-source gate RED 2/8 → GREEN 8/8,  No public mythic form or attacks. Real controller.test.ts (64 tests) and full CI #46575618370 passed at 100f0950; actual mythic content/host remains open.
- [ ] S08-SCOPE: M02 mythic rush, M03 endless abyss, M06 chaos rotation; own receipt rules; domain ownership, TDD and evidence per roadmap.
  - [x] M03 isolated epoch timeline: exact 180-second boundaries, repeat after 900, simulation pause/reset, capped candidate pressure, real major-event identity checks preserved. Isolated 8/8 GREEN; full CI #46562375172 at e3436c4 passed. No public variant or new reward path.
  - [x] M06 isolated seeded Chaos Rotation: candidate 60s clock boundary, active/next preview and shared existing modifiers, original objective parity; local RED 4 failed → GREEN 4 passed; full CI #46562375172 at e3436c4 passed.
  - [x] M02 isolated four-boss order and one committed intermission choice, timeout/reset/retry and explicit host mythic identity; local RED missing runtime 5/5 → GREEN 5/5; full CI #46562375172 at e3436c4 passed. Actual mythic host/effects remain open.
  - [x] M02 intermission terminal precedence: a host callback that terminates a run cannot acknowledge a successful choice; exact source local Node RED 2 failed / 2 passed → GREEN 4/4, real Vitest (mythic-rush.test.ts 8/8) and all six CI jobs #46596039355 passed at a60fe522. Host-owned side effects are not rolled back by the runtime.
  - [ ] Connect epoch encounters/hazards to actual accepted content, M02 actual mythic host and intermission effects, M06 actual host/UI integration, real reward receipt and UI/device gates still open.
  - [x] Hall CI portability: native macOS WebKit matrix, 14 Hall checks plus Linux gameplay/contact preserved; all six jobs passed at 74cdb54 (#46574453107). Linux WPE-specific root cause remains open.
- [ ] S08-GATE: Independently release-ready (all applicable verification).
- [ ] S08-MERGED: Authorized integration and reverify.
- [ ] S08-PUBLISHED: Authorized deployment/tag/Release.
- [ ] S08-PRODUCTION: Public gameplay verified.

### Stage 09 — Apex Trials
- [x] Hostile faction final-lifetime collision parity: port Stage 03 ed1e8283 regression to byte-identical projectile function; extracted RED 2 failed / 4 passed → GREEN 6/6, runtime Vitest 29/29, full ecosystem #46660545498 at cc9c86f7 passed (2870 tests); paired balance acceptance remains open.
- [ ] S09-SCOPE: M04/M05, AT01–04 phased by actual dependencies; local fair records first; domain ownership, TDD and evidence per roadmap.
  - [x] Apex local record durable acknowledgement: require exact readback before claiming saved; no-op/corrupt/read-error regression RED 3 failed / 1 passed → GREEN 4/4, actual catalog-backed apex-records.test.ts 2/2 and full ecosystem #46660545498 at cc9c86f7 passed; host integration remains open.
  - [x] AT04 daily record identity: separate builds and fixed loadouts with same UTC seed; isolated RED 3 failed → GREEN 5 passed, full Vitest/CI #46563662412 at dcc9890 passed; run-host integration remains open.
  - [x] AT04 isolated local personal best storage: versioned daily/build/loadout key and guest/account namespace, validation, no wallet mutation, storage error handling; local Node RED missing module → GREEN 5/5; actual catalog/account Vitest and full CI #46563662412 passed; run-host integration pending.
  - [x] Inherit fractional relic recovery regression fix from 6f295ea: zero regen and curse drain cannot create HP, positive recovery uses shared accounting. Isolated RED 4/7 failures → GREEN 7/7; full CI #46563662412 at dcc9890 passed.
  - [x] AT01 virtual ranks, shared Hall prerequisites/attunement, configured 15/30/50 budgets and immutable detached snapshots implemented; actual-source isolated tests passed, full CI #46563662412 passed; engine integration remains open.
  - [x] AT02 fixed hero-specific virtual preset candidate: six matching root talents, shared snapshot validation, seed/hero/build/ruleset/loadout identity; isolated RED 3 failed → GREEN 3/3; actual catalog Vitest (11 tests in apex.test.ts) and full CI #46581504966 at 9e0a4174 passed. No public host or settlement.
  - [x] AT03 fixed mythic challenge candidate: reuse AT02 preset, require canonical named boss, separate boss/hero/seed/build/ruleset identity; isolated RED 3 failed → GREEN 3/3; actual catalog Vitest (apex.test.ts 14/14) and full CI #46587736834 at 68c463b9 passed. Real mythic host and fairness remain open.
  - [x] AT01 canonical flexible trial identity and AT01–04 local storage types: validate shared virtual build, normalize positive ranks and unordered universal selections, isolate seed/hero/budget/build/signature/resonance. Local fixture-backed Node RED 3 failed → GREEN 3/3; actual catalog and cross-category storage Vitest and all six ecosystem jobs #46594515642 passed at ff904b9e. No public ranking or actual settlement.
  - [ ] Connect isolated engine run kind, accessible loadout UI, no-wallet/no-settlement acceptance and versioned local records; keep AT02/03/04 absent until separately verified.
  - [x] Implement isolated UTC daily challenge date/seed/ruleset and legal fixed virtual preset; isolated date/seed RED/GREEN passed. Full integrated Vitest and real daily run/persistence remain pending.
  - [x] Hall CI portability: native WebKit matrix proven on Stage 11, all 14 viewport assertions and Linux gameplay/contact unchanged; Stage 09 full CI #46563662412 at dcc9890 passed all six jobs after porting missing contact browser script/harness; Linux WPE root cause remains open.
- [ ] S09-GATE: Independently release-ready (all applicable verification).
- [ ] S09-MERGED: Authorized integration and reverify.
- [ ] S09-PUBLISHED: Authorized deployment/tag/Release.
- [ ] S09-PRODUCTION: Public gameplay verified.

### Stage 10 — Chapter III
- [ ] Hostile faction final-lifetime collision parity: port Stage 03 ed1e8283 regression to byte-identical projectile function; extracted RED 2 failed / 4 passed → GREEN 6/6, actual runtime Vitest/CI and renewed paired balance evidence pending.
- [ ] S10-01: Candidate settlement-gated chapter unlock contract (implemented; full CI and host integration pending).
  - [x] Require matching committed run reward for chapter unlock; isolated actual-source Node RED 3 failed / 1 passed → GREEN 4/4 on shared contract; store-backed Vitest 7/7, full ecosystem #46655381644 at 1fd64558 all six jobs passed. Host integration remains open.
  - [x] Reject premature, non-finite or mismatched settled-mode chapter clear receipts; actual-source isolated RED 4/6 failed → GREEN 6/6, actual store-backed Vitest and full CI #46563160588 at ffe493e passed; host integration open.
- [ ] S10-SCOPE: Chapter III, B05, semi-open unlock, own art and mechanics; domain ownership, TDD and evidence per roadmap.
  - [x] Hall CI portability: native WebKit matrix proven on Stage 11, all 14 viewport assertions and Linux gameplay/contact unchanged; Stage 10 full CI #46563160588 at ffe493e passed all six jobs; Linux WPE root cause remains open.
- [ ] S10-GATE: Independently release-ready (all applicable verification).
- [ ] S10-MERGED: Authorized integration and reverify.
- [ ] S10-PUBLISHED: Authorized deployment/tag/Release.
- [ ] S10-PRODUCTION: Public gameplay verified.

### Stage 11 — Chapter IV
- [ ] Hostile faction final-lifetime collision parity: port Stage 03 ed1e8283 regression to byte-identical projectile function; extracted RED 2 failed / 4 passed → GREEN 6/6, actual runtime Vitest/CI and renewed paired balance evidence pending.
- [ ] S11-01: Chapter III-gated candidate unlock and shared invasion actor budget (implementation submitted; exact-head CI and chapter integration pending).
  - [x] Require matching committed run reward for chapter unlock; isolated actual-source Node RED 3 failed / 1 passed → GREEN 4/4 on shared contract; store-backed Vitest 9/9, full ecosystem #46655584422 at 7bdd6f77 all six jobs passed. Host integration remains open.
  - [x] Require finite canonical Standard duration and matching settled-mode ID for both chapter unlocks; isolated RED 4/6 failed → GREEN 6/6; both wrapper Vitest and full CI at 0abd2ed (#46498212917 attempt 2) passed. Host integration remains open.
- [ ] S11-SCOPE: Chapter IV, B06, distinct mechanics, final achievements; domain ownership, TDD and evidence per roadmap.
  - [x] Hall CI process isolation: preserve all 14 engine/viewport checks across fresh runners, separate gameplay coverage; selection RED 2 failed → GREEN 3 passed. At 0abd2ed (#46498212917 attempt 2), all native WebKit Hall, Linux Chromium and gameplay jobs passed; Linux WPE-specific root cause and physical device QA remain open.
- [ ] S11-GATE: Independently release-ready (all applicable verification).
- [ ] S11-MERGED: Authorized integration and reverify.
- [ ] S11-PUBLISHED: Authorized deployment/tag/Release.
- [ ] S11-PRODUCTION: Public gameplay verified.
