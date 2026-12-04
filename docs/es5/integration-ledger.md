# ES5 integrated source ledger

The single development entry is `pnpm dev:es5`; choose the desired mode from the in-game menu. The merged source history retains all exact tips below, including older source art, candidate implementations and branch-specific tests. A historical file can be read with `git show <tip>:<path>`; it need not be duplicated or executed in the current playtest.

The working tree retains the combined ES5 Battle Scene, current campaign guards and record fixes, rather than restoring older copies of shared engine, menu, renderer or audio files. Stage 01's new ES4 parent brought the updated hero alignment/silhouette, cast-safe reward choices, low-health cue and distinct boss defeat audio and the subsequent cast/audio corrections into the active code. Restored content also includes the D0–D2 paired screening report and its tests, the five-variant art provenance manifest bound to existing assets, and the Build Lab's no-countdown and no-faction-XP checks. The shared launcher supersedes older per-stage entry commands. Release and deployment workflows were not changed by this intake.

| Source branch | Exact retained tip | Working-tree coverage |
| --- | --- | --- |
| `feature/es5-batch-05-monster-art` | `e50baea96daca75ef86f2cc2263ed18a97e4f7cb` | Original five variant masters, optimized strips and native render path |
| `feature/es5-stage-01-combat-balance` | `7a7ef91425c996fbf936c35ab686cd0a02eb974c` | Combat balance and current ES4 hero rigs/combat presentation |
| `feature/es5-stage-02-difficulty-selection` | `d5141d61a8e8258614dacd539f0f6a437d655a42` | Isolated D0–D2 selection, persistent candidate unlock and paired screening |
| `feature/es5-stage-03-monster-evolution-1` | `7d70fdc98c83d0f35407916352847c05e0bd65ba` | E01–E05 encounter behavior, visual fallbacks and art provenance |
| `feature/es5-stage-04-mythic-awakening-1` | `fee4847b991d59eca69d20c4131dc347b05eac61` | Isolated D3, Abyss/Frost patterns and phase score |
| `feature/es5-stage-05-monster-evolution-2` | `e10f9f9f3940692514e9c3b36756bc1e0a1e8a5a` | E06–E10, spawn budgets, variant art, telegraphs and audio |
| `feature/es5-stage-06-hero-trials` | `a412e05997c424f9abdf9d3eef9c24443a299d41` | Hero Trials, role evidence, unified Build Lab and no-reward guards |
| `feature/es5-stage-07-mythic-awakening-2` | `442ae8fb721ff4bc6070babab637c40642cfd779` | D3–D5 mastery, four boss patterns and compatible oaths |
| `feature/es5-stage-08-endgame-expansion` | `4fde9ccffba7207681423dd58af2d55a1bbe16d3` | Endless Abyss, Chaos and Mythic Rush |
| `feature/es5-stage-09-apex-trials` | `4198b126549260699f1667fc2f2d319398f09f6a` | Isolated Apex categories, UTC challenge identity and safe local bests |
| `feature/es5-stage-10-shattered-heaven` | `9a6e507ce4dc49f9479e60a677f3e439b0d9732f` | Chapter III Battle Scene, Archon and connected rig |
| `feature/es5-stage-11-total-eclipse` | `2a09ce25b8dba8e88f20f7fb08f93d6001581d43` | Chapter IV Battle Scene, Devourer and staged encounter |


Integration does not activate the formal Chapter III campaign gate. Chapter II's designated Standard encounter is a separate product decision. Never retire a source ref until the integrated ref has been independently verified on the remote, the source tip has not moved, and there is no protected, open PR, release or active development dependency. Stage 01 was updated during this intake and stays active.
