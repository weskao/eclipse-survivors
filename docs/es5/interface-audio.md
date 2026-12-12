# ES5 介面音效｜Interface audio

Scope: `feature/es5-integrated`, standalone edition (`make preview-es5`) and
the unlocked ES5 developer launcher. The default non-ES5 build keeps its
existing audio palette. This pass does not replace boss, enemy, hero, or
combat Foley, or change combat rules, prices, unlocks or progression.

## What gets feedback

The eight new one-shots share an original material palette: dry bronze
contacts, parchment edges, and muted mineral harmonics. Frequent cues stay
short and quiet (86–224 ms); a positive transition can ring for 400 ms.
The opener retains the authored ES5 portal cue. No sound is sourced from
another game.

| Moment | Sound and ownership |
|---|---|
| Generic button, local utility, entry to a small setting | Short bronze tap; opening detail dialogs, bestiary/skill cards (whole card, Info, Enter, or Space), comboboxes and battle information use the softer latch/open family. Explicit dossier motion toggles use a mechanical click; cursor previews stay quiet. |
| Tabs and local selection | Parchment and light metallic pair: Expedition vs. Hero Trials, Hall categories/trees, Archive collections, trial tiers, mastery tier/boss, Apex rules/hero/boss/budget/tree, Build Lab targets/skills tabs and confirmed dropdown option. Keyboard tab moves and dropdown commits use the same activation path. |
| Toggle, enable SFX, opt out of reveal; oath, Apex rank/attunement, training loadout | Two-part mechanical click; validated training edits own it. Explicit SFX off is silent immediately, and zero volume never plays a preview. |
| Back or dismiss | Short falling latch on return or accepted dialog dismissal (close, Escape, or completed backdrop gesture), including the combat drawer, pinned equipment details, and closing training metrics. Automatic focus/hover detail cleanup is silent. If the action already pauses/resumes, that semantic cue wins. |
| ES5 mode picker and routes | Existing bronze portal signature opens the picker. Mastery and Apex open with inspection; a successful campaign/mode setup uses the short seal chord; failed setup uses a quiet damped strike. Apex Start, expedition/hero-trial Start, retry and reset use the engine's established start cue, not a second click. |
| Build Lab, reward choices and combat boundary | Accepted ordinary/faction spawn uses a seal; rejected spawn/skill uses a muted strike. Boss entrance, evolution, pause/resume, valid reroll, reward accept, paid Hall upgrade/unlock, result, finish and exit keep their engine-owned sounds. Open training metrics use the inspection latch. |
| Hover | One very quiet glint for selected button groups with a mouse only; no repeating across nested text/icons, no touch hover or continuous navigation noise. Hall keeps its authored inspect/hover/rank cues. |
| Deliberately silent | Disabled/locked and unchanged selections, slider drag, typing/search, scrolling, joystick, focus restoration, state refresh, and automatic transitions without a player action. Visible feedback is never removed. |

Architecture: one shared host audio owner across ES5 submenus and expedition
instances, original SFX gain separate from music, bounded non-looping PCM
prepared in staggered tasks after a trusted unlock. One immediate finite
fallback when not warmed, no delayed replay and no per-control AudioContext.
Music is not restarted on a tab, picker, or switch; deliberate game scene
transitions still own their score. Audio preferences are common to the ES5
edition, not changes to gameplay save separation. The original hero, monster
and BOSS sound owners remain in place.

## References

- [Supergiant: Hades High Speed patch notes](https://www.supergiantgames.com/blog/hades-the-high-speed-update-patch-notes/) uses distinct feedback for unlocks and transitions, rather than treating every interaction as the same event.
- [Naughty Dog: The Last of Us Part II accessibility](https://blog.playstation.com/2020/06/09/the-last-of-us-part-ii-accessibility-features-detailed/) separates cues by what players need to know and retains visual alternatives.
- [Audiokinetic Wwise Project, UI examples](https://www.audiokinetic.com/download/documents/WwiseProjectAdventure_en.pdf#page=148) discusses implementing short menu-selection events to support the game's aesthetic.
- [Xbox Accessibility Guidelines 105](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/105) separates control of music and other audio; ES5 retains its existing music/SFX controls rather than inventing another settings layer.

## Verification

`src/game/audio/es5-interface.test.ts` checks PCM headroom, duration,
determinism, input classification, disabled/managed actions and scoped
dispatch. Existing host, DOM, mixer, battle, and release tests protect the
shared paths. Browser/emulated-touch measurements are not physical
iOS/Android speaker or listening acceptance.

With Playwright available, start `make preview-es5` and run
`node scripts/es5-interface-audio-browser.mjs`. The smoke test records actual
Web Audio one-shot submissions from the built UI across mouse, keyboard and
emulated touch. It checks native dropdown confirmation, the disabled and
muted paths, one context, uninterrupted menu music, Hall navigation, battle
information and equipment details, and real Build Lab controls. It does not
claim physical-speaker listening.
