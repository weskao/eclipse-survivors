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
