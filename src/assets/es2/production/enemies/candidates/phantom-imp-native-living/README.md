# Phantom + Fire Imp: seven native living poses

These are **DEV Battle review candidates**, not production sign-off. Grounded and hovering silhouettes retain the same existing draw rectangle, right-facing convention, collision geometry, attack and phase clocks. The original six-frame strips stay in normal Battle and remain the decode fallback. No change to heroes, bosses or authored death animation.

| | Phantom | Fire Imp |
|---|---:|---:|
| Nominal Battle square | 152 px | 142 px |
| Canonical six-slot source | 210 px/cell | 210 px/cell |
| New independent authored square | 512 px | 512 px |
| Registered square (transparent padding, never magnified) | 616 px | 624 px |
| Packed texture (3 columns) | 1848 × 1848 | 1872 × 1872 |

**Pose ownership.** 0/1 nonidentical approach phases; 2 anticipates; 3 releases; 4 follows through; 5 is the phase/neutral-return form; 6 is a separately authored recoiling face, shoulder and limb pose. Two final atlas cells are transparent. Use these in the shared Faction state compositor only, with its existing safety fallback, facing, reduced-motion and authored-death precedence. Do not animate the three-by-three sheets as a 9-frame loop.

**Identity/registration.** Both new sources were drawn from each species's actual six-pose living strip; the contemporary 1000 × 720 Battle capture was inspected for scale and color. Phantom retains its torn purple-blue mantle, layered silver spiked pauldron, cyan breast sigil, elongated hands and tapering spectral train. The brow and cheek now read as spirit planes under the hood, not human skin. Fire Imp retains the two black horns, short red muzzle, yellow eyes, long fiery tail, mane and clawed hind legs, with no invented wings. An initial recoil pass with a white matte failed the alpha check and is excluded. The selected recoil master was instead generated against the new registered identities.

Middle-row release lifts the Imp off the ground as in its original source. Each registered cell uses only an integer translation to align the center of the visible body and the canonical foot/hover hem for that phase. This preserves the original jump arc instead of pinning every cell to a common baseline. Bright fire, transparent cloth holes, and limb gaps come from the original alpha rather than chroma-keying. Alpha <=4 is cleared. No rendered sprite was enlarged, downscaled, sharpened, warped, or interpolated during packing. The runtime continues to render at 1×.

**Evidence.** The sibling JSON files pin immutable original PNG hashes, unscaled Polytool WebP source masters, packed WebP hashes, source/registered alpha-128 bounds, near-visible alpha-4 bounds, and the full alpha fingerprint for every pose. Source-reference WebPs are for artists, not runtime loading. The packed alpha bytes and source archival WebP alpha both round-trip exactly. The asset test checks the actual occupied density against the same-pose canonical silhouette scaled to each actor's true Battle rectangle; transparent margin is not credited as painted detail. Existing runtime/browser and physical-device human review remain independent gates; an asset test is not gameplay or visual approval.

Project-local validation:

    pnpm exec vitest run src/assets/es2/production/enemies/candidates/phantom-imp-native-living.test.ts

Independent decoded-pixel audit (Python 3 + Pillow):

    python3 src/assets/es2/production/enemies/candidates/phantom-imp-native-living/verify_pixels.py

[1× comparison of decoded canonical and native candidate frames](review/one-x-comparison.webp) (static artwork check, not a Battle capture).
