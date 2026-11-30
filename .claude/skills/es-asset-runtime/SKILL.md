---
name: es-asset-runtime
description: Prepare and verify local Eclipse Survivors art when adding or replacing sprites, animation, scenery, icons, or effects used by Vue or Canvas.
---

# Integrate game art

1. Follow the mandatory [two-stage asset lifecycle](../../rules/asset-workflow.md). For new art, first register the TODO final-art brief and commit the temporary SVG in the owning asset directory. Use the existing domain binding and actual consumer, then promote to verified production WebP when independently authored art is ready. Keep source sheets where required to reproduce exports.
2. Inspect source sheets at full resolution. Record each crop's owner region, bounds, frame order, direction and pose. Check for neighboring pixels, clipped silhouettes and opaque matte. Keep authored directional frames in their original orientation and preserve the legacy mirror on its fallback path. For animated heroes, read the [rigid weapon and projectile rules](../../rules/hero-weapon-rendering.md).
3. Follow the owning manifest's conventions for source provenance, dimensions, frame geometry, transparency, hashes and size budget. Verify the exported files against the manifest. Keep a contact sheet for visual inspection where multiple frames or related assets need to be compared.
4. Write a failing regression for the intended runtime consumer. Connect the art through a Vite import or existing typed asset map. Exercise the real Vue state or Canvas draw path, including the correct frame and the fallback during decode failure or an unsupported pose. Keep hitboxes and telegraphs tied to gameplay geometry.
5. Inspect the live surface at intended display sizes and under reduced motion when applicable. Include representative screenshots or clips in the handoff. Report whether each asset was exported, wired, and observed in the game.
