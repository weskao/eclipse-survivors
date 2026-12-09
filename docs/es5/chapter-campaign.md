# ES5 local chapter campaign

Run it through the existing `pnpm dev:es5` entry. The **Campaign** section
is separate from the unrestricted Chapter III/IV sandboxes and from the
existing Chapter I classic and Chapter II Advanced Trials lists.

- **II · Celestial Outpost** (`seraph-standard`): Standard D1 rules on the
  regular expedition terrain, with the existing Eclipse Seraph as the fixed
  end boss instead of the ordinary boss rotation.
- **III · Shattered Heaven**: unlocks after the designated Chapter II boss
  is defeated, the full Standard victory condition is fulfilled, and the
  run is successfully committed. The chapter uses Celestial Archon (B05).
- **IV · Total Eclipse**: unlocks after the same receipt-backed requirement
  in Shattered Heaven, against Celestial Archon. It features Eclipse
  Devourer (B06).

All campaign routes use the existing Standard D1 balancing. Ordinary
expeditions, labs, trials, review URLs, early exits, failed settlements,
and sandbox clears cannot grant chapter unlocks. The local V4 save is
namespaced and serialized through Web Locks; it never alters the regular
profile, chapter cards for existing modes, or the online wallet. The
campaign uses in-run upgrades, not seeded permanent playtest research.
A browser without safe local storage and locking leaves the campaign
unavailable instead of granting progress that cannot be saved. This is
a local ES5 branch feature, not a production deployment.

## Monster Encyclopedia

Open **Monster Encyclopedia** from the expedition lobby. ES5's ten evolved
enemies and both chapter bosses start undiscovered and reveal their own
Battle portrait and dossier after a defeat is recorded at Results. Existing
committed campaign boss discoveries are preserved. For the evolved-enemy
and Chapter III/IV sandbox routes, discoveries are kept in the current
browser tab's session storage and appear in the ES5 encyclopedia when you
return to the lobby. They do not grant campaign progress, achievements,
currency, or anything in the ordinary save. The two chapter portraits
use a still pose of the same battle rig and do not start a render loop.

### Unlocked dossier preview

Run `make dev-unlocked` (or `make test-unlocked` / `make phone-unlocked`), then open **Relic Vault (聖物庫) → ES5 Monster Encyclopedia Preview**. All 12 dossiers are directly viewable there and in the regular Monster Encyclopedia, with their canonical portraits, base stats and skills. Preview access never adds a defeat or changes chapter progression. The ordinary `pnpm dev:es5` campaign keeps the existing discovery rule; to preview there explicitly, use `VITE_ES5_ARCHIVE_PREVIEW=1 pnpm dev:es5`.

### Chapter boss attack Foley

B05 and B06 use six original attack-specific warning/release pairs. B05:
bell and radiant strike (Light Verdict), descending resonance and a double
shock (Dark Verdict), crystalline splinters (Broken Seal). B06: an unstable
rasp (Corruption), a tight suction and double snap (Devour), and a weighted
pulse with a spreading tail (Eclipse Ring). Confirmed player damage still
uses the existing damage cue, not a second per-target boss voice.

Rebuild the two committed mono PCM banks with
`node scripts/render-es5-chapter-boss-sfx.mjs`. All material is synthesized
offline from original code and has no external sample dependencies. The
banks use separate warning and release slices. The simulation owns their
timing and cancellation; the existing SFX bus owns mix, fallback and mute.
The terrain hazard and phase music retain their existing audio. Physical
device listening and a dense combat mix review are QA_PENDING.
