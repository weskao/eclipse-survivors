# ES5 integrated source ledger

The single development entry is `pnpm dev:es5`; choose the desired mode from the in-game menu. The merged source history retains all exact tips below, including older source art, candidate implementations and branch-specific tests. A historical file can be read with `git show <tip>:<path>`; it need not be duplicated or executed in the current playtest.

The working tree retains the combined ES5 Battle Scene, current campaign guards and record fixes, rather than restoring older copies of shared engine, menu, renderer or audio files. Stage 01's new ES4 parent brought the updated hero alignment/silhouette, cast-safe reward choices, low-health cue and distinct boss defeat audio and the subsequent cast/audio corrections into the active code. Restored content also includes the D0–D2 paired screening report and its tests, the five-variant art provenance manifest bound to existing assets, and the Build Lab's no-countdown and no-faction-XP checks. The shared launcher supersedes older per-stage entry commands. Release and deployment workflows were not changed by this intake.

| Source branch | Exact retained tip | Working-tree coverage |
| --- | --- | --- |
| `feature/es5-batch-05-monster-art` | `a5afbafc44f507c33b04cbbbfa68888796b0003a` | Original five variant masters, optimized strips and native render path |
| `feature/es5-stage-01-combat-balance` | `7a7ef91425c996fbf936c35ab686cd0a02eb974c` | Combat balance and current ES4 hero rigs/combat presentation |
| `feature/es5-stage-02-difficulty-selection` | `b201699f021c5225b1ce4e8bd0aae999db578519` | Isolated D0–D2 selection, persistent candidate unlock and paired screening |
| `feature/es5-stage-03-monster-evolution-1` | `7a95e8f6d93dac0cf50059260cdff10927ac18c9` | E01–E05 encounter behavior, visual fallbacks and art provenance |
| `feature/es5-stage-04-mythic-awakening-1` | `049dd2fe23ea9c02b24011ccf7bffdc8488e57d1` | Isolated D3, Abyss/Frost patterns and phase score |
| `feature/es5-stage-05-monster-evolution-2` | `d2b4722c5600815b2d134e71f0e062c52d484dab` | E06–E10, spawn budgets, variant art, telegraphs and audio |
| `feature/es5-stage-06-hero-trials` | `698722def206e871a5a53c978674c0b9630682c5` | Hero Trials, role evidence, unified Build Lab and no-reward guards |
| `feature/es5-stage-07-mythic-awakening-2` | `2dede557b20ee3917abb3e09e5fb0a9f41a2830f` | D3–D5 mastery, four boss patterns and compatible oaths |
| `feature/es5-stage-08-endgame-expansion` | `348fd486288982bed767c99f1c0b542422911c48` | Endless Abyss, Chaos and Mythic Rush |
| `feature/es5-stage-09-apex-trials` | `ba6bc923ac485117224be76157a8ddc2912788d2` | Isolated Apex categories, UTC challenge identity and safe local bests |
| `feature/es5-stage-10-shattered-heaven` | `bc74d11be662c7a31a18240ed6cdcdc65632d224` | Chapter III Battle Scene, Archon and connected rig |
| `feature/es5-stage-11-total-eclipse` | `f410f12308b8d244dbb6c55dc276535b0d028417` | Chapter IV Battle Scene, Devourer and staged encounter |


Integration does not activate the formal Chapter III campaign gate. Chapter II's designated Standard encounter is a separate product decision. Never retire a source ref until the integrated ref has been independently verified on the remote, the source tip has not moved, and there is no protected, open PR, release or active development dependency. All twelve source branches received recent updates and remain active for cleanup purposes.

The eleven follow-up source tips each had their previously integrated tip and the already integrated ES4 cast/audio commit `7d229b78` as parents. Compared their merge resolutions with the joint runtime. Preserved the shared Mythic Rush reward-picker guard on every flush path and the no-release gate for all ten evolved candidate atlases. The independent per-stage test lists and commands do not replace the integrated suites and launcher. All exact branch snapshots remain available in Git.
