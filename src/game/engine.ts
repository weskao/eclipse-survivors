import { ENEMY_DEFINITIONS, type FactionKind } from './content/enemies/definitions'
import type { FactionEnemy } from './content/enemies/runtime'
import type { EnemyRigKind, EnemyRigReview } from './render/enemy-skeleton-review'
import { shallowReactive } from 'vue'
import { accountStorage } from '../cloud/account-storage'
import { cloudRuntime } from '../cloud/cloud-runtime'
import type { CloudWallet } from '../cloud/wallet-policy'
import { createProfileStore, type ProfileStore } from '../meta/profile'
import { MODES, isObjectiveModeId } from '../meta/modes'
import type { RunStats, RunModeId, PermanentUpgrade, CosmeticId } from '../meta/types'
import { loadArtwork, BGM_URL, type Artwork } from './art'
import { mergeMonsterKills, runMonsterKills } from './monster-catalog'
import { createAudioSystem } from './audio/engine'
import { BOSS_PHASE_PALETTE } from './audio/boss-phase-sample'
import { createEs2AudioAdapter } from './audio/es2/adapter'
import { trialScoreScene } from './audio/es2/score'
import type { AudioSystem } from './audio/types'
import { attack, damageHero, dash as heroDash, hit } from './combat'
import { clearHeroImpact, healthCriticalVersion, rollIncomingCritical, sampleHeroImpact } from './health-impact'
import { isLowHealthDanger } from './low-health'
import { getFiringOrigin } from './weapon-geometry'
import { BALANCE } from './config'
import { countLivingEnemies, finishBossTiming } from './combat-telemetry'
import { JOB, MAX_BATTLE_FRAME_STEP, SCENE_SECONDS } from './constants'
import { createContentRegistry, type ContentRegistry } from './content/registry'
import { createHeroRosterAdapter, HERO_DEFINITIONS, isSpecializationId, type HeroSpecializationAdapter } from './content/heroes'
import { createClassicHeroActive, type ClassicHeroActive } from './content/heroes/classic-active'
import type { VisualPresentationPolicy } from './content/accessibility/presentation'
import { CONTENT_PACKS } from './content/packs'
import { BOSS_DEFINITIONS, type BossId } from './content/bosses/definitions'
import { getBossArrivalWarning, type BossArrivalWarning } from './bosses/countdown'
import { createBossEncounterController } from './content/bosses/controller'
import { createBossEncounterPack } from './content/packs/bosses'
import { createObjectiveRuntime, type ObjectiveRuntime } from './content/objectives/runtime'
import { evaluateHeroTrial, getHeroTrialCriteria, getHeroTrialDefinition, getHeroTrialEncounter, projectHeroTrialProgress, type HeroTrialId, type HeroTrialTier } from './content/objectives/hero-trials'
import { createLiveWorldEvents, type LiveWorldEvents } from './content/world-events/runtime'
import { createMetaProgressionStore } from './content/meta/store'
import { hallFeature } from './content/meta/hall-feature'
import { hallAttackDelay, hallCritBonus, installHallRun } from './content/meta/hall-runtime'
import { cloneHall, validHall, type HallProgress } from './content/meta/hall-state'
import { HALL_UPGRADE, hallRankVariant } from './audio/hall-upgrade-sample'
import { attunementCelebrationVariant, talentCelebrationVariant, researchCelebrationVariant } from './audio/hall-research-cue'
import { createUnlockedPlaytestMetaStorage, createUnlockedPlaytestProfileStorage } from './content/meta/dev-unlocked'
import type { ContentPack } from './content/contracts'
import { RELIC_BY_ID, summarizeRelicInventory, type RelicId } from './content/relics/catalog'
import { calculateRelicAttack, calculateRelicIncoming, claimTreasure, declineTreasure, inventorySnapshot, openTreasure, rerollTreasure, relicBonuses, tickRelicRecovery } from './content/relics/runtime'
import { trySpawnEvent } from './events'
import { burst, impact } from './fx'
import { emitCombatVfx, followHeroSpecialFx } from './content/packs/combat-vfx'
import { COMBAT_FX_BY_KIND } from './render/es2/combat-vfx'
import type { ContentVisualFx } from './types'
import { EVOLUTIONS } from './evolutions'
import { moveVector, PREVENT_DEFAULT_KEYS, upgradeKeyIndex, type KeyState } from './input'
import { minmax, random } from './math'
import { addXp, applyUpgrade, pickUpgrades } from './progression'
import { createRenderAssets, drawFrame, drawMiniMap, preloadCombatArt, type BossRigQaFrame, type RenderAssets } from './render'
import { createPixiVfxBridge, type PixiVfxBridge, type PixiVfxStats } from './render/pixi-vfx/bridge'
import { bossRigCandidateIdFor, supportsBossP2ArtQa, type BossRigCandidateId } from './render/pixi-vfx/boss-rig'
import { createFactionBridge } from './content/enemies/integration'
import { ENEMY_DEFINITIONS, type FactionKind } from './content/enemies/definitions'
import { loadFactionDeathReviewArt, loadProductionFactionArt } from './render/es2/production-factions'
import { directionalAnimationsEnabled, loadProductionHeroes } from './render/es2/production-heroes'
import { HERO_SPECIAL_ANIMATION_SECONDS, markHeroSpecialAnimation, peekHeroVisualPose, sampleHeroAttackPrep, type HeroAnimation, type HeroPose } from './render/animation'
import { loadWorldRuntimeImages } from './render/es2/production-world'
import { sceneIndexAt, setScene } from './scene'
import { spawnOpeningWave, spawnMob, tickSpawning, clearSpawnPoint } from './spawn'
import { createWaveDirector, type WaveDirector } from './content/director'
import { pointIsClear } from './world'
import { actorPose, createState, currentSceneInfo, resetRun, type Pose } from './state'
import { step } from './step'
import { emptyHud, equippedSkillHud, snapshotResultSkills, type GameCommands, type UiState } from './store'
import { resolveObstacleCollision } from './world'
import type { AbilityId, ContentEvent, ContentId, EvolutionId, GameHooks, GameMode, GameState, Hero, HeroId, JobId, Mob, MoveInput, Point, Shot, UpgradeId, WorldEvent } from './types'

const TREASURE_AUDIO_TIERS = ['common', 'rare', 'epic', 'legendary', 'cursed'] as const

type HeroRigActionMode = 'basic' | 'special'
type HeroRigReviewMode = HeroRigActionMode | 'cycle'
type HeroRigImpactMode = 'hurt' | 'death'
interface HeroRigActionSnapshot {
  readonly pose: HeroPose | 'special'
  readonly direction: number
  readonly phase: number
  readonly actionStage: HeroAnimation['actionStage']
  /** Present only during real windup or hold of a staged natural attack cycle. */
  readonly actionPhase?: number
  readonly shots: ReadonlyArray<Point & { kind: Shot['kind']; direction: number; traceId?: number }>
  readonly swipes: ReadonlyArray<{ direction: number }>
  readonly specialEffects: readonly string[]
  readonly enemies: number
  readonly damageDealt: number
  readonly damageDelta: number
  readonly damageTakenDelta: number
  /** Screen-space recoil octant, opposite the staged contact source. */
  readonly impactDirection: number | null
  readonly impactActive: boolean
  readonly outcome: 'victory' | 'defeat' | null
  readonly bossDefeated: boolean
  readonly resultKills: number | null
  readonly victoryEffectActive: boolean
  readonly targetHp: number
  readonly specialCooldown: number
  readonly barrier: number
  readonly stealth: number
  readonly companions: readonly string[]
}

function heroRigActionQaEnabled(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  return params.get('es4HeroRigQa') === '1' && params.get('es4HeroRigActionQa') === '1'
}

function bossRigQaEnabled(): boolean {
  return import.meta.env.DEV && typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('es4HeroRigQa') === '1'
}

function automaticBattleRigsQa(): boolean {
  return bossRigQaEnabled() && new URLSearchParams(window.location.search).get('es4BossRigManualQa') !== '1'
}

function bossRigDeathQaEnabled(): boolean {
  return bossRigQaEnabled() && new URLSearchParams(window.location.search).get('es4BossDeathQa') === '1'
}

function bossP2ArtQaEnabled(): boolean {
  return bossRigQaEnabled() && new URLSearchParams(window.location.search).get('es4BossP2ArtQa') === '1'
}

function bossRigHurtQaEnabled(): boolean {
  return bossRigQaEnabled() && new URLSearchParams(window.location.search).get('es4BossHurtQa') === '1'
}

const actionOctant = (angle: number): number => (Math.round(angle / (Math.PI / 4)) + 8) % 8
const actionClamp = (value: number): number => Math.max(0, Math.min(1, value))

/** Debug/automation API kept name-for-name from the original (`scripts/export-brand-assets.py` uses it). */
export interface TestApi {
  readonly mode: GameMode
  readonly enemies: number
  readonly audio: boolean
  readonly music: boolean
  readonly time: number
  level(): void
  /** Stage an evolution for browser capture without changing normal play. */
  prepareEvolution(id: EvolutionId): void
  readonly hp: number | undefined
  /** Vite DEV + explicit showcase flags only; capture true Canvas/HUD states without cheats in production. */
  previewLowHealth(percent: number): void
  readonly active: boolean
  readonly sceneArtLoaded: boolean
  readonly animated: boolean
  readonly position: Point | null
  readonly velocity: Point | null
  readonly pose: Pose
  readonly heroVisualPose?: HeroPose
  readonly attackAnimation: boolean
  readonly vfxCount: number
  readonly pixiVfx?: PixiVfxStats
  readonly frames: number
  readonly scene: string
  /** Live encounter identity and phase for browser QA; not a player setting. */
  readonly bossPreview: { id: BossId | null; phase: 1 | 2 | 3 | null }
  /** DEV opt-in only: stage the actual encounter without replacing the canonical art. */
  stageBossRigQa(id: BossId, phase: 1 | 2 | 3): boolean
  /** DEV opt-in only: request a pinned, unapproved candidate for this staged encounter. */
  stageBossRigCandidateQa(id: BossId, phase: 1 | 2 | 3): boolean
  /** DEV only: fixed wide inspection framing. It never resets a fight. */
  readonly bossRigWideQa: boolean
  readonly bossRigAutoQa: boolean
  stageBattleRigCoverageQa(only?: EnemyRigKind): boolean
  /** DEV coverage fixture only: use normal damage and defeat on one staged enemy. */
  captureEnemyRigDeathQa(kind: EnemyRigKind): boolean
  /** DEV coverage fixture only: real nonlethal damage and read-only reaction state. */
  captureEnemyRigHitQa(kind: EnemyRigKind): { before: number; after: number } | null
  enemyRigHitStateQa(kind: EnemyRigKind): { hp: number; reaction: number; x: number; y: number } | null
  readonly battleRigQa: { readonly hero: boolean; readonly enemies: Readonly<Partial<Record<EnemyRigKind, number>>> } | null
  setBossRigWideQa(wide: boolean): boolean
  /** One ordinary nonlethal combat hit, only in a staged DEV encounter. */
  captureBossRigHurtQa(id: BossId, phase: 1 | 2 | 3): { before: number; after: number; poiseBreak: boolean } | null
  captureBossRigDeathQa(id: BossId, phase: 1 | 2 | 3): boolean
  readonly bossRigDeathQa: { id: BossId; phase: 1 | 2 | 3; defeated: boolean; visualActive: boolean;
    telegraphs: number; projectiles: number; progress: number } | null
  /** DEV opt-in only: receipt from the current frame's actual body paint. */
  readonly bossRigQa: (BossRigQaFrame & { readonly frame: number }) | null
  /** Dev capture reads which real boss attack is currently telegraphing. */
  readonly bossAttackPreview: { id: string | null; activeImpacts: number }
  forceAttack(): void
  /** DEV art capture only: stage a real East target and invoke normal combat. */
  prepareHeroArtEastAttack(): boolean
  /** DEV-only capture setup, uses genuine spawned enemies and ordinary Q input. */
  prepareHeroActiveVideo(scene?: 'combat' | 'movement'): boolean
  /** DEV review only: aim an ordinary strike, or arrange a target for normal Q/HUD input. */
  prepareHeroRigAction(direction: number, mode: HeroRigActionMode): boolean
  /** DEV review only: prime aim, then let the normal cooldown and attack run. */
  prepareHeroRigAttackCycle(direction: number): boolean
  /** DEV review only: deliver real hostile damage after the staged exact-facing strike recovers. */
  prepareHeroRigImpact(direction: number, mode: HeroRigImpactMode): boolean
  /** DEV review only: stage Quick's real timed boss and start its finishing strike. */
  prepareHeroRigVictory(direction: number): boolean
  /** Read-only, live combat facts for the staged review scenario. */
  readonly heroRigAction: HeroRigActionSnapshot | null
  /** Browser-capture scenario, isolated from normal play. */
  showcaseBoss(phase?: 1 | 2 | 3): void
  /** DEV capture only: trigger the real HP-based phase change on the same living boss. */
  captureBossPhase(phase: 2 | 3): boolean
  /** Capture-only biome preview; requires ?showcase=1. */
  previewBiome(index: number): void
}

declare global {
  interface Window { __test?: TestApi }
}

export interface Engine extends GameCommands {
  /** Explicit isolated DEV training commands; never present in production. */
  readonly startHeroTrial?: (tier?: HeroTrialTier) => boolean
  readonly buildLab?: { configureHall(progress: HallProgress): boolean; upgrade(id: AbilityId): boolean; spawnTarget(type: Exclude<import('./types').MobType, 'boss'> | FactionKind | BossId): boolean; reset(): boolean; finish(): void }
  readonly cloudWallet?: {
    select(uid: string | null): boolean
    apply(wallet: CloudWallet, expectedBalance: number, preserveBalance: boolean): boolean
    /** Guest balance a never-written selected account may adopt on first login, else null. */
    adoptable(): number | null
    /** Moves the guest snapshot into the selected account, then empties the guest wallet. */
    adopt(wallet: CloudWallet): boolean
  }
  readonly contentRegistry: ContentRegistry
  setVisualPresentationPolicy(policy: VisualPresentationPolicy): void
  /** Only active in development with ?content-showcase=1. */
  showcaseGrant(id: ContentId): boolean
  showcaseEmit(event: ContentEvent): void
  readonly ui: UiState
  readonly state: GameState
  readonly bossArrivalWarning: BossArrivalWarning | null
  readonly testApi: TestApi
  /** Original `update()` tail run by `frame()`: clock, step, toast, 8 Hz hud. */
  advance(dt: number): void
  /** Keyboard / focus / global pointer listeners. Returns a cleanup. */
  listen(win?: Window): () => void
  /** Canvas, resize, rAF loop, listeners and `window.__test`. Returns a cleanup. */
  mount(canvas: HTMLCanvasElement, minimap: HTMLCanvasElement | null): () => void
}

function createBgm(source: string): HTMLAudioElement {
  const bgm = new Audio(source)
  bgm.loop = true
  bgm.preload = 'auto'
  bgm.volume = 0.38
  return bgm
}

const pad2 = (n: number): string => String(n).padStart(2, '0')

export function createEngine(opts: { audio?: AudioSystem; profileStore?: ProfileStore; contentPacks?: readonly ContentPack[]; buildLab?: true } = {}): Engine {
  const s = createState()
  const requestedPacks = opts.contentPacks ?? CONTENT_PACKS
  const relicsEnabled = requestedPacks.some(pack => pack.id === 'relics')
  let bossPhaseSerial = 0
  const bosses = requestedPacks.some(pack => pack.id === 'bosses') ? createBossEncounterController({
    emit(event) {
      if (event.type === 'intro') { ui.bossPhaseReveal = null; audio.prepareBossAttackAudio?.(event.boss) }
      else if (event.type === 'phase' && event.phase !== 1) {
        ui.bossPhaseReveal = { boss: event.boss, phase: event.phase, serial: ++bossPhaseSerial, expiresAt: s.time + (event.phase === 3 ? 2.35 : 1.85) }
        audio.playSfx(event.phase === 3 ? 'boss-phase-3' : 'boss-phase-2', BOSS_PHASE_PALETTE.indexOf(event.boss))
        hud()
      } else if (event.type === 'death') ui.bossPhaseReveal = null
      else if (event.type === 'warning' || event.type === 'attack')
        audio.playBossAttack?.(event.attack, event.type === 'warning' ? 'warning' : 'release')
    },
    cancelAttackAudio: () => audio.cancelBossAttackAudio?.(),
  }) : null
  const contentRegistry = createContentRegistry(
    bosses ? requestedPacks.map(pack => pack.id === 'bosses' ? createBossEncounterPack(bosses) : pack) : requestedPacks,
    random,
  )
  const bossIds = Object.keys(BOSS_DEFINITIONS) as BossId[]
  const factions = requestedPacks.some(pack => pack.id === 'factions') ? createFactionBridge({ random }) : null
  let bossSequence = 0
  const nextTimedBoss = (state: GameState) => state.heroTrialEncounter?.boss ?? bossIds[bossSequence % bossIds.length]!
  const bossAdapter = bosses ? {
    spawn(state: GameState, hooks: GameHooks): void {
      const id = nextTimedBoss(state)
      const hero = state.hero
      if (!hero) return
      const spawned = bosses.spawn(state, id, { x: hero.x + 245, y: hero.y }, hooks)
      if (spawned) {
        if (!state.heroTrialEncounter) bossSequence++
        hooks.message(`⚠ ${BOSS_DEFINITIONS[id].title} 降臨！`)
      }
    },
    tick(state: GameState, dt: number, hooks: GameHooks): void { bosses.tick(state, dt, hooks) },
  } : undefined
  // The unlocked mode exists only in Vite dev, and uses disposable saves.
  // Even a build with VITE_ES2_UNLOCKED=1 cannot enable it in production.
  const unlockedPlaytest = import.meta.env.DEV && import.meta.env.VITE_ES2_UNLOCKED === '1'
  const runtime = cloudRuntime()
  const emulator = runtime.mode === 'emulator'
  const hall = hallFeature()
  const buildLab = opts.buildLab === true
  const trialPreview = hall.playable && !!bosses && !!factions && !emulator && !opts.profileStore && !buildLab
  let activeTrial: HeroTrialId | null = null
  let trialReturnMode: RunModeId | null = null
  let labHall: HallProgress | null = null
  if (buildLab && (!unlockedPlaytest || !hall.playable || emulator || opts.profileStore))
    throw new Error('Build Lab requires isolated DEV Hall storage')
  const namespace = emulator ? 'emulator.' + runtime.projectId : 'account'
  const scopedStorage = (uid: string | null) => {
    if (!uid && !emulator) return undefined
    return accountStorage(localStorage, uid ?? 'guest', namespace + (emulator ? (uid ? '.uid' : '.guest') : ''))
  }
  // Unlocked test profiles remain in memory even when authenticated. A dedicated
  // demo project owns their test currency; live phone sign-in is identity-only.
  const guestProfileStorage = unlockedPlaytest ? createUnlockedPlaytestProfileStorage() : scopedStorage(null)
  const guestMetaStorage = unlockedPlaytest ? createUnlockedPlaytestMetaStorage(undefined, hall.playable) : scopedStorage(null)
  const unlockedAccounts = new Map<string, { profile: ReturnType<typeof createUnlockedPlaytestProfileStorage>; meta: ReturnType<typeof createUnlockedPlaytestMetaStorage> }>()
  let profileStore = opts.profileStore ?? createProfileStore(guestProfileStorage)
  // Injected legacy stores are retained for existing compatibility tests.
  // In production the v3 writer owns all currency and run settlements.
  let metaStore = opts.profileStore ? null : createMetaProgressionStore(guestMetaStorage, hall.metaVersion)
  let walletAccount: string | null = null
  const walletReady = (): boolean => !walletAccount || !!metaStore?.get().state?.cloudWallet
  function displayProfile() {
    const legacy = profileStore.get()
    const persisted = metaStore?.get()
    if (persisted?.status === 'ready' && persisted.state) {
      const v3 = persisted.state
      legacy.discoveredMonsters = mergeMonsterKills(persisted.legacyProfile?.discoveredMonsters ?? legacy.discoveredMonsters, v3.monsterKills ?? {})
      legacy.runs = v3.runs
      legacy.wins = v3.wins
      legacy.embers = v3.embers
      legacy.upgrades.power = v3.research.power ?? 0
      legacy.upgrades.vitality = v3.research.vitality ?? 0
      legacy.achievements = [...new Set([...legacy.achievements, ...v3.achievements])]
      const compatible = v3.cosmetics.filter(id =>
        id === 'knight-gilded' || id === 'ranger-moonlit' || id === 'wizard-astral') as CosmeticId[]
      legacy.unlockedCosmetics = [...new Set([...legacy.unlockedCosmetics, ...compatible])]
      for (const hero of ['knight', 'ranger', 'wizard'] as const) {
        const selected = v3.equippedCosmetics?.[hero] as CosmeticId | undefined
        if (selected && legacy.unlockedCosmetics.includes(selected)) legacy.equippedCosmetics[hero] = selected
      }
    } else if (metaStore) {
      // A corrupt committed v3 save cannot expose the old wallet for spending.
      legacy.embers = 0
    }
    return legacy
  }
  const bossTrackUrls = Object.fromEntries(bossIds.map(id => [
    id, [1, 2, 3].map(phase => import.meta.env.BASE_URL + 'audio/boss/' + id + '-p' + phase + '.mp3') as [string, string, string],
  ]))
  const audio = opts.audio ?? createAudioSystem({
    storage: buildLab ? null : undefined,
    bgm: createBgm(BGM_URL),
    menuBgm: createBgm(`${import.meta.env.BASE_URL}audio/eclipse-overture.wav`),
    bossTracks: bossTrackUrls,
    battleTracks: {
      exploration: import.meta.env.BASE_URL + 'audio/battle-exploration.wav',
      combat: import.meta.env.BASE_URL + 'audio/battle-combat.wav',
      intense: import.meta.env.BASE_URL + 'audio/battle-intense.wav',
      elite: import.meta.env.BASE_URL + 'audio/battle-elite.wav',
    },
    warningTrack: import.meta.env.BASE_URL + 'audio/boss/arrival-warning.mp3',
    victoryTrack: import.meta.env.BASE_URL + 'audio/eclipse-victory.wav',
    defeatTrack: import.meta.env.BASE_URL + 'audio/eclipse-defeat.wav',
  })
  // The original audio owner provides the context and buses. Never start a second BGM.
  // Older injected AudioSystem fakes retain their original behaviour unchanged.
  let adaptiveScoreActive = false
  let adaptiveScoreFailed = false
  function setAdaptiveScore(active: boolean): void {
    const next = !!es2Audio && !audio.setBattleMood && !adaptiveScoreFailed && active
    if (adaptiveScoreActive === next) return
    adaptiveScoreActive = next
    audio.setExternalScoreActive?.(next)
  }
  const es2Port = audio.createEs2Port?.()
  const es2Audio = es2Port && audio.setExternalScoreActive
    ? createEs2AudioAdapter({
      audio, ...es2Port,
      tone: (...args) => {
        try { es2Port.tone(...args) }
        catch (error) {
          // The adapter falls back to legacy scheduling after any synthesis failure.
          adaptiveScoreFailed = true
          setAdaptiveScore(false)
          throw error
        }
      },
    }) : null
  const settingsStorage = buildLab ? null : (() => { try { return localStorage } catch { return null } })()
  type SelectionKey = 'eclipseSelectedHero' | 'eclipseSelectedRunMode'
  const pendingSelectionWrites = new Set<SelectionKey>()
  // A failed write must not replace a newer in-memory choice with stale storage on Home.
  function readSelection(key: SelectionKey, fallback: string): string {
    if (pendingSelectionWrites.has(key)) return fallback
    try { return settingsStorage?.getItem(key) ?? fallback } catch { return fallback }
  }
  function saveSelection(key: SelectionKey, value: string): void {
    try {
      if (!settingsStorage) throw new Error('Storage unavailable')
      settingsStorage.setItem(key, value)
      pendingSelectionWrites.delete(key)
    } catch { pendingSelectionWrites.add(key) }
  }
  // The current roster has no account-specific hero/mode entitlements.
  // Keep restoration and explicit selection on the same availability checks.
  function canSelectHero(id: unknown): id is HeroId {
    return isSpecializationId(id)
      ? !!contentRegistry.getAbility(HERO_DEFINITIONS[id].startingAbility)
      : typeof id === 'string' && Object.prototype.hasOwnProperty.call(JOB, id)
  }
  function isRunModeId(id: unknown): id is RunModeId {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(MODES, id)
  }
  function applyHeroChoice(id: HeroId): void {
    s.heroId = id
    s.choice = isSpecializationId(id) ? HERO_DEFINITIONS[id].legacyArtJob : id
    s.cosmetic = displayProfile().equippedCosmetics[s.choice]
  }
  // Restore silently: reopening the page is not a player gesture or a new selection.
  function restoreMenuSelection(): void {
    const hero = readSelection('eclipseSelectedHero', s.heroId)
    const mode = buildLab ? 'endless' : readSelection('eclipseSelectedRunMode', s.runMode)
    applyHeroChoice(canSelectHero(hero) ? hero : 'knight')
    s.runMode = isRunModeId(mode) ? mode : 'quick'
  }
  restoreMenuSelection()
  let initialEffect: 'soft' | 'still' = 'soft'
  let initialShake = false
  let initialHpBar = true
  let initialXpBar = true
  try {
    if (settingsStorage?.getItem('eclipseUpgradeEffect') === 'still') initialEffect = 'still'
    if (settingsStorage?.getItem('eclipseCameraShake') === 'on') initialShake = true
    if (settingsStorage?.getItem('eclipseHeroHpBar') === 'off') initialHpBar = false
    if (settingsStorage?.getItem('eclipseHeroXpBar') === 'off') initialXpBar = false
  } catch { /* private browsing may block settings */ }
  const ui = shallowReactive<UiState>({
    bossPhaseReveal: null, mode: 'menu', choice: s.choice, heroId: s.heroId, heroSpecial: null, musicOn: audio.musicOn, audioUnlocked: audio.unlocked, sfxOn: audio.sfxOn,
    musicVolume: audio.musicVolume, sfxVolume: audio.sfxVolume,
    settingsOpen: false, upgradeEffect: initialEffect, cameraShake: initialShake, heroHpBar: initialHpBar, heroXpBar: initialXpBar, hud: emptyHud(),
    upgrades: [], specialChoice: null, toastText: '', toastVisible: false, ending: '冒險結束', summary: '', coarsePointer: false,
    runMode: s.runMode, objectiveProgress: null, worldEventMarkers: [], worldEventChoice: null,
    profile: displayProfile(), metaState: metaStore?.get().state ?? null,
    metaStatus: metaStore?.get().status ?? null, runResult: null, resultSkills: [], resultRelics: [], rewards: null,
  })
  function syncMenuSelection(): void {
    restoreMenuSelection()
    ui.heroId = s.heroId
    ui.choice = s.choice
    ui.runMode = s.runMode
  }
  function refreshMeta(): void {
    const snapshot = metaStore?.get()
    ui.metaState = snapshot?.state ?? null
    ui.metaStatus = snapshot?.status ?? null
    ui.profile = displayProfile()
  }
  let resumeAfterSettings = false
  let toastTimer = 0
  let keys: KeyState = {}
  let stick: MoveInput = { x: 0, y: 0 }
  let runSequence = 0
  let runReceiptId: string | null = null
  let frameDrawn = 0
  let pixiVfx: PixiVfxBridge | undefined
  let bossRigQaFrame: TestApi['bossRigQa'] = null
  let enemyRigQa: EnemyRigReview | undefined
  let factionLivingReviewControls: { reset(): void; dispose(): void } | undefined
  let stagedEnemyCoverageQa: Map<EnemyRigKind, Mob | FactionEnemy> | undefined
  let heroRigPaintFrame = -1
  let bossRigCandidateQa: { id: BossRigCandidateId; boss: Mob } | null = null
  let bossP2ArtActorQa: Mob | undefined
  let bossP2TitanActorQa: Mob | undefined
  let bossRigCombatActorQa: Mob | undefined
  let bossRigFramedActorQa: Mob | undefined
  let bossRigFramingModeQa: 'fit' | 'center' | 'original' | undefined
  let presentationPolicy: VisualPresentationPolicy | null = null
  let lastHapticAt = -Infinity
  let resizeRenderer: () => void = () => {}
  let warmBattleRenderer: () => void = () => {}
  let art: Artwork | null = null
  let heroSpecialization: HeroSpecializationAdapter | ClassicHeroActive | null = null
  // Guard synchronous XP hooks as well as the live cast presentation.
  let heroCastUntil: number | null = null
  let heroCastPoseUntil = 0
  let heroCastEffect: ContentVisualFx | undefined
  let deferredWorldEvent: string | null = null
  let lowHealthDanger = false
  let heroRigActionReview: {
    hero: Hero; target: Mob; mode: HeroRigReviewMode; baselineDamage: number; specialAt?: number
    cycleShots?: { ids: WeakMap<Shot, number>; next: number }
    impact?: { at: number; baselineDamageTaken: number; direction: number }
    victory?: { at?: number }
  } | null = null
  let heroRigDisposableActor: Hero | null = null
  let objectiveRuntime: ObjectiveRuntime | null = null
  let chaosDirector: WaveDirector | null = null
  let nextChaosAttempt = 0
  let pendingObjectiveRelic: WorldEvent | null = null
  let nextRelicAttempt = 0
  const arrivalWarning = () => getBossArrivalWarning(s, objectiveRuntime?.snapshot() ?? null,
    bosses ? nextTimedBoss(s) : null)
  let worldEvents: LiveWorldEvents | null = null
  let ending = false
  let lastCritical = false

  function wakeAudio(): void {
    if (es2Audio) es2Audio.wakeFromGesture()
    else audio.wake()
    ui.audioUnlocked = audio.unlocked
  }

  const hooks: GameHooks = {
    otherLivingActors: () => factions?.runtime.enemies.length ?? 0,
    factions: () => factions ?? undefined,
    contactSfx: cue => audio.playSfx(cue),
    sfx: (cue, milestone) => {
      if (milestone === undefined) audio.playSfx(cue)
      else audio.playSfx(cue, milestone)
      if (s.mode !== 'play' || !presentationPolicy?.haptics || !ui.coarsePointer || s.time - lastHapticAt < 0.65) return
      const duration = cue === 'bossDefeat' ? 45 : cue === 'bossStagger' || cue === 'killStreak' ? 30 : cue === 'massKill' || cue.endsWith('-special') ? 18 : 0
      if (!duration || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
      lastHapticAt = s.time
      try { navigator.vibrate(duration) } catch { /* unsupported or blocked by browser */ }
    },
    message,
    offerUpgrades,
    end,
    modifyOutgoingDamage: (amount, target, source) => {
      lastCritical = false
      const modified = heroSpecialization?.modifyOutgoingDamage(amount, source) ?? amount
      if (!s.hero || s.mode !== 'play' || !Number.isFinite(modified) || modified <= 0) return modified
      const result = calculateRelicAttack(s, modified, {
        relicsEnabled,
        baseCritChance: s.heroId === 'shadowblade' ? 0 : BALANCE.combat.baseCriticalChance + hallCritBonus(s, source),
        moving: s.hero.moveAmount > 0,
        boss: target?.type === 'boss',
        targetHp: target?.hp,
        targetHpFraction: target && target.max > 0 ? target.hp / target.max : undefined,
      }, random)
      lastCritical = result.critical
      return result.execute && target ? Math.max(result.damage, target.hp) : result.damage
    },
    consumeCriticalHit: () => {
      const heroCritical = heroSpecialization?.consumeCriticalHit() ?? false
      const critical = heroCritical || lastCritical
      lastCritical = false
      return critical
    },
    rollIncomingCritical: rank => rollIncomingCritical(rank, random),
    mitigateIncomingDamage: amount => {
      const modified = heroSpecialization?.mitigateIncomingDamage(amount) ?? amount
      if (!relicsEnabled || !s.hero || s.mode !== 'play' || modified <= 0) return modified
      return calculateRelicIncoming(s, modified, random).damage
    },
    afterDamage: (amount, source, factionSource) => {
      heroSpecialization?.afterDamage(amount)
      const attacker = source ?? factionSource
      if (!relicsEnabled || !attacker || attacker.hp <= 0 || !s.hero || s.hero.hp <= 0 ||
        s.mode !== 'play' || amount <= 0) return
      const reflect = relicBonuses(s).reflect ?? 0
      if (reflect > 0) {
        // Only the original colliding actor receives reflected damage.
        // Do not roll relic critical hits a second time for the reflected strike.
        const reflectHooks = { ...hooks, contactKind: 'hero' as const, modifyOutgoingDamage: undefined, consumeCriticalHit: undefined }
        if (source) hit(s, source, amount * reflect, reflectHooks)
        else if (factionSource) factions?.hitFaction(s, factionSource, amount * reflect, s.hero.x, s.hero.y, reflectHooks)
      }
    },
    canTargetHero: () => heroSpecialization?.canBeTargeted() ?? true,
    // Skip all event-object allocation in the default empty-pack game.
    content: contentRegistry.packs.some(pack => pack.onEvent)
      ? (state, event) => {
        contentRegistry.emit(state, event, hooks)
        if (state === s) worldEvents?.onContentEvent(event)
        if (state === s && event.type === 'scene-change' && pendingObjectiveRelic) {
          objectiveRuntime?.discardRelic(pendingObjectiveRelic)
          pendingObjectiveRelic = null
        }
        if (state === s && event.type === 'kill' && event.mob.type === 'boss' && factions) {
          factions.runtime.projectiles.length = 0
          factions.runtime.zones.length = 0
        }
        // Only an actual finalized kill can advance an objective. The existing
        // boss controller gets first chance to account for its original XP/reward.
        if (state === s && event.type === 'kill' && objectiveRuntime) {
          objectiveRuntime.defeatMob(event.mob)
          // The controller retains the defeated pose and accepts the next scheduled boss.
        }
      }
      : undefined,
    collectObjectiveRelic: pickup => {
      if (pickup !== pendingObjectiveRelic || !objectiveRuntime?.collectRelic(pickup)) return false
      pendingObjectiveRelic = null
      ui.objectiveProgress = objectiveRuntime.snapshot()
      return true
    },
    canCollectTreasure: relicsEnabled ? state => !inventorySnapshot(state).pending : undefined,
    openTreasure: relicsEnabled ? (state, chestId, tier) => {
      const offer = openTreasure(state, chestId, random, undefined, tier)
      if (!offer) return false
      if (heroCastUntil === null) flushRewardChoices()
      return true
    } : undefined,
  }

  // All 12 world events use the existing HP/XP, relic and combat writers.
  // The adapter owns the per-run transaction ledger, never another game loop.
  // Training owns no random world encounters or their rewards.
  if (!buildLab) worldEvents = createLiveWorldEvents(s, hooks, { random, otherActors: () => factions?.runtime.enemies.length ?? 0 })

  // Special attacks and companion hits already own their damage; do not apply the normal
  // attack critical/modifier hook a second time when they call legacy hit().
  const heroHooks: GameHooks = {
    ...hooks, modifyOutgoingDamage: undefined, consumeCriticalHit: undefined, mitigateIncomingDamage: undefined, afterDamage: undefined,
  }

  function screen(name: GameMode): void {
    if (name === 'menu' || name === 'result') {
      heroCastUntil = null; heroCastPoseUntil = 0; heroCastEffect = undefined; deferredWorldEvent = null; lowHealthDanger = false
    }
    if (name === 'level') hud()
    // A level-up freezes gameplay: discard pending hit recoil before the picker opens.
    if (name === 'level') s.cameraKick = 0
    if (name !== 'play' && s.hero) clearHeroImpact(s.hero)
    s.mode = name
    ui.mode = name
    if (name !== 'play') ui.bossPhaseReveal = null
    ui.coarsePointer = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches
    // Switch back to the host after entering the title screen so the battle track stays paused.
    audio.onScreen(name)
    if (name === 'menu' || (name === 'result' && audio.setResultTheme)) setAdaptiveScore(false)
    else if (name === 'result') setAdaptiveScore(true)
    if (name === 'menu') es2Audio?.setScene('menu')
    if (name !== 'play' && name !== 'level') {
      keys = {}
      stick = { x: 0, y: 0 }
    }
  }

  function message(text: string): void {
    ui.toastText = text
    ui.toastVisible = true
    toastTimer = 1.7
  }

  function syncLowHealth(): boolean {
    const hero = s.hero
    if (!hero || s.mode !== 'play') return false
    const danger = isLowHealthDanger(hero.hp / hero.max * 100)
    if (danger === lowHealthDanger) return false
    lowHealthDanger = danger
    if (danger) audio.playSfx('low-health')
    return true
  }

  function hud(): void {
    const hero = s.hero
    if (!hero) return
    syncLowHealth()
    const sc = currentSceneInfo(s)
    const sceneTitle = `${sc.name} · ${sc.label}`
    const boss = s.mobs.find(e => e.type === 'boss' && e.hp > 0)
    const xpPct = minmax(hero.xp / hero.need * 100, 0, 100)
    ui.hud = {
      who: `${isSpecializationId(s.heroId) ? HERO_DEFINITIONS[s.heroId].label : JOB[s.choice].label} · LV.${hero.level}`,
      hpPct: minmax(hero.hp / hero.max * 100, 0, 100),
      heroCriticalVersion: healthCriticalVersion(hero),
      hpLabel: `生命 ${Math.ceil(hero.hp)} / ${hero.max}`,
      xpPct,
      kill: s.kill,
      combo: s.killStreak.current > 1 ? { count: s.killStreak.current } : undefined,
      timer: `${pad2(Math.floor(s.time / 60))}:${pad2(Math.floor(s.time % 60))}`,
      bossPct: boss ? Math.max(0, boss.hp / boss.max * 100) : null,
      bossCriticalVersion: boss ? healthCriticalVersion(boss) : 0,
      sceneTitle,
      quest: boss ? `最終決戰 · ${sc.name}` : sceneTitle,
      skills: equippedSkillHud(hero, contentRegistry, s),
    }
    ui.heroSpecial = heroSpecialization?.snapshot() ?? null
    ui.objectiveProgress = objectiveRuntime?.snapshot() ?? null
    const criteria = activeTrial ? getHeroTrialCriteria(activeTrial) : null
    ui.heroTrialProgress = activeTrial && criteria ? projectHeroTrialProgress(activeTrial, criteria, s.combatTelemetry.roleEvents, s.time) : null
    ui.worldEventMarkers = worldEvents?.director.active ?? []
  }

  function offerUpgrades(): void {
    // XP/levels still accrue immediately; only the blocking picker waits.
    flushRewardChoices()
  }

  function flushRewardChoices(): void {
    if (s.mode !== 'play' || heroCastUntil !== null || ui.worldEventChoice) return
    // A reserved chest owns its original offer until the player resolves it.
    const treasure = relicsEnabled ? inventorySnapshot(s).pending : null
    if (treasure) {
      publishTreasureOffer()
      ui.upgrades = []
      screen('level')
      audio.playSfx('treasureReveal', TREASURE_AUDIO_TIERS.indexOf(treasure.tier ?? 'common'))
      return
    }
    if (!s.levelQueue) {
      if (deferredWorldEvent !== null) {
        const id = deferredWorldEvent
        deferredWorldEvent = null
        openWorldEvent(id)
      }
      return
    }
    const choices = pickUpgrades(s.hero ?? undefined, random, contentRegistry, s)
    if (!choices.length) {
      s.levelQueue = 0
      screen('play')
      message('所有祝福已達到最高等級')
      return
    }
    ui.upgrades = choices
    screen('level')
    // A legendary offer owns the opening sound; never layer the ordinary level chime under it.
    audio.playSfx(choices.some(up => up.rarity === 'legendary') ? 'legendaryReveal' : 'level')
  }

  function end(win: boolean): void {
    if (s.mode === 'result' || ending) return
    // Objective modes never accept a forged timed-boss victory.
    if (objectiveRuntime && win && objectiveRuntime.snapshot().status !== 'victory') return
    if (win && s.heroTrialEncounter && !(s.defeatedBosses?.[s.heroTrialEncounter.boss] ?? 0)) return
    ending = true
    if (!win && objectiveRuntime?.snapshot().status === 'active') {
      if (s.hero && s.hero.hp <= 0) objectiveRuntime.heroDefeated(s.hero)
      else objectiveRuntime.withdraw()
    }
    const activeBoss = s.combatTelemetry.activeBossTiming
    if (activeBoss) finishBossTiming(s, activeBoss.id, false)
    hooks.content?.(s, { type: 'run-complete', win })
    const h = s.hero
    const stats: RunStats = {
      id: runReceiptId ?? `unsettled-${++runSequence}`,
      mode: s.runMode, hero: s.choice,
      specializationId: isSpecializationId(s.heroId) ? s.heroId : undefined,
      victory: win, seconds: Math.floor(s.time),
      bestKillStreak: s.killStreak.best, bestMultiKill: s.killStreak.bestBurst,
      xpEarned: Math.round(s.combatTelemetry.xpEarned), firstUpgradeSeconds: s.combatTelemetry.firstUpgradeAt ?? undefined,
      kills: s.kill, level: h?.level ?? 1, remainingHp: Math.max(0, Math.ceil(h?.hp ?? 0)),
      damageDealt: Math.round(s.damageDealt), damageTaken: Math.round(s.damageTaken),
      bossDefeated: s.bossDefeated, enemies: { ...s.defeatedTypes },
      monsterKills: runMonsterKills(s.defeatedTypes, factions?.defeated ?? {}, s.defeatedBosses ?? {}),
      abilities: [
        ...(Object.keys(h?.skills ?? {}) as UpgradeId[]),
        ...(Object.keys(s.content.levels) as ContentId[]),
        ...(Object.entries(h?.evolutions ?? {}).filter(([, active]) => active).map(([id]) => id as EvolutionId)),
      ],
    }
    ui.resultSkills = h ? snapshotResultSkills(h, contentRegistry, s) : []
    ui.resultRelics = summarizeRelicInventory(inventorySnapshot(s).items)
    ui.runResult = stats
    let saveWarning = ''
    const stagedReview = import.meta.env.DEV && heroRigActionReview?.hero === h ? heroRigActionReview : null
    const disposableReview = import.meta.env.DEV && h !== null && heroRigDisposableActor === h
    if (disposableReview) {
      // Keep the real result and effects without persisting records, rewards
      // or a wallet settlement for a seeded or staged QA run.
      if (win && stagedReview?.victory) stagedReview.victory.at = s.worldClock
      ui.rewards = null
    } else if (buildLab) {
      ui.rewards = { embers: 0, newAchievements: [], newCosmetics: [] }
    } else if (activeTrial && metaStore) {
      const criteria = getHeroTrialCriteria(activeTrial)!
      const evidence = { id: activeTrial, roleEvents: s.combatTelemetry.roleEvents, elapsedSeconds: s.time }
      const evaluation = evaluateHeroTrial(activeTrial, criteria, stats, evidence.roleEvents, evidence.elapsedSeconds)
      const settled = evaluation && runReceiptId ? metaStore.settle({ stats, heroTrial: evidence }) : null
      ui.heroTrialResult = evaluation ? { evaluation, saved: !!settled?.ok } : null
      ui.rewards = { embers: 0, newAchievements: [], newCosmetics: [] }
      if (!settled?.ok) saveWarning = ' · ⚠ 儲存未確認，未發放永久獎勵'
    } else if (metaStore) {
      const before = metaStore.get()
      const modeId = isObjectiveModeId(stats.mode) ? 'modes:' + stats.mode : stats.mode
      const previous = before.state?.modeRecords[modeId]
      const settled = runReceiptId && before.status === 'ready'
        ? metaStore.settle({
          stats,
          modeId,
          heroId: stats.specializationId ? 'heroes:' + stats.specializationId : stats.hero,
          relicIds: ui.resultRelics.map(item => item.id),
          hallEmberBonus: s.hall?.ember,
        }) : null
      const previousCosmetics = new Set(before.state?.cosmetics ?? [])
      ui.rewards = {
        embers: settled?.ok ? settled.rewards.reduce((sum, reward) => sum + reward.embers, 0) : 0,
        newAchievements: settled?.ok
          ? settled.rewards.filter(reward => reward.type === 'achievement').map(reward => reward.id) : [],
        newCosmetics: settled?.ok && settled.state
          ? settled.state.cosmetics.filter(id => !previousCosmetics.has(id) &&
            (id === 'knight-gilded' || id === 'ranger-moonlit' || id === 'wizard-astral')) as CosmeticId[] : [],
      }
      // Compare the pre-settlement mode record, never the just-written best or another mode.
      if (settled?.ok && previous && previous.runs > 0) {
        const records: NonNullable<typeof ui.rewards.recordStats> = []
        if (previous.bestKills > 0 && stats.kills > previous.bestKills) records.push('kills')
        if (previous.bestSeconds > 0 && stats.seconds > previous.bestSeconds) records.push('time')
        if (records.length) ui.rewards.recordStats = records
      }
      if (!settled?.ok) saveWarning = ' · ⚠ 儲存未確認，未發放永久獎勵'
    } else {
      ui.rewards = profileStore.recordRun(stats)
    }
    if (!disposableReview) refreshMeta()
    const outcome = win ? 'victory' : 'defeat'
    // Enter results and release the adaptive battle score before selecting the
    // terminal theme. Start its first scheduling pass without waiting for rendering.
    screen('result')
    if (audio.setResultTheme) {
      audio.setResultTheme(outcome)
      audio.tick('result')
    } else {
      es2Audio?.setScene(outcome)
    }
    audio.playSfx(outcome)
    ui.ending = win ? '🏆 遠征勝利！' : '💀 冒險結束'
    ui.summary = `存活 ${Math.floor(s.time)} 秒 · 擊敗 ${s.kill} 隻魔物 · 等級 ${s.hero?.level ?? 1}` + saveWarning
    hud()
  }

  function selectHero(id: HeroId): void {
    if (s.mode !== 'menu' || !canSelectHero(id)) return
    applyHeroChoice(id)
    ui.heroId = s.heroId
    ui.choice = s.choice
    ui.heroSpecial = null
    saveSelection('eclipseSelectedHero', id)
    wakeAudio()
    audio.playSfx('hero-select')
  }

  function start(trial: HeroTrialId | null = null): void {
    if (!walletReady() || (trial && (!trialPreview || !getHeroTrialCriteria(trial) || metaStore?.get().status !== 'ready'))) return
    warmBattleRenderer()
    // Account changes at results must not rewrite a completed run. Restore only
    // when the player starts another run or returns to the menu.
    if (s.mode === 'result') syncMenuSelection()
    activeTrial = trial
    if (trial) {
      const definition = getHeroTrialDefinition(trial)!
      applyHeroChoice(definition.hero)
      ui.heroId = s.heroId; ui.choice = s.choice; ui.runMode = definition.mode
    }
    ui.heroTrialResult = null
    ui.heroTrialProgress = null
    ending = false
    heroCastUntil = null
    heroCastPoseUntil = 0
    heroCastEffect = undefined
    deferredWorldEvent = null
    lowHealthDanger = false
    factionLivingReviewControls?.reset()
    stagedEnemyCoverageQa = undefined
    ui.bossPhaseReveal = null
    if (buildLab) runReceiptId = null
    else if (metaStore && typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const entropy = new Uint8Array(16)
      crypto.getRandomValues(entropy)
      runReceiptId = Array.from(entropy, byte => byte.toString(16).padStart(2, '0')).join('')
    } else {
      runReceiptId = metaStore ? null : String(Date.now()) + '-' + String(++runSequence) + '-' + Math.random().toString(36).slice(2)
    }
    ui.worldEventChoice = null
    ui.worldEventMarkers = []
    resetRun(s)
    if (trial) s.heroTrialEncounter = getHeroTrialEncounter(trial)!
    if (buildLab) s.buildLab = true
    if (import.meta.env.DEV) {
      heroRigActionReview = null
      heroRigDisposableActor = null
    }
    s.directorSeed = Math.floor(random() * 0x100000000)
    lastHapticAt = -Infinity
    factions?.reset()
    objectiveRuntime = isObjectiveModeId(ui.runMode)
      ? createObjectiveRuntime(ui.runMode, (_state, evaluation) => {
        if (s.mode === 'play' || s.mode === 'level') end(evaluation.status === 'victory')
      })
      : null
    chaosDirector = ui.runMode === 'chaos-arena' ? createWaveDirector({ mode: 'chaos-arena', seed: s.directorSeed }) : null
    nextChaosAttempt = 0
    pendingObjectiveRelic = null
    nextRelicAttempt = 0
    if (objectiveRuntime) bossSequence = 0
    heroSpecialization = isSpecializationId(s.heroId)
      ? createHeroRosterAdapter(s, s.heroId, heroHooks, random)
      : createClassicHeroActive(s, s.heroId, heroHooks, factions)
    heroSpecialization?.reset()
    // Start decoding the GPU hero pass before the first Q, not on the cast frame.
    if (heroSpecialization) pixiVfx?.warm()
    hooks.content?.(s, { type: 'reset' })
    s.runMode = ui.runMode
    s.cosmetic = displayProfile().equippedCosmetics[s.choice]
    const saved = metaStore?.get()
    const unlocked = saved?.status === 'ready' ? saved.state : null
    const permanent = metaStore
      ? { power: unlocked?.research.power ?? 0, vitality: unlocked?.research.vitality ?? 0 }
      : profileStore.get().upgrades
    if (s.hero) {
      s.hero.need = BALANCE.progression.initialXpByMode[s.runMode]
      const bonusHp = BALANCE.meta.research.vitality.benefitPerRank * permanent.vitality
      s.hero.damage *= 1 + BALANCE.meta.research.power.benefitPerRank * permanent.power
      s.hero.max += bonusHp
      s.hero.hp += bonusHp
      if (unlocked) {
        const bonuses = unlocked.bonuses
        const startBonuses = BALANCE.meta.startingBonuses
        s.xpGainMultiplier = 1 + (unlocked.research.insight ?? 0) * BALANCE.meta.research.insight.benefitPerRank
          + (bonuses.includes('ember-spark') ? startBonuses['ember-spark'].bonus : 0)
        s.pickupGainMultiplier = 1 + (unlocked.research.scavenging ?? 0) * BALANCE.meta.research.scavenging.benefitPerRank
          + (bonuses.includes('wanderer-kit') ? startBonuses['wanderer-kit'].bonus : 0)
        if (bonuses.includes('guardian-vow')) {
          const extra = Math.round(s.hero.max * startBonuses['guardian-vow'].bonus)
          s.hero.max += extra
          s.hero.hp += extra
        }
      }
    }
    installHallRun(s, hall.snapshot(buildLab && labHall && unlocked ? { ...unlocked, hall: labHall } : unlocked, s.heroId))
    ui.runResult = null
    ui.resultSkills = []
    ui.resultRelics = []
    ui.rewards = null
    ui.specialChoice = null
    keys = {}
    stick = { x: 0, y: 0 }
    audio.setCombatIntensity('calm')
    audio.setBattleMood?.('exploration')
    audio.setBossTheme?.(null)
    audio.setBossWarning?.(null)
    setAdaptiveScore(true) // before wake: never restart the overture
    wakeAudio()
    if (bosses) audio.prepareBossAttackAudio?.(nextTimedBoss(s))
    // Initialize exploration only for a new expedition, never on picker close/resume.
    es2Audio?.setScene(trialScoreScene('calm', !!activeTrial, buildLab))
    screen('play')
    hooks.content?.(s, { type: 'start' })
    audio.playSfx('start')
    audio.resetBattleClock(0.06)
    message('幽暮之門已開啟')
    setScene(s, 0, false, hooks)
    if (!buildLab) spawnOpeningWave(s, factions ?? undefined)
    hud()
  }

  function chooseUpgrade(id: AbilityId): void {
    if (s.mode !== 'level' || !s.hero || ui.specialChoice || !ui.upgrades.some(up => up.id === id)) return
    const picked = ui.upgrades.find(up => up.id === id)
    const evolved = picked?.isEvolution === true
    if (!applyUpgrade(s, id, hooks, contentRegistry)) return
    screen('play')
    flushRewardChoices()
    if (!evolved) audio.playSfx(picked?.rarity === 'legendary' ? 'legendaryClaim' : 'upgrade')
    hud()
  }

  function publishTreasureOffer(): void {
    const inventory = inventorySnapshot(s)
    const offer = inventory.pending
    if (!offer) return
    ui.specialChoice = { kind: 'treasure', tier: offer.tier, ...hall.treasureControls(offer.chestId, inventory.rerolls), items: offer.options.map(id => {
      const relic = RELIC_BY_ID.get(id)!
      return { id, title: relic.title, description: relic.description, icon: relic.icon, rarity: relic.rarity, cursed: relic.cursed }
    }) }
  }
  function rerollTreasureChoice(chestId: number, expectedRerolls: number): void {
    if (!hall.playable || s.mode !== 'level' || !ui.specialChoice) return
    const current = inventorySnapshot(s)
    if (current.pending?.chestId !== chestId || current.rerolls !== expectedRerolls || expectedRerolls <= 0) return
    if (!rerollTreasure(s, chestId, random)) { audio.playSfx('deny', 1); return }
    publishTreasureOffer()
    audio.playSfx('select')
  }

  function chooseTreasure(id: string): void {
    const offer = inventorySnapshot(s).pending
    if (!offer || s.mode !== 'level' || !ui.specialChoice ||
        !ui.specialChoice.items.some(item => item.id === id)) return
    if (!claimTreasure(s, offer.chestId, id as RelicId)) return
    ui.specialChoice = null
    const relic = RELIC_BY_ID.get(id as RelicId)!
    audio.playSfx('treasureClaim', TREASURE_AUDIO_TIERS.indexOf(relic.cursed ? 'cursed' : relic.rarity))
    message('✦ 已獲得聖物：' + relic.title)
    screen('play')
    if (s.hero) {
      const color = relic.cursed ? '#ef8db5' : relic.rarity === 'legendary' ? '#ffdb86' : relic.rarity === 'epic' ? '#c5a1ff' : '#8fc7ff'
      impact(s, s.hero.x, s.hero.y, relic.rarity === 'legendary' ? 160 : 96, color, .8)
      burst(s, s.hero.x, s.hero.y, color, relic.rarity === 'legendary' ? 24 : 12)
    }
    flushRewardChoices()
    hud()
  }

  function cancelTreasure(): void {
    const offer = inventorySnapshot(s).pending
    if (!offer || s.mode !== 'level' || !ui.specialChoice || !declineTreasure(s, offer.chestId)) return
    ui.specialChoice = null
    screen('play')
    flushRewardChoices()
    hud()
  }

  function togglePause(): void {
    if (s.mode === 'play') {
      audio.playSfx('pause')
      screen('paused')
    } else if (s.mode === 'paused') {
      wakeAudio()
      audio.playSfx('resume')
      audio.resetBattleClock(0.05)
      screen('play')
    }
  }

  function openSettings(): void {
    if (ui.settingsOpen) return
    resumeAfterSettings = s.mode === 'play'
    if (resumeAfterSettings) togglePause()
    ui.settingsOpen = true
  }

  function closeSettings(): void {
    if (!ui.settingsOpen) return
    ui.settingsOpen = false
    if (resumeAfterSettings && s.mode === 'paused') togglePause()
    resumeAfterSettings = false
  }

  function saveSetting(key: string, value: string): void {
    try { settingsStorage?.setItem(key, value) } catch { /* unavailable */ }
  }

  // Sound only after the transaction is accepted, never on a disabled/failed purchase.
  function finishPurchase(ok: boolean, reason: string, variant: number = HALL_UPGRADE.rank): void {
    if (ok) {
      refreshMeta()
      audio.playSfx('upgrade', variant)
    } else {
      message(reason)
      audio.playSfx('deny', 1)
    }
  }

  function purchaseHallResearch(id: string, reason: string): void {
    if (buildLab || !metaStore) return
    const before = metaStore.get().state
    const result = metaStore.purchaseResearch(id)
    finishPurchase(result.ok, reason, researchCelebrationVariant(id, before, result.state))
  }

  function advance(dt: number): void {
    // Event choices are deliberate atomic transactions; gameplay cannot run
    // underneath the modal, even when the underlying screen is still 'play'.
    if (ui.worldEventChoice) return
    // Preserve gentle ambient life by default; keep the upgrade backdrop fully still when requested.
    s.worldClock += s.mode === 'play' || (s.mode === 'level' && ui.upgradeEffect === 'still') ? 0 : dt * 0.3
    if (s.mode !== 'play') return
    step(s, dt, moveVector(keys, stick), hooks, contentRegistry, bossAdapter, factions ?? undefined)
    // Count the simulated frame even if it opened an upgrade/treasure choice.
    // Use the authoritative combat clock, never the paused ambient clock.
    if (objectiveRuntime && (ui.mode === 'play' || ui.mode === 'level')) {
      objectiveRuntime.tick(s.time - objectiveRuntime.snapshot().seconds, true)
      if (ui.mode === 'level') ui.objectiveProgress = objectiveRuntime.snapshot()
    }
    if (syncLowHealth()) hud()
    if (ui.bossPhaseReveal && (s.time >= ui.bossPhaseReveal.expiresAt || !s.mobs.some(m => m.hp > 0 && m.bossArtId === ui.bossPhaseReveal?.boss))) ui.bossPhaseReveal = null
    if (s.mode !== 'play') return
    heroSpecialization?.tick(dt)
    if (heroSpecialization?.id === 'crimson-paladin' && s.hero && s.content.effects.length) {
      followHeroSpecialFx(s.content.effects, 'hero-crimson-paladin', s.hero.x, s.hero.y, heroSpecialization.snapshot().barrier > 0)
    }
    // The effect life is authoritative, including an early Aegis shatter.
    // If VFX is unavailable (empty pack or effect cap), use its authored duration.
    if (heroCastUntil !== null && s.time >= heroCastPoseUntil &&
        (heroCastEffect ? heroCastEffect.life <= 0 : s.time >= heroCastUntil)) {
      heroCastUntil = null
      heroCastEffect = undefined
      hud()
      flushRewardChoices()
      if (s.mode !== 'play' || ui.worldEventChoice) return
    }
    worldEvents?.tick()
    // A reward may have opened during this tick; leave the existing score untouched.
    if (s.mode !== 'play') return
    if (objectiveRuntime) {
      // The first scheduled boss is a real controller-owned actor. A registered
      // mob death, never a timer or a metadata-only ID, advances the objective.
      // Endless events only advance on a real, committed world interaction.
      const plan = objectiveRuntime.plan()
      const eventIndex = plan.eventIndex
      if (eventIndex !== null && worldEvents) {
        const marker = worldEvents.director.active[0]
        if (marker) objectiveRuntime.registerEvent(eventIndex, marker)
      }
      const stage = plan.bossStage
      const hero = s.hero
      if (plan.relicIndex !== null && !pendingObjectiveRelic && s.time >= nextRelicAttempt) {
        nextRelicAttempt = s.time + .25
        if (trySpawnEvent(s, 'shrine', random, plan.relicIndex)) {
          const pickup = s.events.at(-1)!
          if (objectiveRuntime.registerRelic(plan.relicIndex, pickup)) pendingObjectiveRelic = pickup
          else s.events.pop()
        }
      }
      if (chaosDirector && hero && plan.waveIndex !== null && s.time >= nextChaosAttempt) {
        nextChaosAttempt = s.time + .25
        const other = factions?.runtime.enemies.length ?? 0
        const decision = chaosDirector.advance({ timeSeconds: s.time, activeMobs: s.mobs.length + other,
          hero, viewport: { width: Math.max(1, s.W), height: Math.max(1, s.H) }, completedWaves: objectiveRuntime.snapshot().waves,
          completedBosses: objectiveRuntime.snapshot().bosses,
          canSpawnAt: (x, y, radius) => pointIsClear(s.currentScene, { x, y }, Math.max(32, radius)) })
        if (decision.waveIndex === plan.waveIndex) {
          const cohort = []
          for (const request of decision.spawns) {
            if (request.waveIndex !== plan.waveIndex || request.type === 'boss') continue
            const actor = spawnMob(s, undefined, other, { type: request.type, elite: request.elite,
              point: request, objectiveWave: true, telegraphSeconds: request.telegraphSeconds })
            if (actor) cohort.push(actor)
          }
          if (objectiveRuntime.spawnWave(plan.waveIndex, cohort)) {
            hooks.message('⚠ 混沌競技場 · 第 ' + plan.waveIndex + ' 波')
          } else chaosDirector.retryWave(plan.waveIndex)
        }
      }
      if (stage !== null && hero && bosses) {
        const id = bossIds[(stage - 1) % bossIds.length]!
        const spawned = bosses.spawn(s, id, { x: hero.x + 245, y: hero.y }, hooks)
        if (spawned) {
          objectiveRuntime.spawnBoss(stage, spawned)
          hooks.message(`⚠ ${BOSS_DEFINITIONS[id].title} 降臨！`)
        }
      }
    }
    if (relicsEnabled && s.mode === 'play') tickRelicRecovery(s, dt)
    if (syncLowHealth()) hud()
    if (Math.floor(s.time * 4) !== Math.floor((s.time - dt) * 4)) {
      const liveBoss = s.mobs.find(m => m.type === 'boss' && m.hp > 0)
      const upcoming = arrivalWarning()
      audio.setBossWarning?.(upcoming?.seconds ?? null)
      if (liveBoss?.bossArtId) audio.prepareBossAttackAudio?.(liveBoss.bossArtId)
      else if (upcoming?.bossId && bosses) audio.prepareBossAttackAudio?.(upcoming.bossId)
      audio.setBossTheme?.(liveBoss ? (liveBoss.bossArtId ?? 'abyss-monarch') : null, liveBoss?.bossPhase ?? 1)
      const living = countLivingEnemies(s.mobs, factions?.runtime.enemies)
      const phase = liveBoss ? 'boss' : living >= 16 ? 'combat' : 'calm'
      if (!liveBoss && !upcoming && audio.setBattleMood) {
        const elite = s.mobs.some(m => m.hp > 0 && m.elite) || factions?.runtime.enemies.some(m => m.hp > 0 && m.affix)
        audio.setBattleMood(elite ? 'elite' : living >= 32 ? 'intense' : living >= 16 ? 'combat' : 'exploration')
      }
      audio.setCombatIntensity(phase)
      setAdaptiveScore(
        !(liveBoss && audio.setBossTheme) && !(upcoming && audio.setBossWarning),
      )
      es2Audio?.setScene(trialScoreScene(phase, !!activeTrial, buildLab))
    }
    if (toastTimer > 0) {
      toastTimer -= dt
      if (toastTimer <= 0) ui.toastVisible = false
    }
    if (Math.floor(s.time * 8) !== Math.floor((s.time - dt) * 8)) hud()
  }

  function openWorldEvent(id: string): boolean {
    if (s.mode !== 'play' || ui.settingsOpen || ui.worldEventChoice || !s.hero || !worldEvents) return false
    const marker = worldEvents.director.active.find(event => event.id === id)
    if (!marker) return false
    const dx = marker.x - s.hero.x
    const dy = marker.y - s.hero.y
    if (dx * dx + dy * dy > 64 * 64) {
      audio.playSfx('deny')
      return false
    }
    if (heroCastUntil !== null) {
      deferredWorldEvent ??= id
      return true
    }
    ui.worldEventChoice = { event: marker, options: worldEvents.options(id), feedback: null }
    audio.playSfx('scene')
    keys = {}
    stick = { x: 0, y: 0 }
    return true
  }

  function chooseWorldEvent(eventId: string, choiceId: string): void {
    if (!worldEvents || s.mode !== 'play' || !ui.worldEventChoice ||
        ui.worldEventChoice.event.id !== eventId) return
    const selected = ui.worldEventChoice.event
    const outcome = worldEvents.choose(eventId, choiceId)
    if (outcome === 'applied') {
      objectiveRuntime?.resolveEvent(selected, true)
      ui.worldEventChoice = null
      audio.playSfx('upgrade')
      flushRewardChoices()
    } else {
      audio.playSfx('deny')
      const feedback = outcome === 'retry' ? '獎勵無法領取，請重新選擇'
        : outcome === 'out-of-range' ? '請靠近事件' : '目前無法選擇此項目'
      ui.worldEventChoice = { event: selected, options: worldEvents.options(eventId), feedback }
    }
    hud()
  }

  function closeWorldEvent(): void { ui.worldEventChoice = null; flushRewardChoices() }

  function stageHeroRigAction(direction: number, mode: HeroRigReviewMode): boolean {
    const hero = s.hero
    if (!import.meta.env.DEV || !heroRigActionQaEnabled() || s.mode !== 'play' ||
        !hero || !heroSpecialization || hero.hp <= 0 || hero.dash > 0 || ui.worldEventChoice || ui.settingsOpen ||
        !Number.isInteger(direction) || direction < 0 || direction > 7 ||
        (mode === 'special' && heroSpecialization.snapshot().cooldown > 0) ||
        (mode === 'cycle' && (walletAccount !== null || hero.inv > 0.45))) return false

    const angle = direction * Math.PI / 4
    const forward = { x: Math.cos(angle), y: Math.sin(angle) }
    const ranged = s.choice !== 'knight'
    // The ranged combat path aims from the actual horizontal grip, not the
    // actor feet. Cardinal N/S deliberately choose the screen-right grip.
    const grip = ranged ? getFiringOrigin(s.choice, forward.x < -0.5 ? -1 : 1) : { x: 0, y: 0 }
    const summonRange = mode === 'cycle' && s.heroId === 'spirit-summoner'
      ? BALANCE.heroes.specialEffects['spirit-summoner'].companionRange : 0
    // Keep the Summoner's real companion active but put the target just
    // outside its reach. Solve each standoff on the actual firing-grip ray,
    // so an unrelated wisp hit cannot masquerade as the pending basic cast.
    const points = summonRange
      ? [0, .11, -.11, .22, -.22, .31, -.31].flatMap(offset => {
        const ray = { x: Math.cos(angle + offset), y: Math.sin(angle + offset) }
        return ([1, -1] as const).flatMap(face => {
          const origin = getFiringOrigin(s.choice, face)
          const projection = origin.x * ray.x + origin.y * ray.y
          const squared = origin.x ** 2 + origin.y ** 2
          return [12, 19, 7, 23, 31, 36].flatMap(margin => {
            const distance = Math.sqrt((summonRange + margin) ** 2 - squared + projection ** 2) - projection
            const x = origin.x + ray.x * distance
            // Match the real attack's left/right grip decision, including N/S.
            return (x >= 0 ? 1 : -1) === face
              ? [{ x: hero.x + x, y: hero.y + origin.y + ray.y * distance }] : []
          })
        })
      })
      : (ranged ? mode !== 'basic' ? [96, 112, 80, 128] : [112, 128, 96, 144, 80] : [72, 86, 60, 98])
        .map(distance => ({ x: hero.x + grip.x + forward.x * distance, y: hero.y + grip.y + forward.y * distance }))
    // Prefer the original exact ray; sweep only within the same octant when a
    // long-standoff landing point is blocked by a real Battle obstacle.
    const point = points.find(candidate => {
      const p = resolveObstacleCollision(s.currentScene, candidate.x, candidate.y, summonRange ? 23 : 18)
      return (!summonRange || Math.hypot(candidate.x - hero.x, candidate.y - hero.y) < hero.range + 18) &&
        Math.hypot(p.x - candidate.x, p.y - candidate.y) < 0.01
    })
    if (!point) return false

    // Stage one genuine stationary training target and isolate the brief test.
    // Hit detection, projectile creation, damage, pose and Q remain game-owned.
    heroRigActionReview = null
    if (mode === 'cycle') heroRigDisposableActor = hero
    s.mobs = []; s.enemyShots = []; s.shots = []; s.swipes = []
    s.content.effects = s.content.effects.filter(effect => !effect.id.startsWith('combat-vfx:hero-'))
    factions?.reset()
    s.spawnT = Math.max(s.spawnT, 10)
    if (mode !== 'cycle') hero.inv = 0
    spawnMob(s, undefined, 0, { angle, type: 'slime', elite: false })
    const target = s.mobs[0]
    if (!target) return false
    target.x = point.x; target.y = point.y
    target.speed = 0; target.dmg = 0
    target.hp = target.max = Math.max(target.hp, hero.damage * 20)
    target.ai = { state: 'recover', timer: 5, attack: 'pounce', aimX: point.x, aimY: point.y, dirX: 0, dirY: 0, cycle: 0 }

    const before = s.damageDealt
    // The aim-prime is an ordinary attack, but its visual evidence and
    // projectile must not be mistaken for the next naturally released shot.
    const primes = mode === 'cycle' ? {
      fx: s.fx.slice(), numbers: s.numberFx.slice(), waves: s.impactWaves.slice(),
      lightning: s.lightningFx.slice(), content: s.content.effects.slice(),
      kick: s.cameraKick, kickAngle: s.cameraKickAngle, lastKickAt: s.lastCameraKickAt,
      targetHit: target.hit, targetStagger: target.stagger, targetKx: target.kx, targetKy: target.ky,
      visualHold: target.visualHold, visualPhase: target.visualPhase,
    } : undefined
    const primeHooks = primes ? { ...hooks, sfx: () => {}, contactSfx: undefined } : hooks
    attack(s, primeHooks, factions ?? undefined)
    if (hero.strike <= 0 || actionOctant(hero.aimAngle) !== direction) return false
    if (mode !== 'basic') {
      // In-flight priming shots do not belong to Q or the next real cycle.
      s.shots = []; s.swipes = []
    }
    if (primes) {
      s.fx = primes.fx; s.numberFx = primes.numbers; s.impactWaves = primes.waves
      s.lightningFx = primes.lightning; s.content.effects = primes.content
      s.cameraKick = primes.kick; s.cameraKickAngle = primes.kickAngle; s.lastCameraKickAt = primes.lastKickAt
      target.hit = primes.targetHit; target.stagger = primes.targetStagger
      target.kx = primes.targetKx; target.ky = primes.targetKy
      target.visualHold = primes.visualHold; target.visualPhase = primes.visualPhase
    }
    // Initialize the same full cooldown that step() sets after any real
    // attack. From here, only the game loop counts down and fires.
    hero.attack = mode === 'cycle' ? hero.delay * hallAttackDelay(s) : Math.max(hero.attack, 2)
    heroRigActionReview = { hero, target, mode, baselineDamage: mode === 'basic' ? before : s.damageDealt,
      ...(mode === 'cycle' ? { cycleShots: { ids: new WeakMap(), next: 0 } } : {}) }
    hud()
    return true
  }

  function livingStagedEnemyQa(kind: EnemyRigKind): Mob | FactionEnemy | undefined {
    if (!import.meta.env.DEV || !automaticBattleRigsQa() ||
        new URLSearchParams(window.location.search).get('es4RigCoverageQa') !== '1' ||
        !s.hero || s.mode !== 'play') return undefined
    const actor = stagedEnemyCoverageQa?.get(kind)
    if (!actor || actor.hp <= 0 || ('kind' in actor ? !factions?.runtime.enemies.includes(actor) : !s.mobs.includes(actor))) return undefined
    return actor
  }
  const enemyReaction = (actor: Mob | FactionEnemy) => Math.max(0, 'kind' in actor ? actor.hitTime ?? 0 : actor.hit)

  const testApi: TestApi = {
    get mode() { return s.mode },
    get enemies() { return s.mobs.length },
    get audio() { return audio.unlocked },
    get music() { return audio.musicOn },
    get time() { return s.time },
    level() { if (s.hero) addXp(s, s.hero.need, hooks) },
    prepareEvolution(id: EvolutionId) {
      if (!s.hero || s.mode !== 'play') return
      const evo = EVOLUTIONS.find(e => e.id === id)
      if (!evo) return
      for (const required of evo.requires) {
        s.hero.skills[required] = Math.max(3, s.hero.skills[required] ?? 0)
      }
      // Stable, visible targets for the capture harness; no game-rule changes.
      for (const [i, mob] of s.mobs.slice(0, 5).entries()) {
        mob.x = s.hero.x + 45 + i * 25
        mob.y = s.hero.y + (i % 2 ? 35 : -35)
        mob.speed = 0
        mob.dmg = 0
        mob.hp = mob.max = 3000
      }
      s.hero.attack = 1
      s.hero.hp = Math.min(s.hero.max, s.hero.hp)
      hud()
    },
    get hp() { return s.hero?.hp },
    previewLowHealth(percent: number) {
      const params = import.meta.env.DEV && typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search) : null
      if (params?.get('showcase') !== '1' || params.get('lowHpQa') !== '1' ||
          s.mode !== 'play' || !s.hero || !Number.isFinite(percent) || percent <= 0 || percent > 100) return
      s.hero.hp = s.hero.max * percent / 100
      s.hero.inv = Math.max(s.hero.inv, 20) // Keep automated real-canvas comparison stable.
      hud()
    },
    get active() { return s.hero != null },
    get sceneArtLoaded() { return !!art?.courtyard.complete && art.courtyard.naturalWidth > 0 },
    get animated() { return !!s.hero },
    get position() { return s.hero ? { x: s.hero.x, y: s.hero.y } : null },
    get velocity() { return s.hero ? { x: s.hero.vx, y: s.hero.vy } : null },
    get pose() { return actorPose(s.hero) },
    get heroVisualPose() { return import.meta.env.DEV && s.hero ? peekHeroVisualPose(s, s.hero) : undefined },
    get attackAnimation() { return !!s.hero && s.hero.strike > 0 },
    get vfxCount() { return s.impactWaves.length + s.lightningFx.length + s.swipes.length + s.fx.length },
    get frames() { return frameDrawn },
    get heroRigAction(): HeroRigActionSnapshot | null {
      if (!import.meta.env.DEV || !heroRigActionQaEnabled() || (s.mode !== 'play' && s.mode !== 'result')) return null
      const review = heroRigActionReview
      const hero = s.hero
      if (!review || !hero || review.hero !== hero) return null
      const active = heroSpecialization?.snapshot()
      // Do not sample the renderer here: that would update its pose history on
      // every browser poll. Observe actual strike/cast timing without writes.
      const specialElapsed = s.worldClock - (review.specialAt ?? -Infinity)
      const special = s.mode === 'play' && hero.hp > 0 && specialElapsed >= 0 && specialElapsed < 0.56
      const outcome = s.mode === 'result' && ui.runResult ? ui.runResult.victory ? 'victory' : 'defeat' : null
      const pose = special ? 'special' : hero.hp <= 0 ? 'death'
        : outcome === 'victory' ? 'victory' : hero.dash > 0 ? 'dash' : hero.inv > 0.45 ? 'hurt'
          : hero.strike > 0 ? s.choice === 'wizard' ? 'cast' : 'attack'
            : hero.moveAmount > 0.15 ? 'run' : 'idle'
      const striking = pose === 'attack' || pose === 'cast'
      const prep = review.mode === 'cycle' && (pose === 'idle' || pose === 'run')
        ? sampleHeroAttackPrep(hero.attack, hero.delay) : undefined
      const impactElapsed = review.impact ? s.worldClock - review.impact.at : 0
      const celebrationElapsed = review.victory?.at === undefined ? 0 : s.worldClock - review.victory.at
      const phase = special ? actionClamp(specialElapsed / 0.56)
        : striking ? actionClamp((1 - actionClamp(hero.strike / 0.29) - 0.10) / 0.90)
          : pose === 'hurt' ? actionClamp(1 - hero.inv / 0.8)
            : pose === 'death' ? actionClamp(impactElapsed / 0.8)
              : pose === 'victory' ? (Math.max(0, celebrationElapsed) / 1.2) % 1 : 0
      const direction = pose === 'run' && hero.vx * hero.vx + hero.vy * hero.vy > 1
        ? actionOctant(Math.atan2(hero.vy, hero.vx)) : actionOctant(hero.aimAngle)
      return {
        pose, direction, phase,
        actionStage: (special || striking) ? phase < 0.22 ? 'release' : 'recover' : prep?.stage ?? 'none',
        ...(prep && prep.stage !== 'none' ? { actionPhase: prep.phase } : {}),
        shots: s.shots.map(shot => {
          const { kind, x, y, vx, vy } = shot
          const trace = review.cycleShots
          let traceId = trace?.ids.get(shot)
          if (trace && traceId === undefined) { traceId = ++trace.next; trace.ids.set(shot, traceId) }
          return { kind, x, y, direction: actionOctant(Math.atan2(vy, vx)),
            ...(traceId === undefined ? {} : { traceId }) }
        }),
        swipes: s.swipes.map(({ a }) => ({ direction: actionOctant(a) })),
        specialEffects: s.content.effects.filter(effect => effect.id.startsWith('combat-vfx:hero-')).map(effect => effect.id),
        enemies: countLivingEnemies(s.mobs, factions?.runtime.enemies),
        damageDealt: s.damageDealt,
        damageDelta: s.damageDealt - review.baselineDamage,
        damageTakenDelta: review.impact ? s.damageTaken - review.impact.baselineDamageTaken : 0,
        impactDirection: review.impact?.direction ?? null,
        impactActive: !!review.impact && !!sampleHeroImpact(hero, s.worldClock),
        outcome,
        bossDefeated: s.bossDefeated,
        resultKills: outcome ? ui.runResult?.kills ?? null : null,
        victoryEffectActive: s.content.effects.some(effect => effect.id === 'combat-vfx:victory-finish'),
        targetHp: review.target.hp,
        specialCooldown: active?.cooldown ?? 0,
        barrier: active?.barrier ?? 0,
        stealth: active?.stealth ?? 0,
        companions: active?.companions.slice() ?? [],
      }
    },
    get pixiVfx() { return pixiVfx?.stats() },
    get scene() { return currentSceneInfo(s).name },
    get bossPreview() {
      const boss = bosses?.snapshot(s)
      return { id: boss?.id ?? null, phase: boss?.phase ?? null }
    },
    get bossAttackPreview() {
      const snapshot = bosses?.snapshot(s)
      return {
        id: snapshot?.telegraphs.find(warning => warning.stage === 'warning')?.attackId ?? null,
        activeImpacts: snapshot?.impacts?.length ?? 0,
      }
    },
    previewBiome(index: number) {
      if (window.location.search.indexOf('showcase=1') < 0 || s.mode !== 'play' ||
          !s.hero || !Number.isInteger(index) || index < 0 || index > 3) return
      s.hero.x = 0; s.hero.y = 0; s.hero.hp = s.hero.max; s.hero.inv = 0; s.hero.need = 99999
      s.hero.attack = 0.45
      s.cam.x = 0; s.cam.y = 0
      s.time = index * SCENE_SECONDS + 2
      s.worldClock = s.time
      s.spawnT = 999; s.bossSpawned = true
      s.mobs = []; s.shots = []; s.enemyShots = []; s.stars = []; s.fx = []
      setScene(s, index, false, hooks)
      s.nextEventAt = Infinity
      for (let i = 0; i < 8; i++) spawnMob(s)
      trySpawnEvent(s, index % 2 ? 'shrine' : 'chest')
      hud()
    },
    prepareHeroActiveVideo(scene = 'combat') {
      const hero = s.hero
      if (!import.meta.env.DEV || typeof window === 'undefined' ||
          new URLSearchParams(window.location.search).get('heroActiveVideoQa') !== '1' ||
          s.mode !== 'play' || !hero || !heroSpecialization || heroSpecialization.snapshot().cooldown > 0 ||
          (scene === 'movement' && !heroRigActionQaEnabled())) return false
      s.mobs = []; s.enemyShots = []; factions?.reset()
      s.spawnT = 10
      // Isolate the locomotion camera from automatic aim after releasing
      // input. Keyboard/joystick, speed, collision and facing remain live.
      if (scene === 'movement') return true
      // Place real mobs close enough to demonstrate each actual ability. No artificial VFX,
      // alternate damage routine, immunity or cooldown bypass. Only the capture setup differs.
      hero.hp = hero.max
      hero.inv = 0
      hero.attack = 1.2
      // Prevent the evidence-only encounter from opening an upgrade dialog mid-cast.
      // XP, damage, enemy death and audio still use their actual runtime paths.
      hero.need = Math.max(hero.need, 10000)
      for (let i = 0; i < 8; i++) {
        spawnMob(s)
        const target = s.mobs[s.mobs.length - 1]
        if (!target) return false
        const angle = i * Math.PI / 4 + .18
        const radius = s.heroId === 'ranger' ? 155 + (i % 3) * 42 : 83 + (i % 3) * 28
        target.x = hero.x + Math.cos(angle) * radius
        target.y = hero.y + Math.sin(angle) * radius
      }
      hud()
      return s.mobs.length === 8
    },
    prepareHeroRigAction(direction, mode) {
      return (mode === 'basic' || mode === 'special') && stageHeroRigAction(direction, mode)
    },
    prepareHeroRigAttackCycle(direction) {
      return stageHeroRigAction(direction, 'cycle')
    },
    prepareHeroRigImpact(direction, mode) {
      if (!import.meta.env.DEV || !heroRigActionQaEnabled() || s.mode !== 'play' || ui.worldEventChoice || ui.settingsOpen ||
          !Number.isInteger(direction) || direction < 0 || direction > 7 || (mode !== 'hurt' && mode !== 'death')) return false
      const review = heroRigActionReview
      const hero = s.hero
      if (!review || !hero || review.hero !== hero || !s.mobs.includes(review.target) || review.target.hp <= 0 ||
          hero.hp <= 0 || hero.inv > 0 || hero.dash > 0 || hero.strike > 0 || hero.moveAmount > 0.15 ||
          actionOctant(hero.aimAngle) !== direction) return false

      // The original QA target now lands one hit from the exact facing. Do
      // not bypass invulnerability/mitigation or set HP, pose, or outcome.
      const angle = direction * Math.PI / 4
      const point = [72, 88, 56].map(distance => ({
        x: hero.x + Math.cos(angle) * distance, y: hero.y + Math.sin(angle) * distance,
      })).find(candidate => {
        const p = resolveObstacleCollision(s.currentScene, candidate.x, candidate.y, 18)
        return Math.hypot(p.x - candidate.x, p.y - candidate.y) < 0.01
      })
      if (!point) return false
      review.target.x = point.x
      review.target.y = point.y
      const baselineDamageTaken = s.damageTaken
      const at = s.worldClock
      const amount = mode === 'hurt' ? Math.min(24, hero.hp * 0.15) : hero.hp * 16
      let impact: ReturnType<typeof sampleHeroImpact>
      damageHero(s, amount, {
        ...hooks,
        afterDamage(taken, source, factionSource) {
          // The normal defeat screen deliberately clears recoil. Observe it
          // before the canonical damage routine delivers its real end event.
          impact = sampleHeroImpact(hero, at)
          hooks.afterDamage?.(taken, source, factionSource)
        },
      }, review.target)
      if (!impact || s.damageTaken <= baselineDamageTaken) return false
      review.impact = { at, baselineDamageTaken, direction: actionOctant(impact.angle) }
      if (s.mode === 'play') hud()
      return mode === 'hurt' ? hero.hp > 0 : hero.hp <= 0 && ui.runResult?.victory === false
    },
    prepareHeroRigVictory(direction) {
      if (!import.meta.env.DEV || !heroRigActionQaEnabled() || s.mode !== 'play' || s.runMode !== 'quick' ||
          objectiveRuntime || walletAccount || ui.worldEventChoice || ui.settingsOpen ||
          s.bossSpawned || s.bossDefeated || s.mobs.some(mob => mob.type === 'boss') ||
          !Number.isInteger(direction) || direction < 0 || direction > 7) return false
      const hero = s.hero
      const review = heroRigActionReview
      if (!hero || !review || review.hero !== hero || review.victory || hero.hp <= 0 || hero.inv > 0 ||
          hero.dash > 0 || hero.strike > 0 || hero.moveAmount > 0.15 || actionOctant(hero.aimAngle) !== direction) return false

      // Stage only the elapsed Quick-run limit and target. The regular spawner
      // must mark a genuine boss, combat must kill it, and the next ordinary
      // step must satisfy the original victory rules.
      const time = Math.max(s.time, MODES.quick.duration ?? 0, BALANCE.world.duration)
      const scene = sceneIndexAt(time)
      const angle = direction * Math.PI / 4
      const forward = { x: Math.cos(angle), y: Math.sin(angle) }
      const grip = s.choice === 'knight' ? { x: 0, y: 0 } : getFiringOrigin(s.choice, forward.x < -0.5 ? -1 : 1)
      const safeHero = resolveObstacleCollision(scene, hero.x, hero.y, 17)
      if (Math.hypot(safeHero.x - hero.x, safeHero.y - hero.y) >= 0.01) return false
      const point = [86, 100, 112, 74, 128].map(distance => ({
        x: hero.x + grip.x + forward.x * distance, y: hero.y + grip.y + forward.y * distance,
      })).find(candidate => {
        const safe = resolveObstacleCollision(scene, candidate.x, candidate.y, 48 * 0.65)
        return Math.hypot(candidate.x - hero.x, candidate.y - hero.y) < hero.range + 48 &&
          Math.hypot(safe.x - candidate.x, safe.y - candidate.y) < 0.01
      })
      if (!point) return false

      heroRigDisposableActor = hero
      review.victory = {}
      review.mode = 'basic'
      review.baselineDamage = s.damageDealt
      s.time = time
      if (scene !== s.currentScene) setScene(s, scene, false, hooks)
      s.mobs = []; s.enemyShots = []; s.shots = []; s.swipes = []
      factions?.reset()
      s.spawnT = Math.max(s.spawnT, 10)
      hero.need = Math.max(hero.need, 10000)
      tickSpawning(s, 0, hooks, bossAdapter?.spawn, factions?.runtime.enemies.length ?? 0, factions ?? undefined)
      const boss = s.mobs.find(mob => mob.type === 'boss' && mob.hp > 0)
      if (!boss || !s.bossSpawned) return false
      review.target = boss
      boss.x = point.x
      boss.y = point.y
      boss.speed = 0
      boss.hp = Math.min(boss.hp, 1)
      hero.attack = Math.max(hero.attack, 2)
      attack(s, hooks, factions ?? undefined)
      return hero.strike > 0 && actionOctant(hero.aimAngle) === direction
    },
    prepareHeroArtEastAttack() {
      const hero = s.hero
      if (!import.meta.env.DEV || typeof window === 'undefined' ||
          new URLSearchParams(window.location.search).get('es2HeroArtQA') !== '1' ||
          s.mode !== 'play' || !hero || !isSpecializationId(s.heroId)) return false
      // Isolate a real target in this explicit QA scenario. No fabricated pose,
      // altered skill implementation, production cheat, or renderer override.
      s.mobs = []
      s.enemyShots = []
      factions?.reset()
      s.spawnT = 999
      spawnMob(s)
      const target = s.mobs[0]
      if (!target) return false
      // Ranged aim starts at the real weapon grip, not at ground contact.
      const grip = s.choice === 'knight' ? { x: 0, y: 0 } : getFiringOrigin(s.choice, 1)
      target.x = hero.x + Math.min(140, Math.max(64, hero.range * 0.75))
      target.y = hero.y + grip.y
      target.speed = 0
      hero.attack = 2
      hero.inv = 0
      attack(s, hooks, factions ?? undefined)
      return hero.strike > 0 && Math.abs(hero.aimAngle) < Math.PI / 8
    },
    forceAttack() {
      const hero = s.hero
      if (!hero) return
      hero.strike = 0.29
      s.swipes.push({ x: hero.x, y: hero.y, a: 0, life: 0.29, max: 0.29, r: 75 })
      impact(s, hero.x + 80, hero.y, 45)
    },
    captureBossPhase(phase: 2 | 3) {
      if (!import.meta.env.DEV || typeof window === 'undefined' || !s.hero || s.mode !== 'play' || !bosses) return false
      const params = new URLSearchParams(window.location.search)
      if (params.get('showcase') !== '1' || params.get('bossPhaseVideoQa') !== '1' || (phase !== 2 && phase !== 3)) return false
      const boss = s.mobs.find(m => m.type === 'boss' && m.hp > 0 && m.bossArtId === params.get('es2BossArtQa'))
      if (!boss || boss.bossPhase !== phase - 1) return false
      s.hero.inv = Math.max(s.hero.inv, 120)
      s.hero.attack = 10000
      s.hero.need = Math.max(s.hero.need, 10000)
      boss.hp = boss.max * (phase === 2 ? .60 : .25)
      // Same actor, existing controller and normal encounter event/audio/render path.
      bosses.tick(s, 1 / 60, hooks)
      hud()
      return boss.bossPhase === phase
    },
    captureBossRigHurtQa(id, phase) {
      const boss = bossRigCombatActorQa
      if (!bossRigHurtQaEnabled() || !bosses || s.mode !== 'play' || !s.hero || !boss ||
          boss.bossArtId !== id || boss.bossPhase !== phase ||
          !s.mobs.includes(boss) || boss.hit > 0) return null
      const state = bosses.snapshot(s)
      const pose = state.bodyMotion?.pose
      const neutralRecovery = pose === 'recover' && !state.bodyMotion?.attackId
      // Titan P2 chains attack and recovery without an idle window. Test its
      // normal poise break after release instead of interrupting a windup.
      const breakPoise = id === 'infernal-titan' && phase === 2
      if (state.id !== id || state.phase !== phase ||
          (breakPoise ? pose !== 'attack' : pose !== 'idle' && pose !== 'move' && !neutralRecovery) ||
          boss.hp <= boss.max * (phase === 1 ? .70 : phase === 3 ? .10 : breakPoise ? .48 : .37)) return null
      const before = boss.hp
      const damage = boss.max * (breakPoise ? BALANCE.bosses.poiseDamageFraction + .005 : .005)
      // Exercise real hit-stop, stagger, damage and encounter events without crossing a phase.
      hit(s, boss, damage, hooks)
      return boss.hp > 0 && boss.hp < before
        ? { before, after: boss.hp, poiseBreak: (boss.weaknessRemaining ?? 0) > 0 } : null
    },
    captureBossRigDeathQa(id, phase) {
      const boss = bossRigCombatActorQa
      if (!bossRigDeathQaEnabled() || !bosses || s.mode !== 'play' || !s.hero ||
          !boss || boss.bossArtId !== id || boss.bossPhase !== phase ||
          !s.mobs.includes(boss) || boss.hp <= 0) return false
      // Isolate the short capture from the XP selection dialog on narrow screens
      // without preventing the ordinary XP reward or changing the combat path.
      s.hero.need = Math.max(s.hero.need, 10000)
      // Use the real kill path so rewards, shot cleanup and timers are exercised.
      hit(s, boss, Math.max(boss.max, boss.hp) * 10, hooks)
      return boss.hp === 0
    },
    get bossRigDeathQa() {
      const boss = bossRigCombatActorQa
      if (!bossRigDeathQaEnabled() || !boss?.bossArtId || !boss.bossPhase || !bosses) return null
      const state = bosses.snapshot(s)
      const total = boss.deathVisualTotal ?? .7
      return { id: boss.bossArtId, phase: boss.bossPhase, defeated: boss.hp <= 0,
        visualActive: s.fallenMobs.includes(boss) && (boss.deathVisual ?? 0) > 0,
        telegraphs: state.id === boss.bossArtId ? state.telegraphs.length : 0,
        projectiles: state.id === boss.bossArtId ? state.projectiles.length : 0,
        progress: boss.hp > 0 ? 0 : 1 - (boss.deathVisual ?? 0) / total }
    },
    stageBattleRigCoverageQa(only) {
      const hero = s.hero
      if (!import.meta.env.DEV || !automaticBattleRigsQa() ||
          new URLSearchParams(window.location.search).get('es4RigCoverageQa') !== '1' || !hero || s.mode !== 'play' || !factions) return false
      const ordinary = ['slime', 'bat', 'goblin', 'golem', 'warlock'] as const
      if (only && !ordinary.some(type=>type===only) && !Object.hasOwn(ENEMY_DEFINITIONS,only)) return false
      // Browser fixture only: normal spawn factories and the normal render
      // loop. A single named mob permits unobstructed pose capture.
      hero.inv = 30
      hero.attack = 10000
      s.spawnT = 10000
      s.mobs = []
      s.fallenMobs = []
      s.enemyShots = []
      factions.reset()
      stagedEnemyCoverageQa = undefined
      const actors = new Map<EnemyRigKind, Mob | FactionEnemy>()
      let count = 0
      for (const type of ordinary) {
        if (only && type !== only) continue
        const length = s.mobs.length
        for (let attempt = 0; attempt < 4 && s.mobs.length === length; attempt++)
          spawnMob(s, undefined, 0, { type, elite: false, angle: attempt * Math.PI / 2 }, 'opening')
        if (s.mobs.length === length) return false
        const enemy = s.mobs.at(-1)!
        actors.set(type, enemy)
        enemy.x = hero.x + (only ? 135 : (count++ - 2) * 56)
        enemy.y = hero.y + (only ? 52 : 100)
      }
      for (const [i, kind] of (Object.keys(ENEMY_DEFINITIONS) as FactionKind[]).entries()) {
        if (only && kind !== only) continue
        const enemy = factions.spawn(s, kind, hero.x + (only ? 135 : (i % 5 - 2) * 56),
          hero.y + (only ? 52 : -80 - Math.floor(i / 5) * 74))
        if (!enemy) return false
        actors.set(kind, enemy)
      }
      stagedEnemyCoverageQa = actors
      return true
    },
    enemyRigHitStateQa(kind) {
      const actor = livingStagedEnemyQa(kind)
      return actor ? { hp: actor.hp, reaction: enemyReaction(actor), x: actor.x, y: actor.y } : null
    },
    captureEnemyRigHitQa(kind) {
      const hero = s.hero
      const actor = livingStagedEnemyQa(kind)
      if (!hero || !actor || enemyReaction(actor) > 0) return null
      const before = actor.hp
      const damage = Math.min(actor.max * .08, actor.hp * .05)
      if ('kind' in actor) factions?.hitFaction(s, actor, damage, hero.x, hero.y, hooks)
      else hit(s, actor, damage, hooks)
      return actor.hp > 0 && actor.hp < before ? { before, after: actor.hp } : null
    },
    captureEnemyRigDeathQa(kind) {
      const hero = s.hero
      const actor = livingStagedEnemyQa(kind)
      if (!hero || !actor) return false
      hero.need = Math.max(hero.need, 10000)
      const damage = Math.max(actor.hp, actor.max) * 10
      if ('kind' in actor) factions?.hitFaction(s, actor, damage, hero.x, hero.y, hooks)
      else hit(s, actor, damage, hooks)
      return actor.hp <= 0
    },
    get bossRigAutoQa() { return automaticBattleRigsQa() },
    get battleRigQa() {
      return automaticBattleRigsQa() && s.mode === 'play'
        ? { hero: heroRigPaintFrame === frameDrawn, enemies: { ...enemyRigQa?.painted } } : null
    },
    get bossRigWideQa() { return import.meta.env.DEV && bossRigQaEnabled() && bossRigFramingModeQa === 'fit' },
    setBossRigWideQa(wide) {
      if (!import.meta.env.DEV || !bossRigQaEnabled()) return false
      bossRigFramingModeQa = wide ? 'fit' : undefined
      bossRigQaFrame = null
      return true
    },
    get bossRigQa() { return bossRigQaEnabled() && bossRigQaFrame?.frame === frameDrawn ? bossRigQaFrame : null },
    stageBossRigQa(id, phase) {
      if (!bossRigQaEnabled() || !bosses || !Object.hasOwn(BOSS_DEFINITIONS, id)) return false
      const boss = stageShowcaseBoss(phase, id)
      if (boss?.bossArtId !== id || boss.bossPhase !== phase) return false
      if (bossRigDeathQaEnabled() || bossRigHurtQaEnabled()) bossRigCombatActorQa = boss
      if (phase === 2 && supportsBossP2ArtQa(id) && bossP2ArtQaEnabled()) bossP2ArtActorQa = boss
      return true
    },
    stageBossRigCandidateQa(id, phase) {
      if (!bossRigQaEnabled() || !bosses) return false
      const material = phase === 2 && supportsBossP2ArtQa(id)
      const candidate = bossRigCandidateIdFor(id, phase)
      const titan = phase === 2 && id === 'infernal-titan'
      if (!material && !candidate && !titan) return false
      const boss = stageShowcaseBoss(phase, id)
      if (!boss || boss.bossArtId !== id || boss.bossPhase !== phase) return false
      if (material) bossP2ArtActorQa = boss
      if (titan) bossP2TitanActorQa = boss
      if (candidate) bossRigCandidateQa = { id: candidate, boss }
      if (bossRigDeathQaEnabled() || bossRigHurtQaEnabled()) bossRigCombatActorQa = boss
      return true
    },
    showcaseBoss(phase = 1) {
      // Only explicit Vite DEV art QA may select a specific real encounter.
      // Production gameplay and the original generic showcase remain unchanged.
      const params = import.meta.env.DEV && typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search) : null
      const requested = params?.get('showcase') === '1' ? params.get('es2BossArtQa') : null
      const qaBossId = requested && Object.hasOwn(BOSS_DEFINITIONS, requested)
        ? requested as BossId : null
      stageShowcaseBoss(phase, qaBossId)
    },
  }

  function stageShowcaseBoss(phase: 1 | 2 | 3, qaBossId: BossId | null): Mob | undefined {
    const hero = s.hero
    if (!hero || s.mode !== 'play' || ![1, 2, 3].includes(phase)) return
    bossRigCandidateQa = null
    bossRigQaFrame = null
    bossP2ArtActorQa = undefined
    bossP2TitanActorQa = undefined
    bossRigCombatActorQa = undefined
    bossRigFramedActorQa = undefined
    // The default camera follows the hero. Place QA actors inside the real
    // 236px visual bounds, including short landscape viewports.
    const bossOffsetX = qaBossId ? Math.min(165, s.W * 0.16) : 165
    const bossOffsetY = qaBossId && s.H < 500 ? Math.round(s.H * 0.4) : -8
    if (qaBossId) bosses?.reset(s)
    s.mobs = []
    s.enemyShots = []
    s.time = 96
    s.spawnT = 10000
    s.bossSpawned = true
    hero.inv = 120
    hero.attack = 10000
    if (qaBossId && bosses)
      bosses.spawn(s, qaBossId, { x: hero.x + bossOffsetX, y: hero.y + bossOffsetY }, hooks)
    else spawnMob(s, 'boss')
    const boss = s.mobs.find(e => e.type === 'boss')
    if (!boss) return
    boss.x = hero.x + bossOffsetX
    boss.y = hero.y + bossOffsetY
    boss.hp = boss.max * (phase === 1 ? 1 : phase === 2 ? 0.56 : 0.25)
    if (qaBossId && phase > 1) bosses?.tick(s, 1 / 60, hooks)
    s.cam.x = hero.x
    s.cam.y = hero.y
    if (import.meta.env.DEV && qaBossId) bossRigFramedActorQa = boss
    return boss
  }

  function listen(win: Window = window): () => void {
    const doc = win.document
    // Unlocking removes the audio button and can move adjacent lobby header controls.
    // Wait for their completed native clicks before changing the layout.
    const deferMenuHeaderWake = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false
      const button = target.closest('button')
      return !!button && (button.hasAttribute('data-es2-audio-unlock') ||
        !!button.closest('.es2-top-actions')?.querySelector('[data-es2-audio-unlock]'))
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (ui.settingsOpen) {
        if (e.code === 'Escape') { e.preventDefault(); closeSettings() }
        return
      }
      if ((e.code === 'Enter' || e.code === 'Space') && deferMenuHeaderWake(e.target)) return
      if (((s.mode === 'menu' || s.mode === 'result') && (audio.musicOn || audio.sfxOn)) || s.mode === 'play') wakeAudio()
      if (s.mode === 'play' && PREVENT_DEFAULT_KEYS.includes(e.code)) e.preventDefault()
      if (s.mode === 'play') keys[e.code] = true
      if (e.repeat) return
      if (e.code === 'Space' && s.mode === 'play') heroDash(s, hooks)
      if (e.code === 'KeyP' || e.code === 'Escape') togglePause()
      const n = upgradeKeyIndex(e.code)
      if (s.mode === 'level' && ui.specialChoice) {
        const choice = ui.specialChoice.items[n]
        if (choice) chooseTreasure(choice.id)
      } else {
        const pick = ui.upgrades[n]
        if (s.mode === 'level' && pick) chooseUpgrade(pick.id)
      }
    }
    // Choice dialogs intercept bubbling keydown. Track movement in capture so
    // a held or newly pressed direction resumes after the frozen reward screen.
    const onMovementKeyDown = (e: KeyboardEvent): void => {
      if (s.mode !== 'level' || ui.settingsOpen) return
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(e.code))
        keys[e.code] = true
    }
    const onKeyUp = (e: KeyboardEvent): void => { keys[e.code] = false }
    const onBlur = (): void => {
      // Release held controls without changing the player's pause state.
      keys = {}
      stick = { x: 0, y: 0 }
    }
    const onVisibility = (): void => {
      if (doc.hidden) {
        onBlur()
        if (es2Audio) es2Audio.interrupt()
        else audio.interrupt()
      }
    }
    const onPageHide = (): void => {
      onBlur()
      if (es2Audio) es2Audio.interrupt()
      else audio.interrupt()
    }
    // Mouse activation begins at pointerdown; touch/pen activation occurs on
    // pointerup. Starting resume on touch-down can leave a restricted promise
    // pending before the browser has granted transient user activation.
    const onPointerDown = (e: PointerEvent): void => {
      if (e.pointerType !== 'touch' && e.pointerType !== 'pen' && !deferMenuHeaderWake(e.target)) wakeAudio()
    }
    const onPointerUp = (e: PointerEvent): void => {
      if ((e.pointerType === 'touch' || e.pointerType === 'pen') && !deferMenuHeaderWake(e.target)) wakeAudio()
    }
    // Click covers touch, mouse and keyboard activation, including teleported dialogs.
    // Explicitly managed controls already play their semantic cue in the engine.
    const onUiClick = (e: MouseEvent): void => {
      if (!(e.target instanceof Element)) return
      const control = e.target.closest<HTMLElement>('button, [role="option"]')
      if (!control || (control instanceof HTMLButtonElement && control.disabled) ||
          control.getAttribute('aria-disabled') === 'true') return
      const cue = control.dataset.uiSfx
      if (cue === 'silent') return
      // A context can exist but still be suspended. A completed click is a
      // second trusted recovery opportunity, including managed and keyboard UI.
      wakeAudio()
      if (cue === 'managed') return
      if (cue === 'hall-inspect') audio.playSfx('select', 1)
      else audio.playSfx(cue === 'select' || cue === 'scene' || cue === 'pause' ? cue : 'ui')
    }
    const onPointerOver = (e: PointerEvent): void => {
      if (e.pointerType !== 'mouse' || !(e.target instanceof Element)) return
      const button = e.target.closest<HTMLButtonElement>('button:not(:disabled)')
      if (!button || button.dataset.uiSfx === 'silent' ||
          (e.relatedTarget instanceof Node && button.contains(e.relatedTarget))) return
      if (button.closest('.hall-growth')) audio.playSfx('hover', 1)
      else audio.playSfx('hover')
    }
    win.addEventListener('keydown', onKeyDown)
    win.addEventListener('keydown', onMovementKeyDown, true)
    win.addEventListener('keyup', onKeyUp, true)
    win.addEventListener('blur', onBlur)
    win.addEventListener('pagehide', onPageHide)
    doc.addEventListener('visibilitychange', onVisibility)
    doc.addEventListener('pointerdown', onPointerDown, true)
    doc.addEventListener('pointerup', onPointerUp, true)
    doc.addEventListener('click', onUiClick, true)
    doc.addEventListener('pointerover', onPointerOver)
    return () => {
      win.removeEventListener('keydown', onKeyDown)
      win.removeEventListener('keydown', onMovementKeyDown, true)
      win.removeEventListener('keyup', onKeyUp, true)
      win.removeEventListener('blur', onBlur)
      win.removeEventListener('pagehide', onPageHide)
      doc.removeEventListener('visibilitychange', onVisibility)
      doc.removeEventListener('pointerdown', onPointerDown, true)
      doc.removeEventListener('pointerup', onPointerUp, true)
      doc.removeEventListener('click', onUiClick, true)
      doc.removeEventListener('pointerover', onPointerOver)
    }
  }

  function mount(canvas: HTMLCanvasElement, minimap: HTMLCanvasElement | null): () => void {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('2D canvas context unavailable')
    const mini = minimap?.getContext('2d') ?? null
    art = loadArtwork()
    const assets: RenderAssets = createRenderAssets(art, undefined, false)
    assets.pixiVfx = pixiVfx = createPixiVfxBridge()
    if (import.meta.env.DEV && bossRigQaEnabled()) {
      const auto = automaticBattleRigsQa()
      if (auto) assets.autoRigQa = { transform: new WeakMap(), reportHero: () => { heroRigPaintFrame = frameDrawn } }
      const framing = new URLSearchParams(window.location.search).get('es4BossFramingQa')
      bossRigFramingModeQa = framing === 'fit' || framing === 'center' || framing === 'original' ? framing : undefined
      assets.bossRigFramingQa = () => {
        const mode = bossRigFramingModeQa
        const actor = bossRigFramedActorQa
        if (!mode || !actor || s.mode === 'menu' || s.mode === 'result' ||
            !(s.mobs.includes(actor) || s.fallenMobs.includes(actor))) return
        return { actor, offsetX: mode === 'original' ? 0 : -Math.min(165, s.W * .16),
          // A fixed wide inspection lens, never per-pose zoom. Simulation
          // and the ordinary camera still use the real viewport.
          zoom: mode === 'fit' ? Math.min(1, s.W / 680) : 1 }
      }
      if (new URLSearchParams(window.location.search).get('es4BossEntryRigQa') === '1') {
        assets.bossRigEntryTransitionQa = new WeakMap()
        assets.bossP2MaterialEntryQa = bossP2ArtQaEnabled()
      }
      if (new URLSearchParams(window.location.search).get('es4BossTransformQa') === '1') assets.bossRigFinalTransitionQa = new WeakMap()
      if (auto || bossRigDeathQaEnabled()) {
        assets.bossRigDeathQa = boss => auto || (bossRigCombatActorQa === boss && bossRigDeathQaEnabled())
        const params = new URLSearchParams(window.location.search)
        const early = auto || params.get('es4BossEarlyDefeatRigQa') === '1'
        const final = auto || params.get('es4BossDefeatRigQa') === '1'
        if (early || final) assets.bossRigDefeatQa = { early, final, lastPaint: new WeakMap(), choice: new WeakMap() }
      }
      assets.bossP2ArtQa = boss => bossP2ArtActorQa === boss && bossRigQaEnabled()
      assets.bossP2TitanQa = boss => bossP2TitanActorQa === boss && bossRigQaEnabled()
      assets.bossRigQa = frame => { bossRigQaFrame = { ...frame, frame: frameDrawn } }
      assets.bossRigCandidateQa = boss => bossRigCandidateQa?.boss === boss && bossRigQaEnabled()
        ? bossRigCandidateQa.id : undefined
    }
    let unmounted = false
    if (import.meta.env.DEV && automaticBattleRigsQa()) {
      void import('./render/enemy-skeleton-review').then(({ createEnemyRigReview }) => {
        if (!unmounted) assets.enemyRigQa = enemyRigQa = createEnemyRigReview()
      }).catch(error => console.warn('Enemy rig review unavailable', error))
    }
    if (import.meta.env.DEV && bossRigQaEnabled() && (automaticBattleRigsQa() || directionalAnimationsEnabled())) {
      void import('./render/hero-skeleton-review').then(({ createHeroSkeletonReview }) => {
        if (!unmounted) assets.heroSkeleton = createHeroSkeletonReview()
      }).catch(error => console.warn('Hero rig review unavailable', error))
    } else if (import.meta.env.PROD && directionalAnimationsEnabled() &&
        import.meta.env.VITE_ES4_APPROVED_NATIVE_HERO_RIGS === '1') {
      // A separate, default-off release gate. The approved module never
      // imports review assets: if its explicit catalog is empty, keep the
      // same Battle sprite path instead of falling through to DEV assets.
      void import('./render/hero-skeleton-approved').then(({ createApprovedHeroSkeleton }) => {
        if (unmounted) return
        const approved = createApprovedHeroSkeleton()
        if (approved) assets.heroSkeleton = approved
      }).catch(error => console.warn('Approved hero rig unavailable', error))
    }
    const bossArtQaId = import.meta.env.DEV && typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('es2BossArtQa') : null
    assets.productionWorld = loadWorldRuntimeImages(
      undefined, bossArtQaId && Object.hasOwn(BOSS_DEFINITIONS, bossArtQaId) ? bossArtQaId as BossId : undefined,
      import.meta.env.DEV && typeof window !== 'undefined'
        ? (new URLSearchParams(window.location.search).get('es2BossMotionQa') === '3' ? 'native'
          : new URLSearchParams(window.location.search).get('es2BossMotionQa') === '2' ? 'sheet'
          : new URLSearchParams(window.location.search).get('es2BossMotionQa') === '1')
        : false,
    )
    if (factions) assets.factions = factions
    let warmed = false
    warmBattleRenderer = () => {
      if (warmed) return
      warmed = true
      preloadCombatArt()
      assets.productionHeroes = loadProductionHeroes()
      if (factions) {
        assets.factionArtwork = loadProductionFactionArt()
        if (import.meta.env.DEV && automaticBattleRigsQa()) {
          const factionArtwork = assets.factionArtwork
          void import('./render/es2/faction-living-review').then(({ armFactionLivingReviewRequests }) => {
            if (!unmounted) factionLivingReviewControls = armFactionLivingReviewRequests(factionArtwork)
          }).catch(error => console.warn('Faction living art review unavailable', error))
        }
        if (import.meta.env.DEV && (automaticBattleRigsQa() || (typeof window !== 'undefined' &&
            new URLSearchParams(window.location.search).get('es3FactionDeathQa') === '1'))) {
          void loadFactionDeathReviewArt(assets.factionArtwork).catch(error => console.warn('Faction death review unavailable', error))
        }
      }
    }
    if (s.hero) warmBattleRenderer()
    if (contentRegistry.packs.some(pack => pack.effects?.length)) assets.content = contentRegistry
    if (bosses) assets.bosses = bosses
    assets.cameraShakeEnabled = () => ui.cameraShake
    assets.heroHpBarEnabled = () => ui.heroHpBar
    assets.heroXpBarEnabled = () => ui.heroXpBar
    assets.presentation = () => presentationPolicy
    let dpr = 1
    let last = 0
    let raf = 0
    const resize = (): void => {
      s.W = innerWidth
      s.H = innerHeight
      dpr = Math.min(devicePixelRatio || 1, presentationPolicy?.pixelRatioCap ?? 1.5)
      const width = Math.round(s.W * dpr)
      const height = Math.round(s.H * dpr)
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const frame = (t: number): void => {
      const dt = last ? Math.min((t - last) / 1000, MAX_BATTLE_FRAME_STEP) : 0
      last = t
      advance(dt)
      // The ES2 lobby/Hall has an opaque fullscreen background. Never paint
      // an invisible battlefield there; audio and the existing rAF stay live.
      if (s.mode !== 'menu') {
        frameDrawn++
        drawFrame(ctx, s, dpr, assets)
        if (s.hero && mini && frameDrawn % 7 === 0) drawMiniMap(mini, s, assets)
      }
      if (es2Audio && adaptiveScoreActive) es2Audio.tick(s.mode)
      else audio.tick(s.mode)
      raf = requestAnimationFrame(frame)
    }
    resizeRenderer = resize
    addEventListener('resize', resize)
    resize()
    const unlisten = listen()
    window.__test = testApi
    raf = requestAnimationFrame(frame)
    return () => {
      unmounted = true
      cancelAnimationFrame(raf)
      assets.heroSkeleton?.clear()
      assets.pixiVfx?.dispose()
      if (pixiVfx === assets.pixiVfx) pixiVfx = undefined
      resizeRenderer = () => {}
      warmBattleRenderer = () => {}
      removeEventListener('resize', resize)
      unlisten()
      bossRigQaFrame = null
      enemyRigQa = undefined
      factionLivingReviewControls?.dispose()
      factionLivingReviewControls = undefined
      stagedEnemyCoverageQa = undefined
      heroRigPaintFrame = -1
      bossRigCandidateQa = null
      bossP2ArtActorQa = undefined
      bossP2TitanActorQa = undefined
      bossRigCombatActorQa = undefined
      bossRigFramedActorQa = undefined
      bossRigFramingModeQa = undefined
      delete window.__test
      es2Audio?.dispose()
      audio.dispose()
    }
  }

  const devShowcase = (): boolean => import.meta.env.DEV && typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('content-showcase') === '1'

  return {
    ...(buildLab ? { buildLab: {
      configureHall(progress: HallProgress) {
        if (s.mode !== 'menu' || ui.settingsOpen) return false
        const saved = metaStore?.get().state
        if (!saved || saved.version !== 4 || saved.cloudWallet || !validHall(progress, saved)) return false
        labHall = cloneHall(progress)
        return true
      },
      upgrade(id: AbilityId) {
        if (s.mode !== 'play' || !s.hero || ui.settingsOpen) return false
        const ok = applyUpgrade(s, id, hooks, contentRegistry)
        if (ok) hud()
        return ok
      },
      spawnTarget(type: Exclude<import('./types').MobType, 'boss'> | FactionKind | BossId) {
        if (s.mode !== 'play' || !s.hero || ui.settingsOpen) return false
        if (['slime', 'bat', 'goblin', 'golem', 'warlock'].includes(type))
          return !!spawnMob(s, undefined, factions?.runtime.enemies.length ?? 0, { type: type as Exclude<import('./types').MobType, 'boss'>, elite: false }, 'opening')
        const distance = BALANCE.enemies.initialSpawnRadius
        if (factions && Object.hasOwn(ENEMY_DEFINITIONS, type)) {
          const point = clearSpawnPoint(s, random() * Math.PI * 2, distance)
          return !!point && !!factions.spawn(s, type as FactionKind, point.x, point.y)
        }
        if (bosses && Object.hasOwn(BOSS_DEFINITIONS, type)) {
          const point = clearSpawnPoint(s, random() * Math.PI * 2, distance, distance, 48)
          return !!point && !!bosses.spawn(s, type as BossId, point, hooks)
        }
        return false
      },
      reset() {
        if (s.mode !== 'play' || !s.hero || ui.settingsOpen) return false
        start()
        return true
      },
      finish() { if (s.mode === 'play') end(false) },
    } } : {}),
    ...(!opts.profileStore && hall.allowsWallet && (!unlockedPlaytest || emulator) ? { cloudWallet: {
      select(uid: string | null) {
        if (s.mode !== 'menu' && s.mode !== 'result') return false
        if (uid === walletAccount) return true
        try {
          let profileStorage = uid ? scopedStorage(uid) : guestProfileStorage
          let metaStorage = uid ? profileStorage : guestMetaStorage
          if (uid && unlockedPlaytest) {
            let saved = unlockedAccounts.get(uid)
            if (!saved) {
              saved = { profile: createUnlockedPlaytestProfileStorage(), meta: createUnlockedPlaytestMetaStorage(0) }
              unlockedAccounts.set(uid, saved)
            }
            profileStorage = saved.profile
            metaStorage = saved.meta
          }
          const nextMeta = createMetaProgressionStore(metaStorage, hall.metaVersion)
          if (uid && nextMeta.get().status !== 'ready') return false
          profileStore = createProfileStore(profileStorage)
          metaStore = nextMeta
          walletAccount = uid
          refreshMeta()
          if (s.mode === 'menu') syncMenuSelection()
          return true
        } catch { return false }
      },
      apply(wallet: CloudWallet, expectedBalance: number, preserveBalance: boolean) {
        if (!walletAccount || !metaStore) return false
        const result = metaStore.applyCloudWallet(wallet, expectedBalance, preserveBalance)
        refreshMeta()
        return result.ok
      },
      adoptable() {
        // Unlocked playtest funds never move into an account wallet.
        if (!walletAccount || unlockedPlaytest) return null
        const account = metaStore?.get()
        if (account?.status !== 'ready' || account.revision !== 0 || account.state?.cloudWallet) return null
        const guest = createMetaProgressionStore(guestMetaStorage, hall.metaVersion).get()
        return guest.status === 'ready' && guest.state && (guest.revision > 0 || guest.state.embers > 0) ? guest.state.embers : null
      },
      adopt(wallet: CloudWallet) {
        if (!walletAccount || !metaStore || unlockedPlaytest) return false
        const guest = createMetaProgressionStore(guestMetaStorage, hall.metaVersion)
        const result = metaStore.adoptGuest(guest.get(), wallet)
        // Account first: a failed release leaves a duplicate guest balance, never a loss.
        if (result.ok) guest.releaseEmbers(wallet.embers)
        refreshMeta()
        return result.ok
      },
    } } : {}),
    contentRegistry,
    setVisualPresentationPolicy(policy) { presentationPolicy = policy; resizeRenderer() },
    showcaseGrant(id) {
      if (!devShowcase() || s.mode !== 'play' || !s.hero) return false
      const ok = contentRegistry.acquire(s, id, hooks)
      if (ok) hud()
      return ok
    },
    showcaseEmit(event) { if (devShowcase() && s.mode === 'play') hooks.content?.(s, event) },
    ui,
    state: s,
    get bossArrivalWarning() { return arrivalWarning() },
    testApi,
    advance,
    listen,
    mount,
    enableMenuAudio() { if (s.mode === 'menu' && audio.musicOn) wakeAudio() },
    selectRunMode(mode: RunModeId) {
      if (buildLab || s.mode !== 'menu' || !isRunModeId(mode)) return
      saveSelection('eclipseSelectedRunMode', mode)
      s.runMode = mode
      if (ui.runMode === mode) return
      ui.runMode = mode
      wakeAudio()
      audio.playSfx('select')
    },
    buyPermanentUpgrade(id: PermanentUpgrade) {
      if (buildLab) return
      if (s.mode !== 'menu' || !walletReady()) return
      if (metaStore) {
        purchaseHallResearch(id, '永久研究未完成：儲存失敗或條件不足')
      } else {
        const ok = profileStore.buyUpgrade(id)
        const rank = profileStore.get().upgrades[id]
        finishPurchase(ok, '餘燼不足或已達最高階', hallRankVariant(rank, BALANCE.meta.research[id].maxRank, false))
      }
    },
    purchaseResearch(id: string) {
      if (buildLab || s.mode !== 'menu' || !walletReady() || !metaStore) return
      purchaseHallResearch(id, '研究未解鎖或儲存失敗')
    },
    purchaseTalent(id: string, expectedRank: number) {
      if (buildLab || !metaStore || !hall.canEdit(s.mode, walletAccount)) return
      const before=metaStore.get().state
      const result = metaStore.purchaseTalent(id, s.heroId, expectedRank)
      finishPurchase(result.ok, '研究未解鎖或儲存失敗',talentCelebrationVariant(id,s.heroId,before,result.state))
    },
    setHallAttunement(universal: string[], signature: string | null, resonance: string | null) {
      if (buildLab || !metaStore || !hall.canEdit(s.mode, walletAccount)) return
      const before=metaStore.get().state
      const result = metaStore.setHallAttunement(s.heroId, universal, signature, resonance)
      if (result.ok) {
        refreshMeta(); const cue=attunementCelebrationVariant(s.heroId,before,result.state)
        if(cue!==undefined)audio.playSfx('upgrade',cue);else audio.playSfx('select')
      }
      else { message('研究未解鎖或儲存失敗'); audio.playSfx('deny', 1) }
    },
    purchaseEquipment(id: string) {
      if (buildLab || s.mode !== 'menu' || !walletReady() || !metaStore) return
      finishPurchase(metaStore.purchaseEquipment(id).ok, '裝備未解鎖或儲存失敗', HALL_UPGRADE.equipment)
    },
    purchaseBonus(id: string) {
      if (buildLab || s.mode !== 'menu' || !walletReady() || !metaStore) return
      finishPurchase(metaStore.purchaseBonus(id).ok, '祝福未解鎖或儲存失敗', HALL_UPGRADE.blessing)
    },
    selectCosmetic(hero: JobId, skin: CosmeticId) {
      if (buildLab) return
      if (s.mode !== 'menu') return
      if (metaStore) {
        const ok = metaStore.selectCosmetic(hero, skin).ok
        if (ok) { refreshMeta(); audio.playSfx('select') }
        else { message('造型尚未解鎖或儲存失敗'); audio.playSfx('deny') }
      } else {
        const ok = profileStore.selectCosmetic(hero, skin)
        if (ok) { refreshMeta(); audio.playSfx('select') }
        else audio.playSfx('deny')
      }
    },
    resetProgress() {
      if (buildLab) return
      if (s.mode !== 'menu' || !walletReady()) return
      if (metaStore && !metaStore.reset().ok) {
        message('永久資料無法安全重置，原有紀錄已保留')
        return
      }
      profileStore.reset()
      refreshMeta()
      audio.playSfx('scene')
    },
    selectJob(job: JobId) { selectHero(job) },
    selectHero,
    activateHeroSpecial() {
      if (s.mode !== 'play' || ui.settingsOpen || ui.worldEventChoice || !heroSpecialization) return false
      const actionReview = import.meta.env.DEV && heroRigActionReview?.hero === s.hero &&
        heroRigActionReview.mode === 'special' ? heroRigActionReview : null
      const damageBeforeCast = actionReview ? s.damageDealt : 0
      const previousCast = heroCastUntil
      const kind = `hero-${heroSpecialization.id}` as const
      heroCastUntil = s.time + COMBAT_FX_BY_KIND.get(kind)!.duration
      const activated = heroSpecialization.activate()
      if (!activated) heroCastUntil = previousCast
      if (activated && s.hero && s.mode === 'play') {
        heroCastPoseUntil = s.time + HERO_SPECIAL_ANIMATION_SECONDS
        markHeroSpecialAnimation(s.hero, s.worldClock)
        if (actionReview) {
          actionReview.baselineDamage = damageBeforeCast
          actionReview.specialAt = s.worldClock
        }
        // Snapshot the authoritative cast position; a dash/movement cannot drag the effect.
        heroCastEffect = undefined
        emitCombatVfx(effect => {
          if (!contentRegistry.addEffect(s, effect)) return false
          heroCastEffect = s.content.effects.at(-1)
          return true
        }, kind, s.hero.x, s.hero.y, { targets: heroSpecialization.castTargets() })
      }
      if (activated) hud()
      return activated
    },
    start: () => start(s.mode === 'result' ? activeTrial : null),
    ...(trialPreview ? { startHeroTrial(tier: HeroTrialTier = 1) {
      if (s.mode !== 'menu' || ui.settingsOpen || metaStore?.get().status !== 'ready') return false
      const id: HeroTrialId = `hero-trial:${s.heroId}:${tier}`
      if (!getHeroTrialCriteria(id)) return false
      trialReturnMode = ui.runMode
      start(id)
      return ui.mode === 'play'
    } } : {}),
    openWorldEvent,
    chooseWorldEvent,
    closeWorldEvent,
    chooseUpgrade,
    chooseTreasure,
    cancelTreasure,
    rerollTreasureChoice,
    togglePause,
    dash: () => heroDash(s, hooks),
    toggleMusic() {
      ui.musicOn = audio.toggleMusic(s.mode)
      ui.audioUnlocked = audio.unlocked
      ui.musicVolume = audio.musicVolume
    },
    toggleSfx() {
      ui.sfxOn = audio.toggleSfx()
      ui.audioUnlocked = audio.unlocked
      ui.sfxVolume = audio.sfxVolume
    },
    setMusicVolume(value) { audio.setMusicVolume(value); ui.musicVolume = audio.musicVolume },
    setSfxVolume(value) { audio.setSfxVolume(value); ui.sfxVolume = audio.sfxVolume },
    setUpgradeEffect(effect) {
      if (effect !== 'soft' && effect !== 'still') return
      ui.upgradeEffect = effect
      saveSetting('eclipseUpgradeEffect', effect)
    },
    setCameraShake(enabled) {
      ui.cameraShake = enabled
      saveSetting('eclipseCameraShake', enabled ? 'on' : 'off')
      if (!enabled) s.cameraKick = 0
    },
    setHeroHpBar(enabled) {
      ui.heroHpBar = enabled
      saveSetting('eclipseHeroHpBar', enabled ? 'on' : 'off')
    },
    setHeroXpBar(enabled) {
      ui.heroXpBar = enabled
      saveSetting('eclipseHeroXpBar', enabled ? 'on' : 'off')
    },
    openSettings,
    closeSettings,
    goMenu: () => {
      factionLivingReviewControls?.reset()
      stagedEnemyCoverageQa = undefined
      if (s.mode !== 'menu') audio.playSfx('scene')
      ui.worldEventChoice = null
      ui.worldEventMarkers = []
      worldEvents?.reset()
      chaosDirector = null
      pendingObjectiveRelic = null
      objectiveRuntime = null
      ui.objectiveProgress = null
      heroSpecialization = null
      ui.heroSpecial = null
      activeTrial = null
      delete s.heroTrialEncounter
      ui.heroTrialProgress = null
      ui.heroTrialResult = null
      if (trialReturnMode) s.runMode = trialReturnMode
      trialReturnMode = null
      syncMenuSelection()
      screen('menu')
    },
    setStick(v) { stick = v ?? { x: 0, y: 0 } },
  }
}

