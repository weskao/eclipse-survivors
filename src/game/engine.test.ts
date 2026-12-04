import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEngine, type Engine } from './engine'
import { createMetaProgressionStore, META_V3_HEAD_KEY, META_V3_SLOT_KEYS } from './content/meta/store'
import type { AudioSystem } from './audio/types'
import { DURATION } from './constants'
import { sampleHeroAnimation } from './render/animation'
import { COMBAT_FX_BY_KIND } from './render/es2/combat-vfx'
import { hit } from './combat'
import { seeded, setRandom } from './math'
import { acquireRelic, inventorySnapshot, resetRelics } from './content/relics/runtime'
import { MONSTER_IDS, isNamedBoss } from './monster-catalog'
import { FIRST_HERO_TRIALS, getHeroTrialEncounter, getHeroTrialDefinition, type HeroTrialId } from './content/objectives/hero-trials'
import { MODES } from '../meta/modes'
import * as worldEventRuntime from './content/world-events/runtime'
import type { GameMode, SfxCue, UpgradeId } from './types'

class SpyAudio implements AudioSystem {
  cues: SfxCue[] = []
  screens: GameMode[] = []
  unlocked = false
  wakeCalls = 0
  interruptions = 0
  musicOn = true
  sfxOn = true
  musicVolume = 100
  sfxVolume = 100
  setMusicVolume(value: number): void { this.musicVolume = value }
  setSfxVolume(value: number): void { this.sfxVolume = value }
  wake(): void { this.unlocked = true; this.wakeCalls++ }
  interrupt(): void { this.interruptions++ }
  resultThemes: Array<'victory' | 'defeat' | null> = []
  setResultTheme(theme: 'victory' | 'defeat' | null): void { this.resultThemes.push(theme) }
  setCombatIntensity(): void {}
  playSfx(cue: SfxCue): void { this.cues.push(cue) }
  tick(): void {}
  onScreen(mode: GameMode): void { this.screens.push(mode) }
  resetBattleClock(): void {}
  toggleMusic(): boolean { return (this.musicOn = !this.musicOn) }
  toggleSfx(): boolean { return (this.sfxOn = !this.sfxOn) }
  disposed = 0
  dispose(): void { this.disposed++ }
}

let audio: SpyAudio
let engine: Engine
beforeEach(() => {
  setRandom(seeded(7))
  audio = new SpyAudio()
  engine = createEngine({ audio })
  engine.state.W = 1280
  engine.state.H = 720
})
afterEach(() => {
  setRandom()
  localStorage.removeItem('eclipseUpgradeEffect')
  localStorage.removeItem('eclipseCameraShake')
  localStorage.removeItem('eclipseHeroHpBar')
  localStorage.removeItem('eclipseHeroXpBar')
})

// Stage the same real enemy strike for defeat tests; zeroing HP alone skips
// the damage event that triggers settlement.
function stageLethalPounce(state: Engine['state']): void {
  const hero = state.hero!
  hero.hp = 1
  hero.attack = 10
  state.mobs = [{ x: hero.x, y: hero.y, type: 'slime', hp: 30, max: 30, r: 18, speed: 0, dmg: 50, phase: 0, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0, ai: { state: 'attack', timer: 0.1, attack: 'pounce', aimX: hero.x, aimY: hero.y, dirX: 0, dirY: 0, cycle: 0 } }]
}

const key = (code: string): void => { window.dispatchEvent(new KeyboardEvent('keydown', { code })) }

describe('home selection persistence', () => {
  it.each([
    ['knight', 'knight', 'quick'],
    ['ranger', 'ranger', 'standard'],
    ['wizard', 'wizard', 'endless'],
    ['shadowblade', 'knight', 'challenge'],
    ['spirit-summoner', 'wizard', 'boss-rush'],
    ['crimson-paladin', 'knight', 'endless-eclipse'],
    ['shadowblade', 'knight', 'relic-hunt'],
    ['spirit-summoner', 'wizard', 'cursed-expedition'],
    ['crimson-paladin', 'knight', 'chaos-arena'],
  ] as const)('restores %s with %s legacy job in %s mode before starting a run', (hero, job, mode) => {
    engine.selectHero(hero)
    engine.selectRunMode(mode)
    const freshAudio = new SpyAudio()
    const reopened = createEngine({ audio: freshAudio })
    expect(reopened.ui.heroId).toBe(hero)
    expect(reopened.ui.choice).toBe(job)
    expect(reopened.ui.runMode).toBe(mode)
    expect(reopened.state.heroId).toBe(hero)
    expect(reopened.state.choice).toBe(job)
    expect(freshAudio.cues).toEqual([])
    expect(freshAudio.wakeCalls).toBe(0)
    reopened.start()
    expect(reopened.state.heroId).toBe(hero)
    expect(reopened.state.runMode).toBe(mode)
  })

  it('reads the latest stored selection on returning from combat without a select cue', () => {
    engine.selectJob('ranger')
    engine.selectRunMode('standard')
    engine.start()
    localStorage.setItem('eclipseSelectedHero', 'spirit-summoner')
    localStorage.setItem('eclipseSelectedRunMode', 'relic-hunt')
    audio.cues.length = 0
    engine.goMenu()
    expect(engine.ui.mode).toBe('menu')
    expect(engine.ui.heroId).toBe('spirit-summoner')
    expect(engine.ui.choice).toBe('wizard')
    expect(engine.ui.runMode).toBe('relic-hunt')
    expect(audio.cues).toEqual(['scene'])
    engine.start()
    expect(engine.state.heroId).toBe('spirit-summoner')
    expect(engine.state.runMode).toBe('relic-hunt')
  })

  it('stores an explicitly selected default mode without replaying selection audio', () => {
    expect(localStorage.getItem('eclipseSelectedRunMode')).toBeNull()
    engine.selectRunMode('quick')
    expect(localStorage.getItem('eclipseSelectedRunMode')).toBe('quick')
    expect(audio.cues).toEqual([])
  })

  it('replaces both stored selections immediately, even without starting combat', () => {
    engine.selectHero('shadowblade')
    engine.selectRunMode('boss-rush')
    engine.selectJob('wizard')
    engine.selectRunMode('quick')
    expect(localStorage.getItem('eclipseSelectedHero')).toBe('wizard')
    expect(localStorage.getItem('eclipseSelectedRunMode')).toBe('quick')
    expect(createEngine({ audio }).ui).toMatchObject({ heroId: 'wizard', choice: 'wizard', runMode: 'quick' })
  })

  it.each(['removed-id', 'constructor', '__proto__', ''])('ignores invalid saved IDs (%s) independently', invalid => {
    localStorage.setItem('eclipseSelectedHero', invalid)
    localStorage.setItem('eclipseSelectedRunMode', 'challenge')
    expect(createEngine({ audio }).ui).toMatchObject({ heroId: 'knight', choice: 'knight', runMode: 'challenge' })
    localStorage.setItem('eclipseSelectedHero', 'ranger')
    localStorage.setItem('eclipseSelectedRunMode', invalid)
    expect(createEngine({ audio }).ui).toMatchObject({ heroId: 'ranger', choice: 'ranger', runMode: 'quick' })
  })

  it('keeps the active selection usable when storage writes are unavailable', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    try {
      engine.selectHero('shadowblade')
      engine.selectRunMode('challenge')
      engine.start()
      engine.goMenu()
      expect(engine.ui).toMatchObject({ heroId: 'shadowblade', choice: 'knight', runMode: 'challenge' })
    } finally { write.mockRestore() }
  })

  it('falls back independently on returning home when a previously stored choice is no longer available', () => {
    engine.selectHero('shadowblade')
    engine.selectRunMode('boss-rush')
    engine.start()
    localStorage.setItem('eclipseSelectedHero', 'removed-hero')
    engine.goMenu()
    expect(engine.ui).toMatchObject({ heroId: 'knight', choice: 'knight', runMode: 'boss-rush' })
    engine.selectHero('ranger')
    engine.start()
    localStorage.setItem('eclipseSelectedRunMode', 'removed-mode')
    engine.goMenu()
    expect(engine.ui).toMatchObject({ heroId: 'ranger', choice: 'ranger', runMode: 'quick' })
    expect(engine.state.runMode).toBe('quick')
  })

  it('revalidates each browser preference when the active account changes without playing a selection cue', () => {
    engine.selectHero('spirit-summoner')
    engine.selectRunMode('relic-hunt')
    audio.cues.length = 0
    const account = engine.cloudWallet!
    expect(account.select('selection-qa-a')).toBe(true)
    expect(engine.ui).toMatchObject({ heroId: 'spirit-summoner', choice: 'wizard', runMode: 'relic-hunt' })
    localStorage.setItem('eclipseSelectedHero', 'removed-hero')
    expect(account.select('selection-qa-b')).toBe(true)
    expect(engine.ui).toMatchObject({ heroId: 'knight', choice: 'knight', runMode: 'relic-hunt' })
    localStorage.setItem('eclipseSelectedHero', 'ranger')
    localStorage.setItem('eclipseSelectedRunMode', 'removed-mode')
    expect(account.select(null)).toBe(true)
    expect(engine.ui).toMatchObject({ heroId: 'ranger', choice: 'ranger', runMode: 'quick' })
    expect(audio.cues).toEqual([])
  })

  it('moves full guest progress into a first-login account and leaves the guest wallet empty', () => {
    const guestKeys = [META_V3_HEAD_KEY, ...Object.values(META_V3_SLOT_KEYS)]
    try {
      const guest = createMetaProgressionStore(localStorage)
      expect(guest.settle({ stats: { id: 'guest-adopt-run', mode: 'quick', hero: 'knight', victory: true, seconds: 180, kills: 100,
        level: 10, damageDealt: 1000, damageTaken: 20, remainingHp: 90, bossDefeated: true, enemies: { slime: 100 }, abilities: ['bolt'] } }).ok).toBe(true)
      const before = guest.get().state!
      expect(before.embers).toBeGreaterThan(0)
      const instance = createEngine({ audio })
      const account = instance.cloudWallet!
      expect(account.adoptable()).toBeNull()
      expect(account.select('adopt-qa-' + Date.now())).toBe(true)
      expect(instance.ui.metaState?.embers).toBe(0)
      expect(account.adoptable()).toBe(before.embers)
      const wallet = { embers: before.embers, revision: 1 }
      expect(account.adopt(wallet)).toBe(true)
      expect(instance.ui.metaState).toEqual({ ...before, cloudWallet: wallet })
      expect(account.adoptable()).toBeNull()
      expect(account.select(null)).toBe(true)
      expect(instance.ui.metaState).toEqual({ ...before, embers: 0 })
    } finally { for (const key of guestKeys) localStorage.removeItem(key) }
  })

  it('rejects specializations whose starting ability is no longer registered', () => {
    localStorage.setItem('eclipseSelectedHero', 'shadowblade')
    localStorage.setItem('eclipseSelectedRunMode', 'standard')
    const limited = createEngine({ audio, contentPacks: [] })
    expect(limited.ui).toMatchObject({ heroId: 'knight', choice: 'knight', runMode: 'standard' })
    limited.selectHero('shadowblade')
    expect(limited.ui.heroId).toBe('knight')
    expect(localStorage.getItem('eclipseSelectedHero')).toBe('shadowblade')
  })

  it('does not restore an older saved choice when the latest write fails', () => {
    engine.selectJob('ranger')
    engine.selectRunMode('standard')
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    try {
      engine.selectHero('crimson-paladin')
      engine.selectRunMode('challenge')
      engine.start()
      engine.goMenu()
      expect(engine.ui).toMatchObject({ heroId: 'crimson-paladin', choice: 'knight', runMode: 'challenge' })
      expect(engine.state.runMode).toBe('challenge')
    } finally { write.mockRestore() }
  })

  it('keeps the displayed and engine mode aligned before starting a run', () => {
    engine.selectRunMode('chaos-arena')
    expect(engine.ui.runMode).toBe('chaos-arena')
    expect(engine.state.runMode).toBe('chaos-arena')
  })

  it('ignores mode changes during combat and rejects invalid mode IDs', () => {
    engine.selectRunMode('constructor' as never)
    expect(engine.ui.runMode).toBe('quick')
    engine.selectRunMode('challenge')
    engine.start()
    engine.selectRunMode('endless')
    expect(engine.ui.runMode).toBe('challenge')
    expect(localStorage.getItem('eclipseSelectedRunMode')).toBe('challenge')
  })
})

describe('engine commands fire the original cues', () => {
  it('select → spotlight choice + dedicated hero-select cue', () => {
    engine.selectJob('ranger')
    expect(engine.ui.choice).toBe('ranger')
    expect(audio.cues).toEqual(['hero-select'])
  })

  it.each(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'] as const)('plays one confirmation for %s, including an explicit reselect', hero => {
    engine.selectHero(hero)
    expect(engine.ui.heroId).toBe(hero)
    expect(audio.cues).toEqual(['hero-select'])
    engine.selectHero(hero)
    expect(audio.cues).toEqual(['hero-select', 'hero-select'])
  })

  it('does not confirm an invalid or in-combat hero selection', () => {
    engine.selectHero('invalid' as never)
    expect(audio.cues).toEqual([])
    engine.start()
    audio.cues.length = 0
    engine.selectHero('ranger')
    expect(audio.cues).toEqual([])
  })

  it('start → play mode, 12 mobs, start cue, hud filled', () => {
    engine.start()
    expect(engine.ui.mode).toBe('play')
    expect(engine.testApi.enemies).toBe(12)
    expect(audio.cues).toContain('start')
    expect(engine.ui.hud.who).toBe('曙鋼騎士 · LV.1')
    expect(engine.ui.toastText).toBe('幽暮之門已開啟')
  })

  it('starts every new specialization at level one without a fabricated initial upgrade queue', () => {
    for (const id of ['shadowblade', 'spirit-summoner', 'crimson-paladin'] as const) {
      engine.selectHero(id)
      engine.start()
      expect(engine.ui.mode, id).toBe('play')
      expect(engine.state.hero?.level, id).toBe(1)
      expect(engine.state.levelQueue, id).toBe(0)
      expect(engine.ui.heroId, id).toBe(id)
      engine.goMenu()
    }
  })

  it('opens settings from gameplay safely and restores play after closing', () => {
    engine.start()
    engine.openSettings()
    expect(engine.ui.settingsOpen).toBe(true)
    expect(engine.ui.mode).toBe('paused')
    const stop = engine.listen(window)
    key('KeyP')
    expect(engine.ui.mode).toBe('paused')
    key('Escape')
    expect(engine.ui.settingsOpen).toBe(false)
    expect(engine.ui.mode).toBe('play')
    stop()
  })

  it('keeps the skill selection state intact when settings are opened during an upgrade', () => {
    engine.start()
    engine.testApi.level()
    const stop = engine.listen(window)
    engine.openSettings()
    key('Digit1')
    expect(engine.ui.mode).toBe('level')
    engine.closeSettings()
    expect(engine.ui.mode).toBe('level')
    stop()
  })

  it('persists still/soft upgrade effects and combat camera motion preferences', () => {
    expect(engine.ui.upgradeEffect).toBe('soft')
    expect(engine.ui.cameraShake).toBe(false)
    engine.setUpgradeEffect('still')
    engine.setCameraShake(false)
    expect(engine.ui.upgradeEffect).toBe('still')
    expect(engine.ui.cameraShake).toBe(false)
    expect(localStorage.getItem('eclipseUpgradeEffect')).toBe('still')
    expect(localStorage.getItem('eclipseCameraShake')).toBe('off')
    const reloaded = createEngine({ audio })
    expect(reloaded.ui.upgradeEffect).toBe('still')
    expect(reloaded.ui.cameraShake).toBe(false)
  })

  it('starts stable for new players and restores explicitly enabled camera shake', () => {
    expect(localStorage.getItem('eclipseCameraShake')).toBeNull()
    expect(engine.ui.cameraShake).toBe(false)
    engine.setCameraShake(true)
    expect(localStorage.getItem('eclipseCameraShake')).toBe('on')
    expect(createEngine({ audio }).ui.cameraShake).toBe(true)
    engine.setCameraShake(false)
    expect(createEngine({ audio }).ui.cameraShake).toBe(false)
  })

  it('defaults both hero foot bars on and persists independent toggles', () => {
    expect([engine.ui.heroHpBar, engine.ui.heroXpBar]).toEqual([true, true])
    engine.setHeroHpBar(false)
    expect(localStorage.getItem('eclipseHeroHpBar')).toBe('off')
    const hpOff = createEngine({ audio })
    expect([hpOff.ui.heroHpBar, hpOff.ui.heroXpBar]).toEqual([false, true])
    engine.setHeroHpBar(true)
    engine.setHeroXpBar(false)
    expect(localStorage.getItem('eclipseHeroXpBar')).toBe('off')
    const xpOff = createEngine({ audio })
    expect([xpOff.ui.heroHpBar, xpOff.ui.heroXpBar]).toEqual([true, false])
  })

  it('freezes upgrade-scene ambient motion only in still mode', () => {
    engine.start()
    engine.testApi.level()
    const before = engine.state.worldClock
    engine.advance(0.2)
    expect(engine.state.worldClock).toBeGreaterThan(before)
    engine.setUpgradeEffect('still')
    const frozen = engine.state.worldClock
    engine.advance(0.2)
    expect(engine.state.worldClock).toBe(frozen)
    expect(engine.ui.mode).toBe('level')
  })

  it('sends slider changes to the audio system and updates the UI', () => {
    engine.setMusicVolume(43)
    engine.setSfxVolume(17)
    expect(engine.ui.musicVolume).toBe(43)
    expect(engine.ui.sfxVolume).toBe(17)
  })

  it('pause/resume cues and mode round-trip', () => {
    engine.start()
    engine.togglePause()
    expect(engine.ui.mode).toBe('paused')
    engine.togglePause()
    expect(engine.ui.mode).toBe('play')
    expect(audio.cues.slice(-2)).toEqual(['pause', 'resume'])
  })

  it('level-up offers 3 upgrades with the level cue; choosing plays upgrade', () => {
    engine.start()
    engine.testApi.level()
    expect(engine.ui.mode).toBe('level')
    expect(engine.ui.upgrades).toHaveLength(3)
    expect(audio.cues).toContain('level')
    engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
    expect(engine.ui.mode).toBe('play')
    expect(audio.cues.at(-1)).toBe('upgrade')
  })

  it('legendary offers replace the level cue with one legendary reveal and claim', () => {
    engine.start()
    let offered = false
    for (let i = 0; i < 60 && !offered; i++) {
      audio.cues = []
      engine.testApi.level()
      const legendary = engine.ui.upgrades.find(up => up.rarity === 'legendary' && !up.isEvolution)
      if (legendary) {
        offered = true
        expect(audio.cues.filter(cue => cue === 'legendaryReveal')).toHaveLength(1)
        expect(audio.cues).not.toContain('level')
        engine.chooseUpgrade(legendary.id)
        expect(audio.cues.at(-1)).toBe('legendaryClaim')
        expect(audio.cues).not.toContain('upgrade')
      } else {
        expect(audio.cues).toContain('level')
        expect(audio.cues).not.toContain('legendaryReveal')
        engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
      }
    }
    expect(offered).toBe(true)
  })

  it('discards camera impact when the level-up picker opens and after choosing a skill', () => {
    engine.start()
    engine.state.cameraKick = 8
    engine.testApi.level()
    expect(engine.ui.mode).toBe('level')
    expect(engine.state.cameraKick).toBe(0)
    engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
    expect(engine.ui.mode).toBe('play')
    expect(engine.state.cameraKick).toBe(0)
  })

  it('handles three queued level-ups, rejects a hidden choice and updates equipped HUD skills', () => {
    engine.start()
    engine.testApi.level()
    engine.testApi.level()
    engine.testApi.level()
    expect(engine.state.levelQueue).toBe(3)
    expect(engine.ui.mode).toBe('level')
    engine.chooseUpgrade('guardian-sanctuary')
    expect(engine.state.levelQueue).toBe(3)
    for (let i = 0; i < 3; i++) {
      const choices = engine.ui.upgrades
      expect(new Set(choices.map(item => item.id)).size).toBe(choices.length)
      engine.chooseUpgrade(choices[0]!.id)
      expect(engine.state.levelQueue).toBe(2 - i)
      expect(engine.ui.mode).toBe(i < 2 ? 'level' : 'play')
    }
    expect(engine.ui.hud.skills.length).toBeGreaterThan(0)
    expect(engine.ui.hud.skills.every(item =>
      item.id in engine.state.hero!.skills || item.id in engine.state.hero!.evolutions ||
      item.id in engine.state.content.levels,
    )).toBe(true)
  })

  it('surviving to DURATION after boss defeat ends in victory', () => {
    engine.start()
    engine.state.mobs = []
    engine.state.time = DURATION - 0.01
    engine.state.bossSpawned = true
    engine.state.bossDefeated = true
    engine.advance(0.033)
    expect(engine.ui.mode).toBe('result')
    expect(audio.cues).toContain('victory')
    expect(audio.resultThemes).toContain('victory')
    expect(engine.ui.ending).toBe('🏆 遠征勝利！')
  })

  it('projects real combat streaks into the HUD and run results, with gameplay-clock expiry', () => {
    engine.selectHero('knight')
    engine.selectRunMode('quick')
    engine.start()
    const s = engine.state
    s.spawnT = 999
    s.hero!.need = 99999
    s.mobs = [50, 60].map(x => ({ x, y: 0, type: 'slime' as const, hp: 1, max: 1, r: 18, speed: 0, dmg: 0, phase: 0, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0 }))
    engine.advance(0.13)
    expect(engine.ui.hud).toMatchObject({ kill: 2, combo: { count: 2 } })
    engine.togglePause()
    const pausedAt = s.time
    engine.advance(4)
    expect(s.time).toBe(pausedAt)
    expect(s.killStreak.current).toBe(2)
    engine.togglePause()
    // Isolate the expiry window from the four faction actors spawned by start().
    s.hero!.attack = 100
    for (let i = 0; i < 35; i++) engine.advance(0.1)
    expect(engine.ui.hud).toMatchObject({ kill: 2 })
    expect(engine.ui.hud).not.toMatchObject({ combo: { count: 2 } })
    s.mobs = []
    s.time = DURATION - 0.01
    s.bossSpawned = true
    s.bossDefeated = true
    engine.advance(0.033)
    expect(engine.ui.runResult).toMatchObject({ bestKillStreak: 2, bestMultiKill: 2 })
  })

  it('dying ends in defeat', () => {
    engine.start()
    stageLethalPounce(engine.state)
    engine.advance(0.016)
    expect(engine.ui.mode).toBe('result')
    expect(audio.cues).toContain('hurt')
    expect(audio.cues).toContain('defeat')
    expect(engine.ui.ending).toBe('💀 冒險結束')
  })

  it('toggles reflect the audio system', () => {
    engine.toggleMusic()
    engine.toggleSfx()
    expect(engine.ui.musicOn).toBe(false)
    expect(engine.ui.sfxOn).toBe(false)
  })

  it('goMenu returns to the menu', () => {
    engine.start()
    engine.goMenu()
    expect(engine.ui.mode).toBe('menu')
  })
})

describe('ES2 live treasure selection', () => {
  it('turns a real chest pickup into exactly one selectable relic without losing original XP behavior', () => {
    engine.start()
    const s = engine.state
    const hero = s.hero!
    s.mobs = []
    s.spawnT = 100
    s.nextEventAt = Infinity
    s.events = [{ id: 1, kind: 'chest', x: hero.x, y: hero.y, expiresAt: s.time + 30 }]
    engine.advance(0.016)
    expect(engine.ui.mode).toBe('level')
    expect(engine.ui.specialChoice?.kind).toBe('treasure')
    expect(engine.ui.specialChoice?.items).toHaveLength(3)
    expect(hero.xp).toBe(0)
    const id = engine.ui.specialChoice!.items[0]!.id
    engine.chooseTreasure(id)
    expect(engine.ui.specialChoice).toBeNull()
    expect(engine.ui.mode).toBe('play')
    expect(inventorySnapshot(s).items).toHaveLength(1)
    engine.chooseTreasure(id)
    expect(inventorySnapshot(s).items).toHaveLength(1)
  })
})

describe('keyboard and focus', () => {
  let stop: () => void
  beforeEach(() => { stop = engine.listen(window) })
  afterEach(() => stop())

  it('shows the menu music activation as pending until a user gesture unlocks audio', () => {
    expect(engine.ui.audioUnlocked).toBe(false)
    expect(engine.ui.musicOn).toBe(true)
    key('KeyA')
    expect(engine.ui.audioUnlocked).toBe(true)
    expect(engine.ui.musicOn).toBe(true)
  })

  it("explicit menu music activation never toggles the user\'s music preference", () => {
    expect(engine.ui.audioUnlocked).toBe(false)
    engine.enableMenuAudio()
    expect(engine.ui.audioUnlocked).toBe(true)
    expect(engine.ui.musicOn).toBe(true)
  })

  it('menu keydown unlocks audio when either music or SFX is enabled', () => {
    engine.toggleMusic()
    engine.toggleSfx()
    key('KeyA')
    expect(audio.unlocked).toBe(false)
    engine.toggleSfx()
    key('KeyA')
    expect(audio.unlocked).toBe(true)
  })

  it('P pauses and resumes; digit 1 picks the first upgrade', () => {
    engine.start()
    key('KeyP')
    expect(engine.ui.mode).toBe('paused')
    key('Escape')
    expect(engine.ui.mode).toBe('play')
    engine.testApi.level()
    const first = engine.ui.upgrades[0]!.id
    key('Digit1')
    expect(engine.ui.mode).toBe('play')
    expect(engine.state.hero!.skills[first as UpgradeId]).toBe(1)
  })

  it('selects upgrades using numpad positions even with a non-English IME', () => {
    engine.start()
    engine.testApi.level()
    expect(engine.ui.upgrades).toHaveLength(3)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Numpad2', key: 'Process', isComposing: true }))
    expect(engine.ui.mode).toBe('play')
    expect(audio.cues.at(-1)).toBe('upgrade')
  })

  it('window blur does not pause a run or leave movement stuck', () => {
    engine.start()
    key('KeyD')
    engine.advance(0.05)
    const movingSpeed = engine.state.hero!.vx
    expect(movingSpeed).toBeGreaterThan(0)
    window.dispatchEvent(new Event('blur'))
    expect(engine.ui.mode).toBe('play')
    expect(audio.interruptions).toBe(0)
    engine.advance(0.05)
    expect(engine.state.hero!.vx).toBeLessThan(movingSpeed)
  })

  it('wakes on pointerdown but plays a single generic cue on completed click', () => {
    const b = document.createElement('button')
    document.body.append(b)
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(audio.unlocked).toBe(true)
    expect(audio.cues).not.toContain('ui')
    b.click()
    expect(audio.cues).toEqual(['ui'])
    b.remove()
  })

  it.each(['touch', 'pen'])('wakes on completed %s activation rather than pointerdown, with a single click cue', pointerType => {
    const button = document.createElement('button')
    button.dataset.uiSfx = 'select'
    document.body.append(button)
    const initial = audio.wakeCalls
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType }))
    expect(audio.wakeCalls).toBe(initial)
    button.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType }))
    expect(audio.wakeCalls).toBe(initial + 1)
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    expect(audio.cues).toEqual(['select'])
    button.remove()
  })

  it.each([
    ['mouse', new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' })],
    ['touch', new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' })],
    ['pen', new PointerEvent('pointerup', { bubbles: true, pointerType: 'pen' })],
    ['Space', new KeyboardEvent('keydown', { bubbles: true, code: 'Space' })],
    ['Enter', new KeyboardEvent('keydown', { bubbles: true, code: 'Enter' })],
  ])('keeps the explicit audio control in place until the %s click completes', (_, event) => {
    const button = document.createElement('button')
    button.dataset.es2AudioUnlock = ''
    document.body.append(button)
    try {
      button.dispatchEvent(event)
      expect(engine.ui.audioUnlocked).toBe(false)
      expect(engine.ui.settingsOpen).toBe(false)
      button.click()
      expect(engine.ui.audioUnlocked).toBe(true)
      expect(audio.cues).toEqual(['ui'])
    } finally {
      button.remove()
    }
  })

  it.each([
    ['mouse', new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' })],
    ['touch', new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' })],
    ['pen', new PointerEvent('pointerup', { bubbles: true, pointerType: 'pen' })],
    ['Space', new KeyboardEvent('keydown', { bubbles: true, code: 'Space' })],
    ['Enter', new KeyboardEvent('keydown', { bubbles: true, code: 'Enter' })],
  ])('keeps lobby settings in place until the %s click completes', (_, event) => {
    const header = document.createElement('div')
    header.className = 'es2-top-actions'
    const settings = document.createElement('button')
    settings.dataset.es2Settings = ''
    const unlock = document.createElement('button')
    unlock.dataset.es2AudioUnlock = ''
    header.append(settings, unlock)
    document.body.append(header)
    settings.addEventListener('click', engine.openSettings)
    try {
      settings.dispatchEvent(event)
      expect(engine.ui.audioUnlocked).toBe(false)
      settings.click()
      expect(engine.ui.audioUnlocked).toBe(true)
      expect(engine.ui.settingsOpen).toBe(true)
      expect(audio.cues).toEqual(['ui'])
    } finally { header.remove() }
  })

  it('recovers from completed tab clicks even when a context already exists', () => {
    const button = document.createElement('button')
    button.dataset.uiSfx = 'select'
    document.body.append(button)
    audio.unlocked = true
    const initial = audio.wakeCalls
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    expect(audio.wakeCalls).toBe(initial + 1)
    expect(audio.cues).toEqual(['select'])
    button.remove()
  })

  it('shares select feedback across mouse, keyboard activation and listbox options', () => {
    const b = document.createElement('button')
    b.dataset.uiSfx = 'select'
    document.body.append(b)
    audio.unlocked = false
    b.click() // Keyboard activation dispatches click without an earlier pointerdown.
    expect(audio.unlocked).toBe(true)
    expect(audio.cues).toEqual(['select'])
    const li = document.createElement('li')
    li.setAttribute('role', 'option')
    li.dataset.uiSfx = 'select'
    document.body.append(li)
    li.click()
    expect(audio.cues).toEqual(['select', 'select'])
    b.remove()
    li.remove()
  })

  it('skips disabled or handled clicks and never doubles an engine-owned action', () => {
    const b = document.createElement('button')
    document.body.append(b)
    b.disabled = true
    b.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(audio.cues).toEqual([])
    b.disabled = false
    b.dataset.uiSfx = 'managed'
    b.addEventListener('click', () => engine.selectJob('ranger'))
    b.click()
    expect(audio.cues).toEqual(['hero-select'])
    b.remove()
  })

  it('only sounds an actual mode change and gives accepted/denied purchase feedback', () => {
    engine.selectRunMode('challenge')
    expect(audio.cues).toEqual(['select'])
    engine.selectRunMode('challenge')
    expect(audio.cues).toEqual(['select'])
    engine.buyPermanentUpgrade('power')
    expect(audio.cues.at(-1)).toBe('upgrade')
    // Permanent research has a bounded rank; further transactions must be denied.
    for (let attempt = 0; attempt < 100; attempt++) engine.buyPermanentUpgrade('power')
    expect(audio.cues.at(-1)).toBe('deny')
  })
})

describe('ES3 live combat soundtrack pressure', () => {
  it('counts living legacy and faction enemies together without counting defeated mobs', () => {
    const intensity = vi.spyOn(audio, 'setCombatIntensity')
    engine.selectJob('knight')
    engine.selectRunMode('quick')
    engine.start()
    const s = engine.state
    s.hero!.attack = 999
    s.hero!.inv = 999
    s.spawnT = 999
    s.nextEventAt = Infinity
    const mob = s.mobs[0]!
    // The live opening faction wave is already present. Fifteen legacy actors
    // alone would remain below the combat music threshold.
    s.mobs = Array.from({ length: 15 }, (_, i) => ({ ...mob, x: 300 + i * 30, y: 100, hp: 100, max: 100 }))
    engine.advance(.26)
    expect(intensity).toHaveBeenLastCalledWith('combat')
    // Only the few faction actors remain alive; corpses cannot sustain combat intensity.
    s.mobs.forEach(m => { m.hp = 0 })
    engine.advance(.26)
    expect(intensity).toHaveBeenLastCalledWith('calm')
  })
})

describe('isolated Tier I hero trial entry and settlement', () => {
  it('uses the selected hero and real quick encounter, settles zero rewards, retries and restores the ordinary mode', () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    try {
      const trial = createEngine({ audio })
      trial.state.W = 1280; trial.state.H = 720
      trial.selectHero('ranger')
      trial.selectRunMode('standard')
      const before = structuredClone(trial.ui.metaState)!
      expect(trial.startHeroTrial?.()).toBe(true)
      expect(trial.state.runMode).toBe('quick')
      expect(trial.ui.heroTrialProgress).toMatchObject({ trialId: 'hero-trial:ranger:1', roleEvents: 0, roleAchieved: false, remainingSeconds: 180, timeAvailable: true })
      expect(trial.startHeroTrial?.()).toBe(false)
      trial.togglePause()
      trial.advance(1)
      expect(trial.state.time).toBe(0)
      expect(trial.ui.heroTrialProgress?.remainingSeconds).toBe(180)
      trial.togglePause()
      trial.state.time = 181
      trial.state.bossSpawned = true
      trial.state.bossDefeated = true
      trial.state.mobs = []
      trial.advance(.016)
      expect(trial.ui.mode).toBe('play') // A generic flag is insufficient.
      trial.state.bossSpawned = false; trial.state.bossDefeated = false
      trial.state.spawnT = 100
      trial.advance(.016)
      const target = trial.state.mobs.find(m => m.bossArtId === 'frost-sovereign')!
      expect(target).toBeDefined()
      hit(trial.state, target, 1e9, { sfx: vi.fn(), message: vi.fn(), offerUpgrades: vi.fn(), end: vi.fn() })
      trial.advance(.016)
      expect(trial.ui.mode).toBe('result')
      expect(trial.ui.heroTrialResult).toMatchObject({ saved: true, evaluation: { clear: true, time: false } })
      expect(trial.ui.heroTrialProgress).toMatchObject({ remainingSeconds: 0, timeAvailable: false, roleEvents: 1, roleAchieved: false })
      expect(trial.ui.rewards?.embers).toBe(0)
      expect(trial.ui.metaState?.embers).toBe(before.embers)
      expect(trial.ui.metaState?.runs).toBe(before.runs)
      expect(trial.ui.metaState?.mastery).toEqual(before.mastery)
      expect(trial.ui.metaState?.heroTrialRecords?.['hero-trial:ranger:1']?.clear).toBe(true)
      trial.start()
      expect(trial.ui.heroTrialResult).toBeNull()
      expect(trial.ui.heroTrialProgress).toMatchObject({ trialId: 'hero-trial:ranger:1', remainingSeconds: 180, roleEvents: 0, timeAvailable: true })
      trial.goMenu()
      expect(trial.ui.runMode).toBe('standard')
      expect(trial.ui.heroTrialProgress).toBeNull()
      trial.start()
      expect(trial.state.runMode).toBe('standard')
      expect(trial.ui.heroTrialProgress).toBeNull()
    } finally { vi.unstubAllEnvs() }
  })
  it.each(Object.entries(FIRST_HERO_TRIALS))('uses the same authored boss for warning, actual spawn and retry: %s', (id, hero) => {
    vi.stubEnv('DEV', true); vi.stubEnv('VITE_ES4_HALL', '1'); vi.stubEnv('VITE_ES2_UNLOCKED', '1'); vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    try {
      const trial = createEngine({ audio })
      trial.state.W = 1280; trial.state.H = 720
      trial.selectHero(hero)
      expect(trial.startHeroTrial?.()).toBe(true)
      const encounter = getHeroTrialEncounter(id as HeroTrialId)!
      expect(trial.state.heroTrialEncounter).toEqual(encounter)
      trial.state.time = MODES.quick.bossAt - 5
      expect(trial.bossArrivalWarning?.bossId).toBe(encounter.boss)
      trial.state.time = MODES.quick.bossAt + .1
      trial.state.mobs = []
      trial.state.spawnT = 100
      trial.advance(.016)
      expect(trial.state.mobs.filter(m => m.type === 'boss').map(m => m.bossArtId)).toEqual([encounter.boss])
      trial.goMenu()
      expect(trial.state.heroTrialEncounter).toBeUndefined()
      expect(trial.startHeroTrial?.()).toBe(true)
      trial.state.time = MODES.quick.bossAt - 5
      expect(trial.bossArrivalWarning?.bossId).toBe(encounter.boss)
      trial.goMenu(); trial.start()
      expect(trial.state.heroTrialEncounter).toBeUndefined()
      trial.state.time = MODES.quick.bossAt - 5
      expect(trial.bossArrivalWarning?.bossId).toBe('abyss-monarch')
    } finally { vi.unstubAllEnvs() }
  })
  it.each([2,3] as const)('starts actual candidate tier %s and returns to the selected ordinary mode', tier => {
    vi.stubEnv('DEV', true); vi.stubEnv('VITE_ES4_HALL', '1'); vi.stubEnv('VITE_ES2_UNLOCKED', '1'); vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    try {
      const trial = createEngine({ audio })
      trial.state.W = 1280; trial.state.H = 720
      trial.selectHero('knight'); trial.selectRunMode('endless')
      expect(trial.startHeroTrial?.(4 as never)).toBe(false)
      expect(trial.startHeroTrial?.(tier)).toBe(true)
      const id = `hero-trial:knight:${tier}` as const
      const definition = getHeroTrialDefinition(id)!
      expect(trial.ui.heroTrialProgress?.trialId).toBe(id)
      expect(trial.state.runMode).toBe(definition.mode)
      expect(trial.state.heroTrialEncounter?.boss).toBe(definition.boss)
      trial.state.time = MODES[definition.mode].bossAt - 5
      expect(trial.bossArrivalWarning?.bossId).toBe(definition.boss)
      trial.state.time = MODES[definition.mode].bossAt + .1
      trial.state.mobs = []; trial.state.spawnT = 100
      trial.advance(.016)
      const boss = trial.state.mobs.find(m => m.bossArtId === definition.boss)!
      expect(boss).toBeDefined()
      hit(trial.state, boss, 1e9, { sfx: vi.fn(), message: vi.fn(), offerUpgrades: vi.fn(), end: vi.fn() })
      trial.state.time = MODES[definition.mode].duration!
      trial.advance(.016)
      expect(trial.ui.mode).toBe('result')
      expect(trial.ui.heroTrialResult).toMatchObject({ saved: true, evaluation: { trialId: id, clear: true, time: true } })
      expect(trial.ui.metaState?.heroTrialRecords?.[id]?.clear).toBe(true)
      expect(trial.ui.metaState?.heroTrialRecords?.['hero-trial:knight:1']).toBeUndefined()
      trial.start()
      expect(trial.state.runMode).toBe(definition.mode)
      expect(trial.ui.heroTrialProgress?.trialId).toBe(id)
      trial.goMenu()
      expect(trial.ui.runMode).toBe('endless')
      expect(trial.state.heroTrialEncounter).toBeUndefined()
    } finally { vi.unstubAllEnvs() }
  })
  it('does not expose trial entry in production or manual training', () => {
    vi.stubEnv('DEV', true); vi.stubEnv('VITE_ES4_HALL', '1'); vi.stubEnv('VITE_ES2_UNLOCKED', '1'); vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    try {
      expect(createEngine({ audio, buildLab: true }).startHeroTrial).toBeUndefined()
      vi.stubEnv('DEV', false)
      expect(createEngine({ audio }).startHeroTrial).toBeUndefined()
    } finally { vi.unstubAllEnvs() }
  })
})

describe('engine victory integration', () => {
  it('keeps playing beyond the deadline until the required boss has been killed', () => {
    engine.start()
    engine.state.time = DURATION - 0.01
    engine.state.bossSpawned = true
    engine.state.mobs = [{ x: 500, y: 0, type: 'boss', hp: 1, max: 1, r: 48, speed: 0, dmg: 32, phase: 0, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0 }]
    engine.advance(0.033)
    expect(engine.ui.mode).toBe('play')
    engine.state.mobs[0]!.hp = 0
    // A corpse removed externally is not proof that the boss was defeated by the player.
    engine.advance(0.033)
    expect(engine.ui.mode).toBe('play')
  })
})

describe('interruption and input lifecycle', () => {
  it('clears held movement when leaving a run and starting again', () => {
    const stop = engine.listen(window)
    engine.start()
    key('KeyD')
    engine.advance(0.05)
    expect(engine.state.hero!.x).toBeGreaterThan(0)
    engine.goMenu()
    engine.start()
    engine.advance(0.05)
    expect(engine.state.hero!.x).toBe(0)
    stop()
  })

  it('keeps gameplay running when hidden or pagehide, while interrupting background audio', () => {
    const stop = engine.listen(window)
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    engine.start()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(engine.ui.mode).toBe('play')
    expect(audio.interruptions).toBe(1)
    const elapsed = engine.state.time
    engine.advance(0.016)
    expect(engine.state.time).toBeGreaterThan(elapsed)
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(engine.ui.mode).toBe('play')
    key('KeyA')
    window.dispatchEvent(new Event('pagehide'))
    expect(engine.ui.mode).toBe('play')
    expect(audio.interruptions).toBe(2)
    hidden.mockRestore()
    stop()
  })

  it('wakes audio from gameplay keyboard input, and pause clears held keys', () => {
    const stop = engine.listen(window)
    engine.start()
    key('KeyD')
    engine.togglePause()
    engine.togglePause()
    engine.advance(0.05)
    expect(engine.state.hero!.x).toBe(0)
    expect(audio.wakeCalls).toBeGreaterThan(1)
    stop()
  })
})

describe('hero art capture East encounter', () => {
  it('cannot alter a normal game without the explicit dev QA flag', () => {
    engine.selectHero('shadowblade')
    engine.start()
    const mobs = [...engine.state.mobs]
    const aim = engine.state.hero!.aimAngle
    expect(engine.testApi.prepareHeroArtEastAttack()).toBe(false)
    expect(engine.state.mobs).toEqual(mobs)
    expect(engine.state.hero!.aimAngle).toBe(aim)
  })

  it('uses real attack against an East target only in explicit dev QA', () => {
    const old = window.location.href
    try {
      window.history.replaceState(null, '', '?es2HeroArtQA=1')
      for (const id of ['shadowblade', 'spirit-summoner', 'crimson-paladin'] as const) {
        engine.selectHero(id)
        engine.start()
        expect(engine.testApi.prepareHeroArtEastAttack(), id).toBe(true)
        const hero = engine.state.hero!
        expect(hero.strike, id).toBeGreaterThan(0)
        expect(Math.abs(hero.aimAngle), id).toBeLessThan(Math.PI / 8)
        expect(hero.face, id).toBe(1)
        expect(engine.activateHeroSpecial(), id).toBe(true)
        engine.goMenu()
      }
    } finally {
      window.history.replaceState(null, '', old)
    }
  })
})

describe('guarded hero rig action QA', () => {
  const flags = '?es4HeroRigQa=1&es4HeroRigActionQa=1'

  function qaUrl(url: string, run: () => void): void {
    const old = window.location.href
    try {
      window.history.replaceState(null, '', url)
      run()
    } finally { window.history.replaceState(null, '', old) }
  }

  it('does not expose a staged action without both DEV flags or for invalid input', () => {
    engine.selectHero('knight')
    engine.start()
    const targets = engine.state.mobs.slice()
    qaUrl('?es4HeroRigQa=1', () => expect(engine.testApi.prepareHeroRigAction(4, 'basic')).toBe(false))
    qaUrl(flags, () => {
      expect(engine.testApi.prepareHeroRigAction(8, 'basic')).toBe(false)
      vi.stubEnv('DEV', false)
      try { expect(engine.testApi.prepareHeroRigAction(4, 'basic')).toBe(false) }
      finally { vi.unstubAllEnvs() }
    })
    expect(engine.testApi.heroRigAction).toBeNull()
    expect(engine.state.mobs).toEqual(targets)
  })

  it.each([
    ['knight', 'swipes', 'attack'],
    ['ranger', 'shots', 'attack'],
    ['wizard', 'shots', 'cast'],
  ] as const)('stages actual %s attacks in all eight octants', (hero, evidence, pose) => {
    qaUrl(flags, () => {
      engine.selectHero(hero)
      engine.start()
      for (let direction = 0; direction < 8; direction++) {
        expect(engine.testApi.prepareHeroRigAction(direction, 'basic')).toBe(true)
        const before = engine.state.damageDealt
        const snapshot = engine.testApi.heroRigAction!
        expect(snapshot).toMatchObject({ pose, direction, phase: 0, actionStage: 'release' })
        expect(snapshot[evidence][0]?.direction).toBe(direction)
        expect(engine.testApi.heroRigAction).toEqual(snapshot)
        expect(engine.state.damageDealt).toBe(before)
        if (evidence === 'swipes') expect(snapshot.damageDelta).toBeGreaterThan(0)
      }
      if (evidence === 'shots') {
        for (let i = 0; i < 12; i++) engine.advance(1 / 60)
        for (let i = 0; i < 24 && engine.testApi.heroRigAction!.damageDelta <= 0; i++) engine.advance(1 / 60)
        expect(engine.testApi.heroRigAction!.damageDelta).toBeGreaterThan(0)
      }
    })
  })

  it('rejects natural-cycle QA without both DEV flags or with invalid gameplay input', () => {
    engine.selectHero('knight')
    engine.selectRunMode('standard')
    engine.start()
    const hero = engine.state.hero!
    const enemies = engine.state.mobs.slice()
    const attack = hero.attack
    expect(engine.testApi.prepareHeroRigAttackCycle(0)).toBe(false)
    qaUrl('?es4HeroRigActionQa=1', () => expect(engine.testApi.prepareHeroRigAttackCycle(4)).toBe(false))
    qaUrl(flags, () => {
      expect(engine.testApi.prepareHeroRigAttackCycle(8)).toBe(false)
      vi.stubEnv('DEV', false)
      try { expect(engine.testApi.prepareHeroRigAttackCycle(4)).toBe(false) }
      finally { vi.unstubAllEnvs() }
      hero.inv = 0.8
      expect(engine.testApi.prepareHeroRigAttackCycle(4)).toBe(false)
      expect(hero.inv).toBe(0.8)
      hero.inv = 0
      engine.togglePause()
      expect(engine.testApi.prepareHeroRigAttackCycle(4)).toBe(false)
      engine.togglePause()
    })
    expect(hero.attack).toBe(attack)
    expect(engine.state.mobs).toEqual(enemies)
    expect(engine.testApi.heroRigAction).toBeNull()
  })

  it.each([
    ['knight', 0, 'swipes', 'attack'],
    ['ranger', 5, 'shots', 'attack'],
    ['wizard', 1, 'shots', 'cast'],
    ['shadowblade', 6, 'swipes', 'attack'],
    ['spirit-summoner', 3, 'shots', 'cast'],
    ['crimson-paladin', 7, 'swipes', 'attack'],
  ] as const)('observes clean windup/hold and a natural %s release', (heroId, direction, evidence, releasePose) => {
    qaUrl(flags, () => {
      engine.selectHero(heroId)
      engine.selectRunMode('standard')
      engine.start()
      const hero = engine.state.hero!
      const transientSizes = () => [engine.state.fx.length, engine.state.impactWaves.length,
        engine.state.numberFx.length, engine.state.lightningFx.length, engine.state.content.effects.length]
      const initial = transientSizes()
      audio.cues.length = 0
      expect(engine.testApi.prepareHeroRigAttackCycle(direction)).toBe(true)
      const primed = engine.testApi.heroRigAction!
      const cooldown = hero.attack
      const baselineHp = primed.targetHp
      const start = engine.state.worldClock
      expect(cooldown).toBeCloseTo(hero.delay)
      expect(primed).toMatchObject({ pose: releasePose, direction, shots: [], swipes: [], damageDelta: 0 })
      expect(transientSizes()).toEqual(initial)
      expect(engine.state.mobs[0]!.hit).toBe(0)
      expect(audio.cues).toEqual([])
      expect(primed.actionPhase).toBeUndefined()
      if (heroId === 'spirit-summoner') expect(primed.companions).toContain('wisp')
      sampleHeroAnimation(engine.state, hero)
      const prep = new Map<string, number[]>()
      let released: typeof primed | undefined
      const tick = 1 / 120
      for (let i = 0; i < 100; i++) {
        engine.advance(tick)
        const frame = engine.testApi.heroRigAction!
        const rendered = sampleHeroAnimation(engine.state, hero)
        if (frame.actionStage === 'windup' || frame.actionStage === 'hold') {
          expect(frame).toMatchObject({ pose: 'idle', direction, shots: [], swipes: [], targetHp: baselineHp, damageDelta: 0 })
          expect(rendered).toMatchObject({ pose: 'idle', direction, actionStage: frame.actionStage, actionPhase: frame.actionPhase })
          const box = prep.get(frame.actionStage) ?? []
          expect(frame.actionPhase).toBeDefined()
          box.push(frame.actionPhase!)
          prep.set(frame.actionStage, box)
        }
        if (frame[evidence].length) { released = frame; break }
      }

      expect([...prep.keys()]).toEqual(['windup', 'hold'])
      for (const values of prep.values()) {
        expect(values.length).toBeGreaterThanOrEqual(2)
        expect(values.every((value, i) => value >= 0 && value <= 1 && (i === 0 || value > values[i - 1]!))).toBe(true)
      }
      expect(released).toMatchObject({ pose: releasePose, direction, actionStage: 'release' })
      expect(released?.actionPhase).toBeUndefined()
      expect(released?.[evidence][0]?.direction).toBe(direction)
      expect(audio.cues).toContain(engine.state.choice)
      const elapsed = engine.state.worldClock - start
      expect(elapsed).toBeGreaterThanOrEqual(cooldown - 1e-9)
      expect(elapsed).toBeLessThanOrEqual(cooldown + tick + 1e-9)
      for (let i = 0; i < 160 && engine.testApi.heroRigAction!.damageDelta <= 0; i++) engine.advance(tick)
      expect(engine.testApi.heroRigAction!.damageDelta).toBeGreaterThan(0)
      expect(engine.testApi.heroRigAction!.targetHp).toBeLessThan(baselineHp)
    })
  })

  it('keeps Summoner QA targets outside real wisp range in all eight octants', () => {
    qaUrl(flags, () => {
      engine.selectHero('spirit-summoner')
      engine.selectRunMode('standard')
      for (let direction = 0; direction < 8; direction++) {
        engine.start()
        expect(engine.testApi.prepareHeroRigAttackCycle(direction)).toBe(true)
        const hero = engine.state.hero!
        const target = engine.state.mobs[0]!
        const distance = Math.hypot(target.x - hero.x, target.y - hero.y)
        expect(distance).toBeGreaterThan(330)
        expect(distance).toBeLessThan(hero.range + target.r)
        expect(engine.testApi.heroRigAction).toMatchObject({ direction, companions: ['wisp'], shots: [], damageDelta: 0 })
      }
    })
  })

  it('tracks the real first long-range QA projectile across the next preparation', () => {
    qaUrl(flags, () => {
      engine.selectHero('spirit-summoner')
      engine.selectRunMode('standard')
      engine.start()
      expect(engine.testApi.prepareHeroRigAttackCycle(1)).toBe(true)
      const read = () => engine.testApi.heroRigAction!
      const baselineHp = read().targetHp
      const next = () => engine.advance(1 / 120)
      for (let i = 0; i < 160 && !read().shots.length; i++) next()
      const first = read().shots[0]!
      expect(first).toMatchObject({ direction: 1, kind: 'magic', traceId: 1 })
      let laterPrepWhileInFlight = false
      for (let i = 0; i < 160 && read().shots.some(shot => shot.traceId === first.traceId); i++) {
        const frame = read()
        if (frame.actionStage === 'windup') laterPrepWhileInFlight = true
        expect(frame.targetHp).toBe(baselineHp)
        expect(frame.damageDelta).toBe(0)
        next()
      }
      const resolved = read()
      expect(laterPrepWhileInFlight).toBe(true)
      expect(resolved.shots.some(shot => shot.traceId === first.traceId)).toBe(false)
      expect(resolved.shots[0]?.traceId).toBeGreaterThan(first.traceId!)
      expect(resolved.targetHp).toBeLessThan(baselineHp)
      expect(resolved.damageDelta).toBeGreaterThan(0)
    })
  })

  it('keeps a natural-cycle QA run disposable after restaging its observation', () => {
    qaUrl(flags, () => {
      engine.selectHero('knight')
      engine.selectRunMode('standard')
      engine.start()
      expect(engine.testApi.prepareHeroRigAttackCycle(4)).toBe(true)
      expect(engine.testApi.prepareHeroRigAction(4, 'special')).toBe(true)
      for (let i = 0; i < 25; i++) engine.advance(1 / 60)
      const writes = vi.spyOn(Storage.prototype, 'setItem')
      try {
        expect(engine.testApi.prepareHeroRigImpact(4, 'death')).toBe(true)
        expect(engine.ui.runResult?.victory).toBe(false)
        expect(engine.ui.rewards).toBeNull()
        expect(writes).not.toHaveBeenCalled()
      } finally { writes.mockRestore() }
    })
  })

  it('guards impact QA and never bypasses live strike, mode or invulnerability', () => {
    engine.selectHero('knight')
    engine.selectRunMode('standard')
    engine.start()
    const hero = engine.state.hero!
    const hp = hero.hp
    expect(engine.testApi.prepareHeroRigImpact(4, 'hurt')).toBe(false)
    qaUrl(flags, () => {
      expect(engine.testApi.prepareHeroRigImpact(4, 'hurt')).toBe(false)
      expect(engine.testApi.prepareHeroRigAction(4, 'special')).toBe(true)
      expect(engine.testApi.prepareHeroRigImpact(4, 'hurt')).toBe(false)
      for (let i = 0; i < 25; i++) engine.advance(1 / 60)
      expect(engine.testApi.prepareHeroRigImpact(8, 'hurt')).toBe(false)
      expect(engine.testApi.prepareHeroRigImpact(0, 'hurt')).toBe(false)
      hero.inv = 0.2
      expect(engine.testApi.prepareHeroRigImpact(4, 'death')).toBe(false)
      expect(hero.inv).toBe(0.2)
      hero.inv = 0
      engine.togglePause()
      expect(engine.testApi.prepareHeroRigImpact(4, 'hurt')).toBe(false)
      engine.togglePause()
      vi.stubEnv('DEV', false)
      try {
        expect(engine.testApi.prepareHeroRigImpact(4, 'hurt')).toBe(false)
        expect(engine.testApi.heroRigAction).toBeNull()
      } finally { vi.unstubAllEnvs() }
    })
    qaUrl('?es4HeroRigQa=1', () => expect(engine.testApi.prepareHeroRigImpact(4, 'hurt')).toBe(false))
    expect(hero.hp).toBe(hp)
    expect(engine.state.damageTaken).toBe(0)
  })

  it.each([0, 1, 2, 3, 4, 5, 6, 7])('lands canonical hurt and restores idle in octant %i', direction => {
    qaUrl(flags, () => {
      engine.selectHero('ranger')
      engine.selectRunMode('standard')
      engine.start()
      expect(engine.testApi.prepareHeroRigAction(direction, 'special')).toBe(true)
      for (let i = 0; i < 25; i++) engine.advance(1 / 60)
      const hero = engine.state.hero!
      const hp = hero.hp
      const taken = engine.state.damageTaken
      expect(engine.testApi.heroRigAction?.pose).toBe('idle')
      expect(engine.testApi.prepareHeroRigImpact(direction, 'hurt')).toBe(true)
      const snapshot = engine.testApi.heroRigAction!
      expect(snapshot).toMatchObject({ pose: 'hurt', direction, impactDirection: (direction + 4) % 8,
        impactActive: true, outcome: null, phase: 0 })
      expect(hp - hero.hp).toBeCloseTo(snapshot.damageTakenDelta)
      expect(engine.state.damageTaken - taken).toBeCloseTo(snapshot.damageTakenDelta)
      expect(snapshot.damageTakenDelta).toBeGreaterThan(0)
      expect(engine.state.mode).toBe('play')
      expect(engine.testApi.heroRigAction).toEqual(snapshot)
      for (let i = 0; i < 20; i++) engine.advance(1 / 60)
      expect(engine.testApi.heroRigAction!.phase).toBeGreaterThan(0)
      for (let i = 0; i < 43; i++) engine.advance(1 / 60)
      expect(engine.testApi.heroRigAction).toMatchObject({ pose: 'idle', direction, impactActive: false,
        impactDirection: (direction + 4) % 8, damageTakenDelta: snapshot.damageTakenDelta })
    })
  })

  it('retains actual lethal impact and defeat evidence over the real result transition', () => {
    qaUrl(flags, () => {
      engine.selectHero('wizard')
      engine.selectRunMode('standard')
      engine.start()
      expect(engine.testApi.prepareHeroRigAction(5, 'special')).toBe(true)
      for (let i = 0; i < 25; i++) engine.advance(1 / 60)
      const hp = engine.state.hero!.hp
      expect(engine.testApi.prepareHeroRigImpact(5, 'death')).toBe(true)
      expect(engine.state.hero!.hp).toBe(0)
      expect(engine.state.mode).toBe('result')
      expect(engine.ui.runResult).toMatchObject({ victory: false, remainingHp: 0, damageTaken: Math.round(hp) })
      expect(audio.resultThemes.at(-1)).toBe('defeat')
      const snapshot = engine.testApi.heroRigAction!
      expect(snapshot).toMatchObject({ pose: 'death', direction: 5, phase: 0, damageTakenDelta: hp,
        impactDirection: 1, impactActive: false, outcome: 'defeat' })
      for (let i = 0; i < 12; i++) engine.advance(1 / 60)
      expect(engine.testApi.heroRigAction!.phase).toBeGreaterThan(snapshot.phase)
      expect(engine.testApi.prepareHeroRigImpact(5, 'death')).toBe(false)
      engine.start()
      expect(engine.testApi.heroRigAction).toBeNull()
    })
  })

  it('guards victory QA outside a correctly staged Quick DEV run', () => {
    engine.selectHero('knight')
    engine.selectRunMode('standard')
    engine.start()
    qaUrl(flags, () => {
      expect(engine.testApi.prepareHeroRigAction(4, 'special')).toBe(true)
      for (let i = 0; i < 25; i++) engine.advance(1 / 60)
      const time = engine.state.time
      expect(engine.testApi.prepareHeroRigVictory(4)).toBe(false)
      expect(engine.state.time).toBe(time)
      expect(engine.state.bossSpawned).toBe(false)
    })
    expect(engine.testApi.prepareHeroRigVictory(4)).toBe(false)
  })

  it.each([
    ['knight', 0], ['ranger', 5], ['wizard', 1],
    ['shadowblade', 6], ['spirit-summoner', 3], ['crimson-paladin', 7],
  ] as const)('stages %s in octant %i, then uses the real final-boss Quick win without settlement', (hero, direction) => {
    qaUrl(flags, () => {
      engine.selectHero(hero)
      engine.selectRunMode('quick')
      engine.start()
      expect(engine.testApi.prepareHeroRigVictory(direction)).toBe(false)
      expect(engine.testApi.prepareHeroRigAction(direction, 'special')).toBe(true)
      expect(engine.testApi.prepareHeroRigVictory(direction)).toBe(false)
      for (let i = 0; i < 25; i++) engine.advance(1 / 60)
      expect(engine.testApi.prepareHeroRigVictory((direction + 1) % 8)).toBe(false)
      vi.stubEnv('DEV', false)
      try { expect(engine.testApi.prepareHeroRigVictory(direction)).toBe(false) }
      finally { vi.unstubAllEnvs() }

      const writes = vi.spyOn(Storage.prototype, 'setItem')
      try {
        expect(engine.testApi.prepareHeroRigVictory(direction)).toBe(true)
        expect(engine.state.mode).toBe('play')
        expect(engine.ui.runResult).toBeNull()
        const boss = engine.state.mobs.find(mob => mob.type === 'boss')
        expect(boss).toBeDefined()
        expect(engine.state.bossSpawned).toBe(true)
        expect(engine.state.time).toBeGreaterThanOrEqual(DURATION)
        const projectile = engine.testApi.heroRigAction!.shots[0]
        if (engine.state.choice !== 'knight') {
          expect(boss!.hp).toBe(1)
          expect(projectile?.direction).toBe(direction)
        }
        for (let i = 0; i < 60 && engine.state.mode === 'play'; i++) engine.advance(1 / 60)
        expect(engine.state.mode).toBe('result')
        expect(boss!.hp).toBe(0)
        expect(engine.state.bossDefeated).toBe(true)
        expect(engine.ui.runResult).toMatchObject({ victory: true, mode: 'quick', bossDefeated: true, kills: 1 })
        expect(engine.ui.rewards).toBeNull()
        expect(writes).not.toHaveBeenCalled()
        expect(audio.resultThemes.at(-1)).toBe('victory')
        const result = engine.testApi.heroRigAction!
        expect(result).toMatchObject({ pose: 'victory', outcome: 'victory', direction, targetHp: 0,
          bossDefeated: true, resultKills: 1, victoryEffectActive: true })
        expect(result.damageDelta).toBeGreaterThan(0)
        for (let i = 0; i < 12; i++) engine.advance(1 / 60)
        expect(engine.testApi.heroRigAction!.phase).toBeGreaterThan(result.phase)
        expect(engine.testApi.prepareHeroRigVictory(direction)).toBe(false)
      } finally { writes.mockRestore() }
    })
  })

  it.each(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'] as const)(
    'does not cast the %s special until the usual ability command', hero => {
      qaUrl(flags, () => {
        engine.selectHero(hero)
        engine.start()
        expect(engine.testApi.prepareHeroRigAction(6, 'special')).toBe(true)
        const staged = engine.testApi.heroRigAction!
        expect(staged).toMatchObject({ direction: 6, shots: [], swipes: [], specialEffects: [], specialCooldown: 0, damageDelta: 0 })
        expect(engine.activateHeroSpecial()).toBe(true)
        const cast = engine.testApi.heroRigAction!
        expect(cast).toMatchObject({ pose: 'special', direction: 6, phase: 0, actionStage: 'release',
          specialEffects: [`combat-vfx:hero-${hero}`] })
        expect(cast.specialCooldown).toBeGreaterThan(0)
        if (hero === 'crimson-paladin') expect(cast.barrier).toBeGreaterThan(0)
        else expect(cast.damageDelta).toBeGreaterThan(0)
      })
    },
  )
})

describe('hero active skill audio', () => {
  it.each([
    ['shadowblade', 'shadowblade-special'],
    ['spirit-summoner', 'spirit-summoner-special'],
    ['crimson-paladin', 'crimson-paladin-special'],
  ] as const)('plays only the dedicated cast cue for %s on success', (hero, cue) => {
    engine.selectHero(hero)
    engine.selectRunMode('standard')
    engine.start()
    engine.state.mobs = []
    engine.togglePause()
    audio.cues.length = 0
    expect(engine.activateHeroSpecial()).toBe(false)
    expect(audio.cues).toEqual([])
    engine.togglePause()
    audio.cues.length = 0
    expect(engine.activateHeroSpecial()).toBe(true)
    expect(engine.activateHeroSpecial()).toBe(false)
    expect(audio.cues).toEqual([cue])
  })
})

describe('ES3 early upgrade pacing', () => {
  it.each([['quick', 12], ['standard', 14], ['challenge', 15], ['endless', 13]] as const)('sets a mode-specific initial XP threshold in a real run (%s)', (mode, need) => {
    engine.selectRunMode(mode)
    engine.start()
    expect(engine.state.hero!.need).toBe(need)
    expect(engine.state.hero!.level).toBe(1)
    expect(engine.state.levelQueue).toBe(0)
  })
})

it.each(['common', 'rare', 'epic', 'legendary', 'cursed'] as const)('plays the actual claimed relic rarity accent from a %s chest only once', tier => {
  engine.start()
  const s = engine.state, hero = s.hero!
  s.mobs = []; s.spawnT = 100; s.nextEventAt = Infinity
  s.events = [{ id: 1, kind: 'chest', tier, x: hero.x, y: hero.y, expiresAt: s.time + 30 }]
  const play = vi.spyOn(audio, 'playSfx')
  engine.advance(.016)
  expect(engine.ui.specialChoice?.tier).toBe(tier)
  const item = engine.ui.specialChoice!.items[0]!
  const expected = ['common','rare','epic','legendary','cursed'].indexOf(item.cursed ? 'cursed' : item.rarity ?? 'common')
  engine.chooseTreasure(item.id)
  engine.chooseTreasure(item.id)
  expect(play.mock.calls.filter(([cue]) => cue === 'treasureClaim')).toEqual([['treasureClaim', expected]])
  expect(inventorySnapshot(s).items).toHaveLength(1)
})

describe('ES4 Hall build-time isolation', () => {
  it('keeps the old V3 catalog and prevents talent commands when disabled', () => {
    vi.stubEnv('VITE_ES4_HALL','0')
    vi.stubEnv('VITE_ES2_UNLOCKED','1')
    try {
      const instance=createEngine({audio:new SpyAudio()})
      const before=instance.ui.metaState?.embers
      expect(instance.ui.metaState?.version).toBe(3)
      instance.purchaseTalent('offense-edge',0)
      expect(instance.ui.metaState?.embers).toBe(before)
      expect(instance.ui.metaState?.hall).toBeUndefined()
      instance.start()
      expect(instance.state.hall).toBeUndefined()
    } finally { vi.unstubAllEnvs() }
  })
  it('enables purchase and an immutable run snapshot in an isolated unlocked DEV build', () => {
    vi.stubEnv('VITE_ES4_HALL','1')
    vi.stubEnv('VITE_ES2_UNLOCKED','1')
    try {
      const instance=createEngine({audio:new SpyAudio()})
      instance.selectHero('knight')
      expect(instance.ui.metaState?.version).toBe(4)
      expect(instance.cloudWallet).toBeUndefined()
      const before=instance.ui.metaState!.embers
      instance.purchaseTalent('offense-edge',0)
      expect(instance.ui.metaState?.hall?.ownership['offense-edge']).toBe(1)
      expect(instance.ui.metaState?.embers).toBe(before-40)
      instance.start()
      expect(instance.state.hall?.snapshot.ranks['offense-edge']).toBe(1)
      expect(Object.isFrozen(instance.state.hall?.snapshot.ranks)).toBe(true)
    } finally { vi.unstubAllEnvs() }
  })
})

describe('real hero active video scenario', () => {
  it('keeps a real Knight cast in live combat after defeating the staged crowd', () => {
    const old = window.location.href
    try {
      window.history.replaceState(null, '', '?heroActiveVideoQa=1')
      engine.selectHero('knight')
      engine.selectRunMode('standard')
      engine.start()
      expect(engine.testApi.prepareHeroActiveVideo()).toBe(true)
      const hero = engine.state.hero!
      // A short evidence recording must not be interrupted by a level-up dialog.
      expect(hero.need).toBeGreaterThan(1000)
      expect(engine.state.mobs).toHaveLength(8)
      expect(engine.activateHeroSpecial()).toBe(true)
      expect(audio.cues).toContain('knight-special')
      for (let i = 0; i < 90; i++) engine.advance(.033)
      expect(engine.state.mode).toBe('play')
      expect(engine.state.time).toBeGreaterThan(2)
    } finally {
      window.history.replaceState(null, '', old)
    }
  })
  it('isolates stride capture from auto-aim without changing the normal battle fixture', () => {
    const old = window.location.href
    try {
      window.history.replaceState(null, '', '?heroActiveVideoQa=1')
      engine.selectHero('shadowblade')
      engine.start()
      expect(engine.testApi.prepareHeroActiveVideo()).toBe(true)
      expect(engine.state.mobs).toHaveLength(8)
      expect(engine.testApi.prepareHeroActiveVideo('movement')).toBe(false)
      expect(engine.state.mobs).toHaveLength(8)

      window.history.replaceState(null, '', '?heroActiveVideoQa=1&es4HeroRigQa=1&es4HeroRigActionQa=1')
      const at = { x: engine.state.hero!.x, y: engine.state.hero!.y }
      expect(engine.testApi.prepareHeroActiveVideo('movement')).toBe(true)
      expect(engine.state.mobs).toHaveLength(0)
      expect(engine.state.hero).toMatchObject(at)
      expect(engine.state.spawnT).toBe(10)
    } finally {
      window.history.replaceState(null, '', old)
    }
  })
  it('never changes an ordinary game without the explicit dev flag', () => {
    engine.selectHero('knight')
    engine.start()
    const need = engine.state.hero!.need
    const mobs = [...engine.state.mobs]
    expect(engine.testApi.prepareHeroActiveVideo()).toBe(false)
    expect(engine.state.hero!.need).toBe(need)
    expect(engine.state.mobs).toEqual(mobs)
  })
})

it('keeps the dedicated Shadowblade Q cue while damaging an explicit nearby target', () => {
  engine.selectHero('shadowblade')
  engine.start()
  const hero=engine.state.hero!
  engine.state.mobs=[{x:hero.x+24,y:hero.y,r:14,hp:10000,max:10000,type:'slime',speed:0,dmg:1,phase:0,hit:0,slow:0,stagger:0,kx:0,ky:0}]
  audio.cues.length=0
  expect(engine.activateHeroSpecial()).toBe(true)
  expect(engine.state.mobs[0]!.hp).toBeLessThan(10000)
  expect(audio.cues).toEqual(['shadowblade-special'])
})

describe('objective gameplay clock integration', () => {
  it('counts the frame that opens a level choice, then freezes until actual gameplay resumes', () => {
    engine.selectRunMode('boss-rush')
    engine.start()
    const s = engine.state, hero = s.hero!
    hero.xp = hero.need - 1
    s.stars.push({ x: hero.x, y: hero.y, value: 2, t: 0 })
    engine.advance(.125)
    expect(s.mode).toBe('level')
    expect(engine.ui.objectiveProgress?.seconds).toBeCloseTo(s.time)
    const paused = s.time
    engine.advance(.125)
    expect(s.time).toBe(paused)
    expect(engine.ui.objectiveProgress?.seconds).toBeCloseTo(paused)
    engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
    engine.advance(.125)
    expect(s.time).toBeCloseTo(.25)
    expect(engine.ui.objectiveProgress?.seconds).toBeCloseTo(s.time)
  })
})

it('Chaos Arena materializes only one actual required cohort at its first gate', () => {
  engine.selectRunMode('chaos-arena')
  engine.start()
  const s = engine.state
  s.time = 15
  engine.advance(.016)
  const first = s.mobs.filter(m => m.objectiveWave)
  expect(first.length).toBeGreaterThan(0)
  expect(first.every(m => m.hp > 0 && m.ai?.state === 'recover')).toBe(true)
  expect(engine.ui.objectiveProgress?.waves).toBe(0)
  engine.advance(.016)
  expect(s.mobs.filter(m => m.objectiveWave)).toEqual(first)
  expect(s.mobs.some(m => m.type === 'boss')).toBe(false)
})

it('Relic Hunt registers an actual collectible only after its readiness gate and credits collision once', () => {
  engine.selectRunMode('relic-hunt')
  engine.start()
  const s = engine.state
  s.time = 25
  engine.advance(.016)
  const pickup = s.events.find(e => e.objectiveRelic === 1)
  expect(pickup).toBeDefined()
  expect(engine.ui.objectiveProgress?.relics).toBe(0)
  s.hero!.x = pickup!.x; s.hero!.y = pickup!.y
  engine.advance(.016)
  expect(engine.ui.objectiveProgress?.relics).toBe(1)
  expect(s.events).not.toContain(pickup)
  engine.advance(.016)
  expect(engine.ui.objectiveProgress?.relics).toBe(1)
  expect(s.mobs.some(m => m.type === 'boss')).toBe(false)
})

describe('isolated Stage 06 Build Lab', () => {
  afterEach(() => vi.unstubAllEnvs())
  it('keeps audio volume changes in memory instead of the ordinary saved settings', () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    localStorage.setItem('eclipseMusicVolume', '37')
    localStorage.setItem('eclipseSfxVolume', '42')
    try {
      const lab = createEngine({ buildLab: true })
      lab.setMusicVolume(65)
      lab.setSfxVolume(75)
      expect(lab.ui.musicVolume).toBe(65)
      expect(lab.ui.sfxVolume).toBe(75)
      expect(localStorage.getItem('eclipseMusicVolume')).toBe('37')
      expect(localStorage.getItem('eclipseSfxVolume')).toBe('42')
      const ordinary = createEngine()
      expect(ordinary.ui.musicVolume).toBe(37)
      expect(ordinary.ui.sfxVolume).toBe(42)
      ordinary.setSfxVolume(55)
      expect(localStorage.getItem('eclipseSfxVolume')).toBe('55')
    } finally {
      localStorage.removeItem('eclipseMusicVolume')
      localStorage.removeItem('eclipseSfxVolume')
    }
  })
  it('rejects production and ordinary engine does not expose training commands', () => {
    expect(engine.buildLab).toBeUndefined()
    vi.stubEnv('DEV', false)
    expect(() => createEngine({ audio, buildLab: true })).toThrow('isolated DEV Hall storage')
  })
  it('does not install the random world-event director in Build Lab but preserves ordinary runs', () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    const create = vi.spyOn(worldEventRuntime, 'createLiveWorldEvents')
    try {
      const lab = createEngine({ audio, buildLab: true })
      expect(create).not.toHaveBeenCalled()
      lab.state.W = 1280; lab.state.H = 720
      lab.start()
      lab.advance(.016)
      expect(lab.ui.worldEventMarkers).toEqual([])
      expect(lab.ui.worldEventChoice).toBeNull()
      expect(lab.openWorldEvent('1:1')).toBe(false)
      lab.goMenu()
      lab.start()
      expect(create).not.toHaveBeenCalled()
      createEngine({ audio })
      expect(create).toHaveBeenCalledTimes(1)
    } finally {
      create.mockRestore()
    }
  })
  it('validates an independent Hall build before play and applies an immutable snapshot on start/reset', () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    const lab = createEngine({ audio, buildLab: true })
    lab.state.W = 1280; lab.state.H = 720
    const original = structuredClone(lab.ui.metaState)
    const empty = { ownership: {}, attunement: { universal: [], hero: {}, resonance: null } }
    const build = { ...empty, ownership: { 'offense-edge': 2 } }
    expect(lab.buildLab!.configureHall({ ...empty, ownership: { 'offense-edge': 6 } })).toBe(false)
    expect(lab.buildLab!.configureHall({ ...empty, ownership: { 'offense-precision': 1 } })).toBe(false)
    expect(lab.buildLab!.configureHall(build)).toBe(true)
    build.ownership['offense-edge'] = 5
    lab.start()
    expect(lab.state.hall?.snapshot.ranks['offense-edge']).toBe(2)
    expect(lab.buildLab!.configureHall(empty)).toBe(false)
    expect(lab.buildLab!.reset()).toBe(true)
    expect(lab.state.hall?.snapshot.ranks['offense-edge']).toBe(2)
    lab.goMenu()
    expect(lab.buildLab!.configureHall(empty)).toBe(true)
    lab.start()
    expect(lab.state.hall).toBeUndefined()
    expect(lab.ui.metaState).toEqual(original)
  })
  it('resets a training run through the real start path without settlement or saved progression', () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    const lab = createEngine({ audio, buildLab: true })
    lab.state.W = 1280; lab.state.H = 720
    const before = structuredClone(lab.ui.metaState)
    expect(lab.buildLab!.reset()).toBe(false)
    lab.selectHero('ranger')
    lab.start()
    const baseDamage = lab.state.hero!.damage
    expect(lab.buildLab!.upgrade('damage')).toBe(true)
    expect(lab.buildLab!.spawnTarget('slime')).toBe(true)
    lab.advance(.016)
    lab.togglePause()
    expect(lab.buildLab!.reset()).toBe(false)
    lab.togglePause()
    expect(lab.buildLab!.reset()).toBe(true)
    expect(lab.state.buildLab).toBe(true)
    expect(lab.state.heroId).toBe('ranger')
    expect(lab.state.hero!.damage).toBe(baseDamage)
    expect(lab.state.mobs).toHaveLength(0)
    expect(lab.state.time).toBe(0)
    expect(lab.ui.runResult).toBeNull()
    expect(lab.ui.rewards).toBeNull()
    expect(lab.ui.metaState).toEqual(before)
  })
  it('spawns real faction and named boss targets, rejects overlapping boss encounters and resets', () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    const lab = createEngine({ audio, buildLab: true })
    lab.state.W = 1280; lab.state.H = 720
    expect(lab.buildLab!.spawnTarget('shadow-assassin')).toBe(false)
    lab.start()
    const before = structuredClone(lab.ui.metaState)
    expect(lab.buildLab!.spawnTarget('shadow-assassin')).toBe(true)
    expect(lab.buildLab!.spawnTarget('shield-guardian')).toBe(true)
    expect(lab.buildLab!.spawnTarget('abyss-monarch')).toBe(true)
    expect(lab.state.mobs.filter(mob => mob.type === 'boss')).toHaveLength(1)
    expect(lab.state.mobs.find(mob => mob.type === 'boss')?.bossArtId).toBe('abyss-monarch')
    expect(lab.buildLab!.spawnTarget('frost-sovereign')).toBe(false)
    expect(lab.buildLab!.spawnTarget('constructor' as never)).toBe(false)
    expect(lab.buildLab!.reset()).toBe(true)
    expect(lab.state.mobs).toHaveLength(0)
    expect(lab.buildLab!.spawnTarget('frost-sovereign')).toBe(true)
    expect(lab.state.mobs.find(mob => mob.type === 'boss')?.bossArtId).toBe('frost-sovereign')
    expect(lab.ui.metaState).toEqual(before)
  })
  it('spawns every selectable catalog target through the actual training command', () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    const lab = createEngine({ audio, buildLab: true })
    lab.state.W = 1280; lab.state.H = 720
    const before = structuredClone(lab.ui.metaState)
    const targets = MONSTER_IDS.filter(id => id !== 'boss')
    expect(targets).toHaveLength(19)
    lab.start()
    for (const id of targets) {
      expect(lab.buildLab!.spawnTarget(id), id).toBe(true)
      if (isNamedBoss(id)) expect(lab.state.mobs.some(mob => mob.bossArtId === id), id).toBe(true)
      expect(lab.buildLab!.reset(), id).toBe(true)
    }
    lab.state.time = 175
    expect(lab.bossArrivalWarning).toBeNull()
    lab.advance(.016)
    expect(lab.state.mobs).toHaveLength(0)
    expect(lab.ui.metaState).toEqual(before)
  })
  it('uses actual upgrade and spawn owners without changing persistent progression', () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    const lab = createEngine({ audio, buildLab: true })
    lab.state.W = 1280; lab.state.H = 720
    const before = structuredClone(lab.ui.metaState)
    const selection = localStorage.getItem('eclipseSelectedHero')
    lab.selectHero('ranger')
    lab.resetProgress()
    lab.buyPermanentUpgrade('power')
    expect(lab.cloudWallet).toBeUndefined()
    expect(lab.ui.metaState).toEqual(before)
    expect(localStorage.getItem('eclipseSelectedHero')).toBe(selection)
    lab.start()
    expect(lab.state.mobs).toHaveLength(0)
    const hero = lab.state.hero!
    const damage = hero.damage
    expect(lab.buildLab!.upgrade('damage')).toBe(true)
    expect(hero.damage).toBeGreaterThan(damage)
    expect(lab.buildLab!.upgrade('unknown' as UpgradeId)).toBe(false)
    expect(lab.buildLab!.spawnTarget('slime')).toBe(true)
    expect(lab.state.mobs).toHaveLength(1)
    lab.testApi.level()
    expect(hero.level).toBe(1)
    expect(hero.xp).toBe(0)
    lab.advance(.016)
    expect(lab.state.mobs).toHaveLength(1)
    lab.buildLab!.finish()
    expect(lab.ui.rewards?.embers).toBe(0)
    expect(lab.ui.metaState).toEqual(before)
    expect(lab.buildLab!.upgrade('damage')).toBe(false)
  })
})


describe('active cast defers upgrade choices', () => {
  it.each(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'] as const)('finishes %s cast before showing accumulated XP choices', id => {
    engine.selectHero(id)
    engine.selectRunMode('standard')
    engine.start()
    const s = engine.state, hero = s.hero!
    s.mobs = []; s.events = []; s.spawnT = 100; s.nextEventAt = Infinity
    const duration = COMBAT_FX_BY_KIND.get(`hero-${id}`)!.duration
    expect(engine.activateHeroSpecial()).toBe(true)
    s.stars = [{ x: hero.x, y: hero.y, value: hero.need / (s.xpGainMultiplier * s.pickupGainMultiplier) + .01, t: 0 }]
    engine.advance(.016)
    expect(hero.level).toBe(2)
    expect(s.levelQueue).toBe(1)
    expect(engine.ui.mode).toBe('play')
    engine.testApi.level()
    expect(s.levelQueue).toBe(2)
    expect(engine.ui.mode).toBe('play')
    engine.togglePause()
    const pausedAt = s.time
    engine.advance(duration + 1)
    expect(s.time).toBe(pausedAt)
    engine.togglePause()
    // The Aegis may shatter early; the actual visual tail, not its maximum
    // authored duration, determines when the picker can open.
    const effectId = 'combat-vfx:hero-' + id
    for (let i = 0; i < Math.ceil((duration + .3) / .033) && engine.ui.mode === 'play'; i++) {
      engine.advance(.033)
      if (s.content.effects.some(effect => effect.id === effectId && effect.life > 0)) expect(engine.ui.mode).toBe('play')
    }
    expect(s.time).toBeGreaterThanOrEqual(.56)
    expect(s.content.effects.some(effect => effect.id === effectId)).toBe(false)
    expect(engine.ui.mode).toBe('level')
    expect(s.content.effects.some(effect => effect.id === 'combat-vfx:hero-' + id)).toBe(false)
    expect(engine.ui.upgrades).toHaveLength(3)
    engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
    expect(s.levelQueue).toBe(1)
    engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
    expect(s.levelQueue).toBe(0)
    expect(engine.ui.mode).toBe('play')
  })

  it('does not retain a deferred upgrade after leaving a cast for Home', () => {
    engine.selectHero('wizard')
    engine.start()
    expect(engine.activateHeroSpecial()).toBe(true)
    engine.testApi.level()
    expect(engine.ui.mode).toBe('play')
    engine.goMenu()
    engine.start()
    engine.testApi.level()
    expect(engine.ui.mode).toBe('level')
  })
})

describe('held movement across combat rewards', () => {
  it.each(['level', 'chest', 'legendary'] as const)('resumes held keyboard direction after %s without another keydown', kind => {
    const stop = engine.listen(window)
    try {
      engine.start()
      const s = engine.state, hero = s.hero!
      s.mobs = []; s.spawnT = 100; s.nextEventAt = Infinity
      key('KeyD')
      if (kind === 'level') engine.testApi.level()
      else {
        s.events = [{ id: 1, kind: 'chest', tier: kind === 'legendary' ? 'legendary' : 'common', x: hero.x, y: hero.y, expiresAt: s.time + 30 }]
        engine.advance(.016)
      }
      expect(engine.ui.mode).toBe('level')
      const x = hero.x
      engine.advance(.05)
      expect(hero.x).toBe(x)
      if (kind === 'level') engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
      else engine.chooseTreasure(engine.ui.specialChoice!.items[0]!.id)
      engine.advance(.05)
      expect(hero.x).toBeGreaterThan(x)
    } finally { stop() }
  })
  it('does not resume a direction released during a reward, but tracks a new direction pressed inside it', () => {
    const stop = engine.listen(window)
    const block = (event: KeyboardEvent) => event.stopImmediatePropagation()
    document.addEventListener('keydown', block)
    try {
      engine.start()
      const s = engine.state, hero = s.hero!
      s.mobs = []; s.spawnT = 100
      key('KeyD')
      engine.testApi.level()
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD' }))
      document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', bubbles: true }))
      engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
      const x = hero.x
      engine.advance(.05)
      expect(hero.x).toBeLessThan(x)
    } finally { document.removeEventListener('keydown', block); stop() }
  })
  it('retains a held stick through queued level choices and respects release during the picker', () => {
    engine.start()
    const s = engine.state, hero = s.hero!
    s.mobs = []; s.spawnT = 100
    engine.setStick({ x: 1, y: 0 })
    engine.testApi.level()
    engine.testApi.level()
    engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
    expect(engine.ui.mode).toBe('level')
    engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
    const x = hero.x
    engine.advance(.05)
    expect(hero.x).toBeGreaterThan(x)
    const speedBeforeRelease = hero.vx
    engine.testApi.level()
    engine.setStick(null)
    engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
    engine.advance(.05)
    expect(hero.vx).toBeLessThan(speedBeforeRelease)
  })
})

it.each(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'] as const)('casts %s active skill while the hero is moving without clearing input', id => {
  engine.selectHero(id)
  engine.start()
  const s = engine.state, hero = s.hero!
  s.mobs = []; s.spawnT = 100; s.nextEventAt = Infinity
  expect(engine.ui.heroId).toBe(id)
  engine.setStick({ x: 1, y: 0 })
  engine.advance(.05)
  expect(hero.vx).toBeGreaterThan(0)
  expect(engine.activateHeroSpecial()).toBe(true)
  const x = hero.x
  engine.advance(.05)
  expect(hero.vx).toBeGreaterThan(0)
  expect(hero.x).toBeGreaterThan(x)
})

describe('settled expedition equipment', () => {
  it('captures the final earned ranks at victory, even before the next HUD refresh, and clears on a new run', () => {
    engine.selectRunMode('quick')
    engine.selectHero('knight')
    engine.start()
    const s = engine.state
    s.mobs = []
    s.hero!.skills.damage = 3
    s.time = DURATION - .01
    s.bossSpawned = true
    s.bossDefeated = true
    engine.advance(.033)
    expect(engine.ui.mode).toBe('result')
    expect(engine.ui.resultSkills).toContainEqual(expect.objectContaining({ id: 'damage', level: 3, description: '所有傷害 +28%' }))
    const snapshot = engine.ui.resultSkills
    s.hero!.skills.damage = 5
    expect(snapshot?.find(skill => skill.id === 'damage')?.level).toBe(3)
    engine.start()
    expect(engine.ui.resultSkills).toEqual([])
  })
})

it.each([true, false])('captures only acquired relics at real settlement (victory=%s) and clears on retry', win => {
  engine.selectRunMode('quick')
  engine.start()
  const s = engine.state
  s.mobs = []; s.spawnT = 100; s.nextEventAt = Infinity
  expect(acquireRelic(s, 'relics:frost-rune')).toBe(true)
  expect(acquireRelic(s, 'relics:frost-rune')).toBe(true)
  expect(acquireRelic(s, 'relics:ashen-heart')).toBe(true)
  if (win) {
    s.time = DURATION - .01; s.bossSpawned = true; s.bossDefeated = true
  } else stageLethalPounce(s)
  engine.advance(.033)
  if (!win) expect(s.damageTaken).toBeGreaterThan(0)
  expect(engine.ui.mode).toBe('result')
  expect(engine.ui.runResult?.victory).toBe(win)
  const snapshot = engine.ui.resultRelics
  expect(snapshot?.map(({ id, stacks }) => ({ id, stacks }))).toEqual([
    { id: 'relics:frost-rune', stacks: 2 }, { id: 'relics:ashen-heart', stacks: 1 },
  ])
  resetRelics(s)
  expect(snapshot?.map(item => item.stacks)).toEqual([2, 1])
  engine.start()
  expect(engine.ui.resultRelics).toEqual([])
})


describe('cast-safe reward and danger audio regression', () => {
  it.each(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'] as const)('reserves a chest during %s Q and presents it before queued levels', id => {
    engine.selectHero(id)
    engine.selectRunMode('standard')
    engine.start()
    const s = engine.state, hero = s.hero!
    s.mobs = []; s.events = []; s.spawnT = 100; s.nextEventAt = Infinity
    const duration = COMBAT_FX_BY_KIND.get(`hero-${id}`)!.duration
    expect(engine.activateHeroSpecial()).toBe(true)
    engine.testApi.level()
    s.events = [{ id: 1, kind: 'chest', x: hero.x, y: hero.y, expiresAt: s.time + 30 }]
    engine.advance(.016)
    expect(engine.ui.mode).toBe('play')
    expect(engine.ui.specialChoice).toBeNull()
    expect(inventorySnapshot(s).pending?.chestId).toBe(1)
    expect(audio.cues).not.toContain('treasureReveal')
    // The Aegis may shatter early; the actual visual tail, not its maximum
    // authored duration, determines when the picker can open.
    const effectId = 'combat-vfx:hero-' + id
    for (let i = 0; i < Math.ceil((duration + .3) / .033) && engine.ui.mode === 'play'; i++) {
      engine.advance(.033)
      if (s.content.effects.some(effect => effect.id === effectId && effect.life > 0)) expect(engine.ui.mode).toBe('play')
    }
    expect(s.time).toBeGreaterThanOrEqual(.56)
    expect(s.content.effects.some(effect => effect.id === effectId)).toBe(false)
    expect(engine.ui.mode).toBe('level')
    expect(engine.ui.specialChoice?.items).toHaveLength(3)
    expect(audio.cues.filter(cue => cue === 'treasureReveal')).toHaveLength(1)
    engine.chooseTreasure(engine.ui.specialChoice!.items[0]!.id)
    expect(engine.ui.mode).toBe('level')
    expect(engine.ui.upgrades).toHaveLength(3)
    engine.chooseUpgrade(engine.ui.upgrades[0]!.id)
    expect(engine.ui.mode).toBe('play')
    expect(s.levelQueue).toBe(0)
  })

  it('plays danger cue only on each actual entry, not on continued low HP or pause', () => {
    engine.start()
    const s = engine.state, hero = s.hero!
    s.mobs = []; s.events = []; s.spawnT = 100; s.nextEventAt = Infinity
    const count = () => audio.cues.filter(cue => cue === 'low-health').length
    hero.hp = hero.max * .1
    engine.advance(.016)
    expect(count()).toBe(1)
    hero.hp = hero.max * .05
    engine.advance(.016)
    engine.togglePause()
    engine.togglePause()
    engine.advance(.016)
    expect(count()).toBe(1)
    hero.hp = hero.max
    engine.advance(.016)
    hero.hp = hero.max * .1
    engine.advance(.016)
    expect(count()).toBe(2)
  })
})
