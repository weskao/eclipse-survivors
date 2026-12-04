# B05 Celestial Archon: battle playtest art

This set is loaded only in the offline, integrated Chapter III playtest.
Four transparent parts are native integer crops, encoded with lossless WebP.
Their dimensions, source bounds and checksums are pinned by the manifest.
Eight unchanged components come from the original Stage 10 candidate,
preserving the crowned mask, silver mane, armor and original limb details.
The relocated animation sampler binds both sets to the same rig with no
part exceeding one world pixel per three native art pixels (the portrait
display can be smaller). The standalone candidate preview is unchanged.

The ordinary art and bosses elsewhere in the game remain unmodified.
The actor is admitted only after every required part decodes correctly. All
part positions are driven by the simulation, including attack and transition
timing. PixiJS 8 composites the same anchored parts; devices without a
second available GPU context use Canvas with those same parts and pose.
No original World/Hall save receipts or public progression are enabled.
