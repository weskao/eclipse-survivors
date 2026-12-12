import type { FactionEnemy } from './content/enemies/runtime'
import type { EnemyRigKind, EnemyRigReview } from './render/enemy-skeleton-review'
import { shallowReactive, shallowRef } from 'vue'
import { accountStorage } from '../cloud/account-storage'
import { isEs5Edition, es5EditionProgression, es5EditionPreferences } from './content/es5-edition'
import { openEs5EditionArchive } from './content/chapters/edition-archive'
import { cloudRuntime } from '../cloud/cloud-runtime'
import type { CloudWallet } from '../cloud/wallet-policy'
import { createProfileStore, type ProfileStore } from '../meta/profile'
import { MODES, getMode, isObjectiveModeId } from '../meta/modes'
import { createApexHostChallenge, type ApexHostRequest } from './content/difficulty/apex'
import { readApexPersonalBest, recordApexPersonalBest, type ApexRecordLocks } from '../meta/apex-records'
import type { RunBest } from '../meta/types'
import { difficultyIds, resolveDifficultyPreview, resolveMasteryScreening, resolveRunConfig, type DifficultyId, type MasteryDifficultyId } from './content/difficulty/run-config'
import type { RunStats, RunModeId, PermanentUpgrade, CosmeticId } from '../meta/types'
import { loadArtwork, BGM_URL, type Artwork } from './art'
import { createEs5SandboxArchive, es5CampaignArchive } from './content/chapters/archive-discoveries'
import { mergeMonsterKills, runMonsterKills, type MonsterKills } from './monster-catalog'
import { createAudioSystem } from './audio/engine'
import { chapterPreviewSettings } from './chapter-preview-settings'
import { BOSS_PHASE_PALETTE } from './audio/boss-phase-sample'
import { createEs2AudioAdapter } from './audio/es2/adapter'
import { difficultyScoreScene, trialScoreScene, mythicScoreScene, heroTrialScoreScene } from './audio/es2/score'
import type { AudioSystem, SettingsStorage } from './audio/types'
import { attachUiFeedback, es5UiEnabled, es5UiIndex, type Es5UiCue } from './audio/es5-interface'
import { attack, damageHero, dash as heroDash, hit, previewBasicAttackAim } from './combat'
import { clearHeroImpact, healthCriticalVersion, rollIncomingCritical, sampleHeroImpact } from './health-impact'
import { isLowHealthDanger } from './low-health'
import { peekBasicProjectilePaint, type BasicProjectilePaintReceipt } from './hero-rig-release'
import { getFiringOrigin } from './weapon-geometry'
import { BALANCE } from './config'
import { countLivingEnemies, finishBossTiming, healHero } from './combat-telemetry'
import { JOB, MAX_BATTLE_FRAME_STEP, SCENE_SECONDS } from './constants'
import { createEclipseWorld } from './content/chapters/eclipse-world'
import { createChapterWorld } from './content/chapters/world'
import { createChapterEncounterActor } from './content/chapters/actor'
import { campaignRoute, openLocalCampaign, type CampaignRouteId } from './content/chapters/campaign-routes'
import type { CampaignEncounter, CampaignTicket } from './content/chapters/campaign-settlement'
import type { ChapterBattlePresentation } from './content/chapters/battle-presentation'
import { createContentRegistry, type ContentRegistry } from './content/registry'
import { createHeroRosterAdapter, HERO_DEFINITIONS, isSpecializationId, type HeroSpecializationAdapter } from './content/heroes'
import { createClassicHeroActive, type ClassicHeroActive } from './content/heroes/classic-active'
import type { VisualPresentationPolicy } from './content/accessibility/presentation'
import { CONTENT_PACKS } from './content/packs'
import { BOSS_DEFINITIONS, type BossId } from './content/bosses/definitions'
import { getBossArrivalWarning, type BossArrivalWarning } from './bosses/countdown'
import { createBossEncounterController } from './content/bosses/controller'
import { createBossEncounterPack } from './content/packs/bosses'
import { createMythicRushRuntime } from './content/objectives/mythic-rush'
import { commitRushReward, type RushReward } from './content/objectives/mythic-rush-reward'
import { createObjectiveRuntime, type ObjectiveRuntime } from './content/objectives/runtime'
import { evaluateHeroTrial, getHeroTrialCriteria, getHeroTrialDefinition, getHeroTrialEncounter, projectHeroTrialProgress, type HeroTrialId, type HeroTrialTier } from './content/objectives/hero-trials'
import { createLiveWorldEvents, type LiveWorldEvents } from './content/world-events/runtime'
import { CHAPTER_III_EVENT_DEFINITIONS, WORLD_EVENT_DEFINITIONS } from './content/world-events/definitions'
import { createMetaProgressionStore, type MetaProgressionStore } from './content/meta/store'
import { createPersistentV4Progression } from './content/meta/persistent-v4'
import type { RunReceipt } from './content/meta/progression'
import { settleRunResults } from './content/meta/run-results'
import { hallFeature } from './content/meta/hall-feature'
import { hallAttackDelay, hallCritBonus, installHallRun } from './content/meta/hall-runtime'
import { cloneHall, validHall, type HallProgress } from './content/meta/hall-state'
import { HALL_UPGRADE, hallRankVariant } from './audio/hall-upgrade-sample'
import { attunementCelebrationVariant, talentCelebrationVariant, researchCelebrationVariant } from './audio/hall-research-cue'
import { createUnlockedPlaytestMetaStorage, createUnlockedPlaytestProfileStorage } from './content/meta/dev-unlocked'
import type { ContentPack } from './content/contracts'
import { RELIC_BY_ID, summarizeRelicInventory, type RelicId } from './content/relics/catalog'
import { acquireRelic, calculateRelicAttack, calculateRelicIncoming, claimTreasure, declineTreasure, inventorySnapshot, openTreasure, rerollTreasure, relicBonuses, tickRelicRecovery } from './content/relics/runtime'
import { trySpawnEvent } from './events'
import { burst, impact } from './fx'
import { emitCombatVfx, followHeroSpecialFx } from './content/packs/combat-vfx'
import { COMBAT_FX_BY_KIND } from './render/es2/combat-vfx'
import type { ContentVisualFx } from './types'
import { EVOLUTIONS } from './evolutions'
import { moveVector, PREVENT_DEFAULT_KEYS, upgradeKeyIndex, type KeyState } from './input'
import { minmax, random, seeded, withRandom } from './math'
import { addXp, applyUpgrade, pickUpgrades } from './progression'
import { createRenderAssets, drawFrame, drawMiniMap, preloadCombatArt, type BossRigQaFrame, type RenderAssets } from './render'
import { createPixiVfxBridge, type PixiVfxBridge, type PixiVfxStats } from './render/pixi-vfx/bridge'
import { bossRigCandidateIdFor, supportsBossP2ArtQa, type BossRigCandidateId } from './render/pixi-vfx/boss-rig'
import { createFactionBridge } from './content/enemies/integration'
import { ENEMY_DEFINITIONS, type FactionKind } from './content/enemies/definitions'
import { armApprovedFactionDefeats, loadFactionDeathReviewArt, loadFactionVariantReviewArt, loadProductionFactionArt } from './render/es2/production-factions'
import { directionalAnimationsEnabled, loadProductionHeroes } from './render/es2/production-heroes'
import { HERO_SPECIAL_ANIMATION_SECONDS, markHeroSpecialAnimation, peekHeroBodyDirection, peekHeroSpecialVisualDirection, peekHeroVisualPose, readHeroSpecialAimDirection, sampleHeroAttackPrep, type HeroAnimation, type HeroPose } from './render/animation'
import { peekHeroCanvasTerminalFacing, type HeroCanvasTerminalFacing } from './render/characters'
import { createHeroTerminalPresentation, type TerminalPose } from './render/es4-hero-terminal-presentation'
import { loadWorldRuntimeImages } from './render/es2/production-world'
import { sceneIndexAt, setScene } from './scene'
import { spawnOpeningWave, spawnMob, tickSpawning, clearSpawnPoint } from './spawn'
import { createWaveDirector, type WaveDirector } from './content/director'
import { pointIsClear } from './world'
import { actorPose, createState, currentSceneInfo, resetRun, type Pose } from './state'
import { combatCameraTargetX, step } from './step'
import { emptyHud, equippedSkillHud, snapshotResultSkills, type GameCommands, type UiState } from './store'
import { resolveObstacleCollision } from './world'
import { disposeLegacyBossArtwork, prepareLegacyBossArtwork } from './render/legacy-boss-art'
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

function heroCanvasQaEnabled(): boolean {
  return import.meta.env.DEV && typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('es4HeroCanvasQa') === '1'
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
  readonly chapterBossQa?: {id:string;phase:number;hp:number;warning:string|null;damageTaken:number;legacy:boolean;score:string|null}
  stageChapterBossQa(): boolean
  hitChapterBossQa(fraction?: number): boolean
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
  /** DEV read-only evidence; distinguish the actor heading and live recoil clock from invulnerability. */
  readonly heroCanvasRecoil?: { readonly direction: number; readonly phase: number }
  /** DEV-only last living body heading, frozen once the run has settled. */
  readonly heroCanvasTerminalFacing?: HeroCanvasTerminalFacing
  readonly heroCanvasBasicProjectiles?: readonly BasicProjectilePaintReceipt[]
  readonly heroCanvasSpacing?: {
    range: number
    aiming: boolean
    pose: HeroPose
    targets: readonly { x: number; y: number; radius: number }[]
  }
  readonly heroSpecialAimDirection?: number
  readonly heroSpecialCanvasReady?: boolean
  readonly heroSpecialVisualDirection?: number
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

type ObserveEnemyArt = import('./performance/es2/phone-battle-sample').ObserveEnemyArt

export type ApexHostInput = ApexHostRequest & {
  /** Host supplies the active local guest/account scope; never inferred from wallet. */
  readonly recordStorage?: Pick<Storage, 'getItem' | 'setItem'>
  readonly recordLocks?: ApexRecordLocks | null
}

export interface Engine extends GameCommands {
  togglePause(feedback?: boolean): void
  selectHero(id: HeroId, feedback?: boolean): void
  selectRunMode(mode: RunModeId, feedback?: boolean): void
  /** Preview-only chapter host; its on-screen settings must not modify normal play. */
  readonly chapterSandbox?: true
  readonly campaignChapter?: CampaignRouteId
  readonly apexChallenge?: NonNullable<ReturnType<typeof createApexHostChallenge>>
  readonly apexPersonalBest?: RunBest | null
  readonly apexRecordStatus?: 'pending' | 'unavailable'
  /** Explicit isolated DEV training commands; never present in production. */
  readonly startHeroTrial?: (tier?: HeroTrialTier) => boolean
  readonly buildLab?: { configureHall(progress: HallProgress): boolean; upgrade(id: AbilityId): boolean; spawnTarget(type: Exclude<import('./types').MobType, 'boss'> | FactionKind | BossId): boolean; reset(): boolean; finish(): void }
  setPhoneArtObserver?(observe?: ObserveEnemyArt): void
  readPhoneSceneCounters?(): Pick<PixiVfxStats, 'scenePasses' | 'sceneFallbacks'> | undefined
  readonly cloudWallet?: {
    select(uid: string | null): boolean
    apply(wallet: CloudWallet, expectedBalance: number, preserveBalance: boolean): boolean
    /** Guest balance a never-written selected account may adopt on first login, else null. */
    adoptable(): number | null
    /** Moves the guest snapshot into the selected account, then empties the guest wallet. */
    adopt(wallet: CloudWallet): boolean
  }
  /** Isolated candidate selection only; absent in ordinary builds. */
  selectDifficulty?(difficulty: DifficultyId): void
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

function createGameAudio(bossIds: readonly BossId[], storage: SettingsStorage | null | undefined, integratedEs5: boolean): AudioSystem {
  const bossTrackUrls = Object.fromEntries(bossIds.map(id => [
    id, [1, 2, 3].map(phase => import.meta.env.BASE_URL + 'audio/boss/' + id + '-p' + phase + '.mp3') as [string, string, string],
  ]))
  return createAudioSystem({
    storage,
    bgm: createBgm(BGM_URL),
    menuBgm: createBgm(`${import.meta.env.BASE_URL}audio/eclipse-overture.wav`),
    bossTracks: bossTrackUrls,
    ...(integratedEs5 ? {} : { battleTracks: {
      exploration: import.meta.env.BASE_URL + 'audio/battle-exploration.wav',
      combat: import.meta.env.BASE_URL + 'audio/battle-combat.wav',
      intense: import.meta.env.BASE_URL + 'audio/battle-intense.wav',
      elite: import.meta.env.BASE_URL + 'audio/battle-elite.wav',
    } }),
    warningTrack: import.meta.env.BASE_URL + 'audio/boss/arrival-warning.mp3',
    victoryTrack: import.meta.env.BASE_URL + 'audio/eclipse-victory.wav',
    defeatTrack: import.meta.env.BASE_URL + 'audio/eclipse-defeat.wav',
  })
}

/** ES5 swaps independently isolated game engines without closing its one
 * audio context or restarting the menu score on navigation. */
export function createEs5HostAudio(): AudioSystem {
  return createGameAudio(Object.keys(BOSS_DEFINITIONS) as BossId[],
    isEs5Edition() ? es5EditionPreferences() : undefined, true)
}

export function createEngine(opts: { audio?: AudioSystem; hostOwnsAudio?: boolean; profileStore?: ProfileStore; contentPacks?: readonly ContentPack[]; eclipseScreening?: true; chapterScreening?: true; campaignChapter?: CampaignRouteId; apex?: ApexHostInput; buildLab?: true; heroTrials?: true; diagnosticDamageSources?: boolean; screeningDifficulty?: DifficultyId; screeningVariantShare?: number; endgameScreening?: true; difficultyScreening?: 'preview' | 'progression'; masteryScreening?: { difficulty: MasteryDifficultyId; bossId: BossId; oaths?: readonly string[] } } = {}): Engine {
  // The unlocked mode exists only in Vite dev, and uses disposable saves.
  // Even a build with VITE_ES2_UNLOCKED=1 cannot enable it in production.
  const edition = isEs5Edition()
  const unlockedPlaytest = !edition && import.meta.env.DEV && import.meta.env.VITE_ES2_UNLOCKED === '1'
  const localEs5Host = edition || unlockedPlaytest
  const integratedEs5 = edition || (import.meta.env.DEV && import.meta.env.VITE_ES5_INTEGRATED === '1')
  const runtime = cloudRuntime()
  const emulator = runtime.mode === 'emulator'
  const hall = hallFeature()
  const campaign = opts.campaignChapter ? campaignRoute(opts.campaignChapter) : undefined
  if (opts.campaignChapter && (!campaign || !localEs5Host || !hall.playable || emulator ||
      !integratedEs5 || opts.profileStore || opts.contentPacks ||
      opts.apex || opts.chapterScreening || opts.eclipseScreening || opts.masteryScreening || opts.screeningDifficulty ||
      opts.endgameScreening || opts.difficultyScreening || opts.buildLab || opts.heroTrials ||
      (typeof location !== 'undefined' && location.search !== '')))
    throw new Error('Campaign requires the ordinary local ES5 entry')
  const campaignOwner = campaign ? openLocalCampaign() : null
  let campaignTicket: CampaignTicket | null = null
  let campaignBusy = false, campaignEpoch = 0
  let campaignDefeatedBoss: CampaignEncounter['boss'] | null = null
  if (opts.apex && (!localEs5Host || !hall.playable || emulator || opts.profileStore || opts.contentPacks))
    throw new Error('Apex requires isolated DEV Hall storage and canonical content')
  const apex = opts.apex ? createApexHostChallenge(opts.apex) : null
  if (opts.apex && !apex) throw new Error('Invalid Apex challenge')
  const mythic = apex && 'bossId' in apex ? apex : null
  let mythicBossActor: import('./types').Mob | null = null
  let mythicCleared = false
  const requestedMastery = opts.masteryScreening ?? (!campaign && !opts.apex && !opts.chapterScreening && !opts.eclipseScreening && !opts.endgameScreening && !opts.difficultyScreening && import.meta.env.DEV && import.meta.env.VITE_ES5_MASTERY_TIER
    ? { difficulty: import.meta.env.VITE_ES5_MASTERY_TIER as MasteryDifficultyId,
      bossId: (import.meta.env.VITE_ES5_MASTERY_BOSS || 'abyss-monarch') as BossId,
      oaths: (import.meta.env.VITE_ES5_MASTERY_OATHS || '').split(',').map((id: string) => id.trim()).filter(Boolean) } : undefined)
  if (requestedMastery && (!localEs5Host || !hall.playable || emulator || opts.profileStore || opts.contentPacks || opts.screeningDifficulty !== undefined || apex || opts.endgameScreening || opts.difficultyScreening))
    throw new Error('Mastery screening requires isolated DEV Hall storage and canonical content')
  const mastery = requestedMastery ? resolveMasteryScreening(requestedMastery.difficulty, requestedMastery.bossId, requestedMastery.oaths) : null
  if (requestedMastery && !mastery) throw new Error('Invalid mastery screening')
  const s = createState()
  const requestedPacks = opts.contentPacks ?? CONTENT_PACKS
  const relicsEnabled = requestedPacks.some(pack => pack.id === 'relics')
  let bossPhaseSerial = 0
  let prepareNamedBossVisual: (id: BossId) => void = () => {}
  const bosses = requestedPacks.some(pack => pack.id === 'bosses') ? createBossEncounterController({
    emit(event) {
      if (event.type === 'intro') {
        ui.bossPhaseReveal = null
        audio.prepareBossAttackAudio?.(event.boss)
        prepareNamedBossVisual(event.boss)
      }
      else if (event.type === 'phase' && event.phase !== 1) {
        ui.bossPhaseReveal = { boss: event.boss, phase: event.phase, serial: ++bossPhaseSerial, expiresAt: s.time + (event.phase === 3 ? 2.35 : 1.85) }
        audio.playSfx(event.phase === 3 ? 'boss-phase-3' : 'boss-phase-2', BOSS_PHASE_PALETTE.indexOf(event.boss))
        hud()
      } else if (event.type === 'death') ui.bossPhaseReveal = null
      else if (event.type === 'warning' || event.type === 'attack')
        audio.playBossAttack?.(event.attack, event.type === 'warning' ? 'warning' : 'release', event.warningSeconds === undefined ? undefined : { phase: event.phase, warningSeconds: event.warningSeconds })
    },
    cancelAttackAudio: () => audio.cancelBossAttackAudio?.(),
  }, mythic ? { mythicBoss: mythic.bossId } : mastery ? { sequentialPhases: true, masteryHealthCandidate: true, mythicPatterns: true } : {}) : null
  const contentRegistry = createContentRegistry(
    bosses ? requestedPacks.map(pack => pack.id === 'bosses' ? createBossEncounterPack(bosses) : pack) : requestedPacks,
    random,
  )
  const bossIds = mythic ? [mythic.bossId] : mastery ? [mastery.bossId] : Object.keys(BOSS_DEFINITIONS) as BossId[]
  const factions = requestedPacks.some(pack => pack.id === 'factions') ? createFactionBridge({ random, candidateVariantShare: opts.screeningVariantShare }) : null
  let bossSequence = 0
  const nextTimedBoss = (state: GameState) => state.heroTrialEncounter?.boss ?? (campaign?.number === 2 ? campaign.boss : undefined) ?? bossIds[bossSequence % bossIds.length]!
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
  const eclipseScreening=opts.eclipseScreening===true || (import.meta.env.DEV&&import.meta.env.VITE_ES5_CHAPTER_IV==='1')
  if(eclipseScreening&&(!localEs5Host||!hall.playable||emulator||opts.profileStore||opts.contentPacks))throw Error('Chapter IV requires isolated DEV Hall storage and canonical content')
  const chapterScreening=opts.chapterScreening===true || (import.meta.env.DEV&&import.meta.env.VITE_ES5_CHAPTER_III==='1')
  if(chapterScreening&&(!localEs5Host||!hall.playable||emulator||opts.profileStore||opts.contentPacks))throw Error('Chapter III requires isolated DEV Hall storage and canonical content')
  if(chapterScreening && eclipseScreening) throw Error('Choose only one chapter sandbox')
  const chapterSandbox=chapterScreening || eclipseScreening
  if (campaign && chapterSandbox) throw new Error('Campaign cannot use a chapter sandbox')
  const shatteredChapter=chapterScreening || campaign?.number===3
  const eclipseChapter=eclipseScreening || campaign?.number===4
  let chapterArt: ChapterBattlePresentation['body'] | undefined
  const chapterBattleId=shatteredChapter?'celestial-archon':eclipseChapter?'eclipse-devourer':null
  const chapterActor = (import.meta.env.VITE_ES5_EDITION === '1' || (import.meta.env.DEV && import.meta.env.VITE_ES5_INTEGRATED === '1')) && chapterBattleId
    ? createChapterEncounterActor({
      id: chapterBattleId, artReady: () => !!chapterArt,
      onAttackAudio: (id, stage) => audio.playBossAttack?.(id, stage),
      cancelAttackAudio: () => audio.cancelBossAttackAudio?.(),
    }) : undefined
  const battleBossAdapter = chapterActor?.adapter ?? bossAdapter
  const chapterQaEnabled=()=>import.meta.env.DEV && !campaign && !!chapterActor && typeof window!=='undefined' &&
    new URLSearchParams(window.location.search).get('es5ChapterBossQa')==='1'
  if ((apex || mastery) && chapterSandbox) throw Error('Choose only one isolated playtest mode')

  const recordStorage = opts.apex?.recordStorage
  const apexBest = shallowRef(apex && recordStorage ? readApexPersonalBest(recordStorage, apex) : null)
  const apexRecordStatus = shallowRef<Engine['apexRecordStatus']>()
  let apexRecordRun = 0
  let apexRng = apex ? seeded(apex.seed) : null
  function scoped<Args extends unknown[], Result>(action: (...args: Args) => Result): (...args: Args) => Result {
    if (!apex) return action
    return (...args) => withRandom(apexRng!, () => action(...args))
  }
  if (opts.screeningVariantShare !== undefined && (opts.screeningDifficulty !== 'd2' || !Number.isFinite(opts.screeningVariantShare) || opts.screeningVariantShare < 0 || opts.screeningVariantShare > 1))
    throw new Error('Variant screening requires D2 and a finite share between zero and one')
  if (opts.screeningVariantShare !== undefined && (opts.contentPacks || opts.endgameScreening || opts.difficultyScreening || apex || mastery || chapterSandbox))
    throw new Error('Variant screening requires one isolated DEV expedition')
  if (opts.screeningDifficulty !== undefined && (!localEs5Host || !hall.playable || emulator || opts.profileStore || apex || chapterSandbox))
    throw new Error('Difficulty screening requires isolated DEV Hall storage')
  const difficultyEnabled = !campaign && localEs5Host && hall.playable && !emulator && !opts.profileStore && !opts.contentPacks && opts.screeningDifficulty === undefined && !opts.endgameScreening && !opts.buildLab && !opts.heroTrials && !apex && !mastery && !chapterSandbox
  if (opts.difficultyScreening && !difficultyEnabled)
    throw new Error('Difficulty selection requires isolated DEV Hall storage and canonical content')
  const difficultyMode = opts.difficultyScreening ?? (import.meta.env.VITE_ES5_ASCENSION === '2' ? 'progression' : import.meta.env.VITE_ES5_ASCENSION === '1' ? 'preview' : undefined)
  const difficultyPreview = difficultyEnabled && difficultyMode === 'preview'
  const difficultyProgression = difficultyEnabled && difficultyMode === 'progression'
  const difficultySelection = difficultyPreview || difficultyProgression
  const difficultyStorage = difficultyProgression ? (() => {
    try { return accountStorage(localStorage, 'guest', 'es5.stage02.difficulty') } catch { return null }
  })() : null
  const canScreenEndgame = !campaign && localEs5Host && hall.playable && !emulator && !opts.profileStore
    && !opts.contentPacks && opts.screeningDifficulty === undefined && !apex && !mastery && !chapterSandbox && !difficultySelection && !opts.buildLab && !opts.heroTrials
  if (opts.endgameScreening && !canScreenEndgame)
    throw new Error('Endgame screening requires isolated DEV Hall storage and canonical content')
  const endgameEnabled = canScreenEndgame && (opts.endgameScreening || import.meta.env.VITE_ES5_ENDGAME === '1')
  let endgameActive = false
  const buildLab = opts.buildLab === true
  const trialPreview = !campaign && localEs5Host && hall.playable && !!bosses && !!factions && !emulator && !opts.profileStore && !opts.contentPacks && !buildLab && !apex && !mastery && !chapterSandbox && !opts.endgameScreening && !opts.difficultyScreening && opts.screeningDifficulty === undefined
  let activeTrial: HeroTrialId | null = null
  let trialReturnMode: RunModeId | null = null
  let labHall: HallProgress | null = null
  if (buildLab && (!localEs5Host || !hall.playable || emulator || opts.profileStore || opts.contentPacks || apex || mastery || chapterSandbox || opts.endgameScreening || opts.difficultyScreening || opts.screeningDifficulty !== undefined || opts.heroTrials))
    throw new Error('Build Lab requires isolated DEV Hall storage')
  if (opts.heroTrials && !trialPreview) throw new Error('Hero Trials require isolated DEV Hall storage')
  const namespace = emulator ? 'emulator.' + runtime.projectId : 'account'
  const scopedStorage = (uid: string | null) => {
    if (!uid && !emulator) return undefined
    return accountStorage(localStorage, uid ?? 'guest', namespace + (emulator ? (uid ? '.uid' : '.guest') : ''))
  }
  // Unlocked test profiles remain in memory even when authenticated. A dedicated
  // demo project owns their test currency; live phone sign-in is identity-only.
  const sandboxEdition = edition && (buildLab || chapterSandbox || !!apex || !!mastery || !!opts.endgameScreening || opts.screeningVariantShare !== undefined)
  const editionProgress = edition && !sandboxEdition && !campaign ? es5EditionProgression('progress') : null
  const editionOwner = editionProgress?.durable && editionProgress.storage ? createPersistentV4Progression(editionProgress.storage) : null
  const guestProfileStorage = campaign || edition ? null
    : difficultyProgression ? difficultyStorage : unlockedPlaytest ? createUnlockedPlaytestProfileStorage() : scopedStorage(null)
  const guestMetaStorage = edition ? (buildLab ? createUnlockedPlaytestMetaStorage(undefined, true) : sandboxEdition ? null : editionProgress?.storage ?? null)
    : difficultyProgression ? difficultyStorage : unlockedPlaytest ? createUnlockedPlaytestMetaStorage(undefined, hall.playable) : scopedStorage(null)
  const unlockedAccounts = new Map<string, { profile: ReturnType<typeof createUnlockedPlaytestProfileStorage>; meta: ReturnType<typeof createUnlockedPlaytestMetaStorage> }>()
  let profileStore = opts.profileStore ?? createProfileStore(guestProfileStorage)
  // Injected legacy stores are retained for existing compatibility tests.
  // The standard public V3 writer is unchanged; ES5 uses a separate local V4.
  let metaStore = opts.profileStore || campaign ? null : createMetaProgressionStore(guestMetaStorage, hall.metaVersion)
  let editionMenuWrites = 0
  // V4 writes to the durable edition namespace only inside short Web Locks.
  // Synchronous stores here are either read-only mirrors, or tab/in-memory.
  function writeMenuMeta<T>(write: (store: MetaProgressionStore) => T, after: (value: T | null) => void) {
    if (!metaStore) { after(null); return }
    if (!editionOwner) { after(write(metaStore)); return }
    editionMenuWrites++
    const epoch = campaignEpoch
    void editionOwner.run(store => (epoch === campaignEpoch && s.mode === 'menu') ? write(store) : null)
      .then(result => {
        editionMenuWrites--
        if (epoch === campaignEpoch) after(result.ok ? result.value : null)
      })
  }
  const es5ArchiveEnabled = localEs5Host && hall.playable && !emulator &&
    (integratedEs5 || chapterSandbox || opts.screeningVariantShare !== undefined)
  const editionArchive = es5ArchiveEnabled && edition ? openEs5EditionArchive() : null
  const sandboxArchive = es5ArchiveEnabled && !edition ? createEs5SandboxArchive((() => {
    try { return sessionStorage } catch { return null }
  })()) : null
  const bestiary = editionArchive ?? sandboxArchive
  let campaignArchive: MonsterKills = {}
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
    if (bestiary)
      legacy.discoveredMonsters = mergeMonsterKills(mergeMonsterKills(legacy.discoveredMonsters, campaignArchive), bestiary.read())
    return legacy
  }
  const audio = opts.audio ?? createGameAudio(bossIds,
    chapterSandbox || campaign ? chapterPreviewSettings : buildLab ? null : edition ? es5EditionPreferences() : undefined,
    integratedEs5)
  const es5Ui = es5UiEnabled()
  const uiFoley = (cue: Es5UiCue) => {
    if (es5Ui) audio.playSfx('es5-ui', es5UiIndex(cue))
  }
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
  const settingsStorage = (buildLab || chapterSandbox || campaign || apex || mastery || opts.screeningVariantShare !== undefined) ? null : edition ? es5EditionPreferences() : difficultyProgression ? difficultyStorage : (() => { try { return localStorage } catch { return null } })()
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
    if (apex) {
      if (!canSelectHero(apex.snapshot.hero)) throw new Error('Invalid Apex hero')
      applyHeroChoice(apex.snapshot.hero)
      s.runMode = 'standard'
      return
    }
    const hero = readSelection('eclipseSelectedHero', s.heroId)
    const mode = buildLab ? 'endless' : readSelection('eclipseSelectedRunMode', s.runMode)
    applyHeroChoice(canSelectHero(hero) ? hero : 'knight')
    s.runMode = (chapterSandbox || campaign || mastery) ?'standard':isRunModeId(mode) ? mode : 'quick'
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
  const unlockedDifficultyIds = (): readonly DifficultyId[] => {
    const snapshot = metaStore?.get()
    return snapshot?.status !== 'ready' ? [] : snapshot.state?.difficultyVeteranUnlocked ? difficultyIds : ['d0', 'd1']
  }
  const ui = shallowReactive<UiState>({
    bossPhaseReveal: null, mode: 'menu', choice: s.choice, heroId: s.heroId, heroSpecial: null, musicOn: audio.musicOn, audioUnlocked: audio.unlocked, sfxOn: audio.sfxOn,
    musicVolume: audio.musicVolume, sfxVolume: audio.sfxVolume,
    settingsOpen: false, upgradeEffect: initialEffect, cameraShake: initialShake, heroHpBar: initialHpBar, heroXpBar: initialXpBar, hud: emptyHud(),
    upgrades: [], specialChoice: null, toastText: '', toastVisible: false, ending: '冒險結束', summary: '', coarsePointer: false,
    ...(difficultySelection ? { previewDifficulty: 'd1' as const } : {}),
    ...(difficultyProgression ? { difficultyUnlocks: unlockedDifficultyIds() } : {}),
    ...(mastery ? { masteryPreview: { difficulty: mastery.run.difficulty, bossId: mastery.bossId } } : {}),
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
    if (difficultyProgression) {
      ui.difficultyUnlocks = unlockedDifficultyIds()
      if (!ui.difficultyUnlocks.includes(ui.previewDifficulty ?? 'd1')) ui.previewDifficulty = 'd1'
    }
  }
  async function refreshCampaignArchive(): Promise<void> {
    if (!es5ArchiveEnabled || !integratedEs5) return
    const result = await (campaignOwner ?? openLocalCampaign()).run(store => es5CampaignArchive(store.get().state))
    if (result.ok) {
      campaignArchive = result.value
      ui.profile = displayProfile()
    }
  }
  let resumeAfterSettings = false
  let toastTimer = 0
  let keys: KeyState = {}
  let stick: MoveInput = { x: 0, y: 0 }
  let runSequence = 0
  let runReceiptId: string | null = null
  let frameDrawn = 0
  let phoneArtObserver: ObserveEnemyArt | undefined
  let pixiVfx: PixiVfxBridge | undefined
  let bossRigQaFrame: TestApi['bossRigQa'] = null
  let enemyRigQa: EnemyRigReview | undefined
  let liveCanvasHeroReview: RenderAssets['canvasHeroReview']
  const terminalPresentation = import.meta.env.DEV ? createHeroTerminalPresentation() : undefined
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
  let prepareLegacyBossVisual: () => void = () => {}
  let evolvedReadiness: Promise<boolean> | undefined
  let evolvedArtReady = false
  let waitingForEvolvedStart = false
  let evolvedRendererEpoch = 0
  let chapterReadiness: Promise<boolean> | undefined
  let waitingForChapterStart = false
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
  let rush: ReturnType<typeof createMythicRushRuntime> | null = null
  let chaosDirector: WaveDirector | null = null
  let nextChaosAttempt = 0
  let pendingObjectiveRelic: WorldEvent | null = null
  let nextRelicAttempt = 0
  const arrivalWarning = () => (rush || mythic || buildLab || chapterActor) ? null : getBossArrivalWarning(s, objectiveRuntime?.snapshot() ?? null,
    bosses ? nextTimedBoss(s) : null, objectiveRuntime?.nextEndlessBossAt() ?? null)
  let worldEvents: LiveWorldEvents | null = null
  let ending = false
  let settledCanvasFacing: HeroCanvasTerminalFacing | undefined
  let lastCritical = false

  function wakeAudio(): void {
    if (es2Audio) es2Audio.wakeFromGesture()
    else audio.wake()
    ui.audioUnlocked = audio.unlocked
  }

  const hooks: GameHooks = {
    ...(opts.diagnosticDamageSources ? { diagnosticDamageSources: true } : {}),
    otherLivingActors: () => factions?.runtime.enemies.length ?? 0,
    onLegacyBossSpawn: () => prepareLegacyBossVisual(),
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
        if (state === s && campaignTicket && event.type === 'kill' && event.mob.type === 'boss' && event.mob.hp === 0)
          campaignDefeatedBoss = event.mob.chapterBossId ?? event.mob.bossArtId ?? null
        if (state === s && event.type === 'kill' && event.mob.type === 'boss' && factions) {
          factions.runtime.projectiles.length = 0
          factions.runtime.zones.length = 0
        }
        // Only an actual finalized kill can advance an objective. The existing
        // boss controller gets first chance to account for its original XP/reward.
        if (state === s && event.type === 'kill' && mythicBossActor === event.mob && event.mob.hp <= 0) mythicCleared = true
        if (state === s && event.type === 'kill' && rush) {
          rush.tick(s.time-rush.snapshot().seconds)
          rush.defeatMob(event.mob)
        }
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
  worldEvents = mythic || buildLab ? null : createLiveWorldEvents(s, hooks, { random, otherActors: () => factions?.runtime.enemies.length ?? 0,
    definitions: shatteredChapter ? [...WORLD_EVENT_DEFINITIONS, ...CHAPTER_III_EVENT_DEFINITIONS] : undefined })

  // Special attacks and companion hits already own their damage; do not apply the normal
  // attack critical/modifier hook a second time when they call legacy hit().
  const heroHooks: GameHooks = {
    ...hooks, modifyOutgoingDamage: undefined, consumeCriticalHit: undefined, mitigateIncomingDamage: undefined, afterDamage: undefined,
  }

  // Intermission is a reward modal: gameplay stays paused, only the soundtrack uses the picker mode.
  function audioMode(name: GameMode): GameMode {
    return name === 'paused' && ui.mythicRush?.intermission ? 'level' : name
  }

  function cancelTerminalPresentation(): void {
    if (import.meta.env.DEV && ui.resultCanvasPending) {
      terminalPresentation?.clear()
      liveCanvasHeroReview?.clear()
      ui.resultCanvasPending = false
    }
  }

  function screen(name: GameMode): void {
    if (import.meta.env.DEV && name !== 'result') cancelTerminalPresentation()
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
    if (name === 'paused' && ui.mythicRush?.intermission) {
      audio.setBossTheme?.(null); audio.setBossWarning?.(null)
      setAdaptiveScore(true)
      es2Audio?.setScene('intermission')
    }
    audio.onScreen(audioMode(name))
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
    const sceneTitle = s.eclipseWorld?'終焉日蝕（測試）':s.chapterWorld?'破碎天界（測試）':`${sc.name} · ${sc.label}`
    const displaySeconds = mythic ? Math.ceil(Math.max(0, BALANCE.bosses.mythicTrial.timeLimitSeconds - s.time)) : Math.floor(s.time)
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
      timer: `${pad2(Math.floor(displaySeconds / 60))}:${pad2(displaySeconds % 60)}`,
      bossPct: boss ? Math.max(0, boss.hp / boss.max * 100) : null,
      bossCriticalVersion: boss ? healthCriticalVersion(boss) : 0,
      sceneTitle,
      quest: (s.eclipseWorld || s.chapterWorld)?sceneTitle:mythic ? '神話試煉 · 剩餘時間' : boss ? `最終決戰 · ${sc.name}` : sceneTitle,
      skills: equippedSkillHud(hero, contentRegistry, s),
    }
    ui.heroSpecial = heroSpecialization?.snapshot() ?? null
    ui.objectiveProgress = objectiveRuntime?.snapshot() ?? null
    ui.mythicRush = rush?.snapshot()
    const criteria = activeTrial ? getHeroTrialCriteria(activeTrial) : null
    ui.heroTrialProgress = activeTrial && criteria ? projectHeroTrialProgress(activeTrial, criteria, s.combatTelemetry.roleEvents, s.time) : null
    ui.worldEventMarkers = worldEvents?.director.active ?? []
  }

  function offerUpgrades(): void {
    // XP/levels still accrue immediately; only the blocking picker waits.
    flushRewardChoices()
  }

  function flushRewardChoices(): void {
    if (rush || s.mode !== 'play' || heroCastUntil !== null || ui.worldEventChoice) return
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
    if (mythic && win && (!mythicCleared || !s.hero || s.hero.hp <= 0 || s.time > BALANCE.bosses.mythicTrial.timeLimitSeconds)) return
    // Objective modes never accept a forged timed-boss victory.
    if (objectiveRuntime && win && objectiveRuntime.snapshot().status !== 'victory') return
    if (rush && win && rush.snapshot().status !== 'victory') return
    if (rush && !win && rush.snapshot().status==='active') {
      if (s.hero && s.hero.hp<=0) rush.heroDefeated(s.hero)
      else rush.withdraw()
    }
    ui.mythicRush=rush?.snapshot()
    if (win && s.heroTrialEncounter && !(s.defeatedBosses?.[s.heroTrialEncounter.boss] ?? 0)) return
    ending = true
    delete s.abyssHazard
    delete s.oathWorld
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
      bossDefeated: mythic ? mythicCleared : s.bossDefeated, enemies: { ...s.defeatedTypes },
      monsterKills: runMonsterKills(s.defeatedTypes, factions?.defeated ?? {}, s.defeatedBosses ?? {}, factions?.defeatedVariants ?? {}),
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
    if (campaignOwner) {
      const admission = campaignTicket
      const epoch = campaignEpoch
      campaignTicket = null
      campaignBusy = true
      const result = admission ? campaignOwner.finishRun({ stats, modeId: 'standard', difficulty: 'd1',
        heroId: stats.specializationId ? 'heroes:' + stats.specializationId : stats.hero,
        relicIds: ui.resultRelics.map(item => item.id), hallEmberBonus: s.hall?.ember,
      }, { ticket: admission, defeatedBoss: campaignDefeatedBoss }) : Promise.resolve(null)
      void result.then(async settled => {
        if (settled?.ok && settled.value.saved) await refreshCampaignArchive()
        if (epoch !== campaignEpoch) return
        campaignBusy = false
        ui.rewards = settled?.ok ? settled.value.rewards : null
        presentResult(win, h, false, settled?.ok && settled.value.saved ? '' : ' · ⚠ 儲存未確認，未發放永久獎勵')
      })
      return
    }
    // Edition entries live in their own transaction; wait before displaying
    // Results so going straight back to the lobby already shows discoveries.
    function settleEditionBestiary() {
      if (!editionArchive) return false
      const epoch = campaignEpoch
      void editionArchive.record(stats.monsterKills ?? {}).then(saved => {
        if (epoch !== campaignEpoch) return
        refreshMeta()
        presentResult(win, h, false, saved ? '' : ' · ⚠ 圖鑑儲存未確認')
      })
      return true
    }
    const stagedReview = import.meta.env.DEV && heroRigActionReview?.hero === h ? heroRigActionReview : null
    const disposableReview = import.meta.env.DEV && h !== null && heroRigDisposableActor === h
    if (disposableReview) {
      // Keep the real result and effects without persisting records, rewards
      // or a wallet settlement for a seeded or staged QA run.
      if (win && stagedReview?.victory) stagedReview.victory.at = s.worldClock
      ui.rewards = null
    } else if (chapterSandbox) {
      sandboxArchive?.record(stats.monsterKills ?? {})
      delete s.eclipseWorld
      delete s.chapterWorld
      ui.rewards={embers:0,newAchievements:[],newCosmetics:[]}
      if (settleEditionBestiary()) return
    } else if (apex) {
      ui.rewards = { embers: 0, newAchievements: [], newCosmetics: [] }
      if (recordStorage) {
        apexRecordStatus.value = 'pending'
        const run = apexRecordRun
        void recordApexPersonalBest(recordStorage, apex, stats, opts.apex?.recordLocks).then(result => {
          if (run !== apexRecordRun || s.mode !== 'result') return
          apexBest.value = result.best
          apexRecordStatus.value = result.status === 'saved' || result.status === 'unchanged' ? undefined : 'unavailable'
        })
      } else apexRecordStatus.value = 'unavailable'
    } else if (endgameActive || difficultyPreview || mastery || opts.screeningVariantShare !== undefined) {
      if (opts.screeningVariantShare !== undefined) sandboxArchive?.record(stats.monsterKills ?? {})
      ui.rewards = { embers: 0, newAchievements: [], newCosmetics: [] }
      if (opts.screeningVariantShare !== undefined && settleEditionBestiary()) return
    } else if (buildLab) {
      ui.rewards = { embers: 0, newAchievements: [], newCosmetics: [] }
    } else if (activeTrial && metaStore) {
      const criteria = getHeroTrialCriteria(activeTrial)!
      const evidence = { id: activeTrial, roleEvents: s.combatTelemetry.roleEvents, elapsedSeconds: s.time }
      const evaluation = evaluateHeroTrial(activeTrial, criteria, stats, evidence.roleEvents, evidence.elapsedSeconds)
      const receipt: RunReceipt | null = evaluation && runReceiptId ? { stats, heroTrial: evidence } : null
      if (editionOwner && receipt) {
        const epoch = campaignEpoch
        void editionOwner.run(store => store.settle(receipt)).then(result => {
          if (epoch !== campaignEpoch) return
          const saved = result.ok && result.value.ok
          ui.heroTrialResult = evaluation ? { evaluation, saved } : null
          ui.rewards = { embers: 0, newAchievements: [], newCosmetics: [] }
          refreshMeta()
          presentResult(win, h, false, saved ? '' : ' · ⚠ 儲存未確認，未發放永久獎勵')
        })
        return
      }
      const settled = receipt ? metaStore.settle(receipt) : null
      ui.heroTrialResult = evaluation ? { evaluation, saved: !!settled?.ok } : null
      ui.rewards = { embers: 0, newAchievements: [], newCosmetics: [] }
      if (!settled?.ok) saveWarning = ' · ⚠ 儲存未確認，未發放永久獎勵'
    } else if (metaStore) {
      const receipt: RunReceipt | null = runReceiptId ? {
        stats,
        modeId: isObjectiveModeId(stats.mode) ? 'modes:' + stats.mode : stats.mode,
        heroId: stats.specializationId ? 'heroes:' + stats.specializationId : stats.hero,
        relicIds: ui.resultRelics.map(item => item.id),
        hallEmberBonus: s.hall?.ember,
        ...(difficultyProgression ? { difficulty: ui.previewDifficulty } : {}),
      } : null
      if (editionOwner && receipt) {
        const epoch = campaignEpoch
        void editionOwner.finishRun(receipt).then(result => {
          if (epoch !== campaignEpoch) return
          ui.rewards = result.ok ? result.value.rewards : null
          refreshMeta()
          presentResult(win, h, false, result.ok && result.value.saved ? '' : ' · ⚠ 儲存未確認，未發放永久獎勵')
        })
        return
      }
      const settled = settleRunResults(metaStore, receipt)
      ui.rewards = settled.rewards
      if (!settled.saved) saveWarning = ' · ⚠ 儲存未確認，未發放永久獎勵'
    } else {
      ui.rewards = profileStore.recordRun(stats)
    }
    if (!disposableReview) refreshMeta()
    presentResult(win, h, disposableReview, saveWarning)
  }

  function presentResult(win: boolean, h: GameState['hero'], disposableReview: boolean, saveWarning: string): void {
    const outcome = win ? 'victory' : 'defeat'
    // Enter results and release the adaptive battle score before selecting the
    // terminal theme. Start its first scheduling pass without waiting for rendering.
    if (import.meta.env.DEV) settledCanvasFacing = h && !disposableReview ? peekHeroCanvasTerminalFacing(h) : undefined
    screen('result')
    if (import.meta.env.DEV && h && !disposableReview && !presentationPolicy?.reduceMotion &&
        !ui.settingsOpen && (win || h.hp <= 0)) {
      const pose: TerminalPose = win ? 'victory' : 'death'
      const direction = settledCanvasFacing?.direction ?? peekHeroBodyDirection(h)
      const ready = liveCanvasHeroReview?.prepareTerminal?.(s.heroId, pose, direction)
      if (terminalPresentation?.begin(h, pose, direction, ready, s.heroId === 'crimson-paladin'))
        ui.resultCanvasPending = true
    }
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

  function selectHero(id: HeroId, feedback = true): void {
    if (apex || s.mode !== 'menu' || !canSelectHero(id)) return
    applyHeroChoice(id)
    ui.heroId = s.heroId
    ui.choice = s.choice
    ui.heroSpecial = null
    saveSelection('eclipseSelectedHero', id)
    if (feedback) { wakeAudio(); audio.playSfx('hero-select') }
  }

  function start(trial: HeroTrialId | null = null): void {
    if (campaign && (campaignBusy || (s.mode !== 'menu' && s.mode !== 'result') || trial)) return
    if (!walletReady() || ((difficultyProgression || mastery) && s.mode !== 'menu' && s.mode !== 'result')) return
    if (trial && (!trialPreview || !getHeroTrialCriteria(trial) || metaStore?.get().status !== 'ready')) return
    if (edition && (editionMenuWrites > 0 || (s.mode !== 'menu' && s.mode !== 'result'))) return
    if (edition || difficultyProgression) refreshMeta()
    warmBattleRenderer()
    if (chapterActor && !chapterArt && chapterReadiness) {
      if (waitingForChapterStart || (s.mode !== 'menu' && s.mode !== 'result')) return
      waitingForChapterStart = true
      const epoch = evolvedRendererEpoch, mode = s.mode
      wakeAudio()
      ui.chapterArtStatus = 'loading'
      void chapterReadiness.then(ready=>{
        if (epoch !== evolvedRendererEpoch) return
        waitingForChapterStart = false
        ui.chapterArtStatus = ready ? undefined : 'failed'
        if (ready && s.mode === mode) start(trial)
      })
      return
    }
    chapterActor?.reset()
    if (evolvedReadiness && !evolvedArtReady) {
      if (waitingForEvolvedStart || (s.mode !== 'menu' && s.mode !== 'result')) return
      waitingForEvolvedStart = true
      const epoch = evolvedRendererEpoch, mode = s.mode
      wakeAudio()
      ui.evolvedArtStatus = 'loading'
      void evolvedReadiness.then(ready => {
        if (epoch !== evolvedRendererEpoch) return
        waitingForEvolvedStart = false
        if (s.mode !== mode) return
        ui.evolvedArtStatus = ready ? undefined : 'failed'
        if (ready) start(trial)
      })
      return
    }
    if (campaign && campaignOwner && !campaignTicket) {
      const epoch = campaignEpoch, mode = s.mode
      campaignBusy = true
      if (typeof crypto === 'undefined' || typeof crypto.getRandomValues !== 'function') {
        campaignBusy = false
        message('此瀏覽器無法安全建立戰役紀錄')
        return
      }
      const bytes = new Uint8Array(16)
      crypto.getRandomValues(bytes)
      const runId = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
      void campaignOwner.run(store => {
        const flow = store.campaign
        const ticket = flow?.begin({ chapterId: campaign.id, mode: 'standard', difficulty: 'd1', runId, kind: 'campaign' })
        return ticket && flow?.encounterFor(ticket)?.boss === campaign.boss ? ticket : null
      }).then(admitted => {
        if (epoch !== campaignEpoch) return
        campaignBusy = false
        if (s.mode !== mode) return
        if (!admitted.ok || !admitted.value) { message('章節尚未解鎖，或無法讀取獨立戰役存檔'); return }
        campaignTicket = admitted.value
        campaignDefeatedBoss = null
        start()
      })
      return
    }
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
    // Explicit offline screening can evaluate locked candidate tiers without changing player unlocks.
    const basicDifficulty = difficultySelection && ui.previewDifficulty !== undefined
      ? resolveDifficultyPreview(ui.runMode, ui.previewDifficulty)
      : opts.screeningDifficulty === undefined ? undefined : resolveRunConfig(ui.runMode, opts.screeningDifficulty, true, difficultyIds)
    if (difficultySelection && (!basicDifficulty || (difficultyProgression && !unlockedDifficultyIds().includes(basicDifficulty.difficulty)))) return
    const difficulty = campaign ? resolveRunConfig('standard','d1',true,['d1']) : mastery?.run ?? basicDifficulty
    if (apex) {
      apexRecordRun++
      apexRecordStatus.value = undefined
      apexBest.value = recordStorage ? readApexPersonalBest(recordStorage, apex) : null
    }
    ending = false
    heroCastUntil = null
    heroCastPoseUntil = 0
    heroCastEffect = undefined
    deferredWorldEvent = null
    lowHealthDanger = false
    factionLivingReviewControls?.reset()
    stagedEnemyCoverageQa = undefined
    ui.bossPhaseReveal = null
    if (campaign) runReceiptId = campaignTicket?.runId ?? null
    else if (buildLab || apex || chapterSandbox || mastery || opts.screeningVariantShare !== undefined) runReceiptId = null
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
    endgameActive = endgameEnabled && (ui.runMode === 'endless-eclipse' || ui.runMode === 'chaos-arena' || ui.runMode === 'boss-rush')
    rush=endgameActive&&ui.runMode==='boss-rush'?createMythicRushRuntime(actor=>actor.mythicTrialActor===true):null
    if(rush)s.mythicRush=true
    ui.mythicRush=rush?.snapshot()
    ui.endgamePreview = undefined
    if (difficulty) s.difficulty = difficulty
    if (trial) s.heroTrialEncounter = getHeroTrialEncounter(trial)!
    if (buildLab) s.buildLab = true
    if (import.meta.env.DEV) {
      heroRigActionReview = null
      heroRigDisposableActor = null
    }
    mythicBossActor = null; mythicCleared = false
    if (mythic) s.apexMythicTrial = true
    s.directorSeed = apex?.seed ?? Math.floor(random() * 0x100000000)
    if (apex) { s.worldClock = 0; s.sceneFxClock = 0; lastCritical = false }
    if(eclipseChapter)s.eclipseWorld=createEclipseWorld(s.directorSeed)
    if(shatteredChapter)s.chapterWorld=createChapterWorld(s.directorSeed)
    lastHapticAt = -Infinity
    factions?.reset(difficulty?.unscaledModifiers)
    objectiveRuntime = !rush && isObjectiveModeId(ui.runMode)
      ? createObjectiveRuntime(ui.runMode, (_state, evaluation) => {
        if (s.mode === 'play' || s.mode === 'level') end(evaluation.status === 'victory')
      }, endgameActive ? { endlessAbyss: ui.runMode === 'endless-eclipse', chaosRotationSeed: ui.runMode === 'chaos-arena' ? s.directorSeed : undefined } : {})
      : null
    chaosDirector = ui.runMode === 'chaos-arena' ? createWaveDirector({ mode: 'chaos-arena', seed: s.directorSeed }) : null
    nextChaosAttempt = 0
    pendingObjectiveRelic = null
    nextRelicAttempt = 0
    if (apex || mastery || rush || objectiveRuntime) bossSequence = 0
    heroSpecialization = isSpecializationId(s.heroId)
      ? createHeroRosterAdapter(s, s.heroId, heroHooks, random)
      : createClassicHeroActive(s, s.heroId, heroHooks, factions)
    heroSpecialization?.reset()
    // Start decoding the GPU hero pass before the first Q, not on the cast frame.
    if (heroSpecialization) pixiVfx?.warm()
    hooks.content?.(s, { type: 'reset' })
    s.runMode = ui.runMode
    refreshEndgameDifficulty()
    s.cosmetic = displayProfile().equippedCosmetics[s.choice]
    const saved = metaStore?.get()
    const unlocked = !apex && saved?.status === 'ready' ? saved.state : null
    const research = apex?.snapshot.research ?? unlocked?.research
    const permanent = apex ? { power: research?.power ?? 0, vitality: research?.vitality ?? 0 } : metaStore
      ? { power: unlocked?.research.power ?? 0, vitality: unlocked?.research.vitality ?? 0 }
      : profileStore.get().upgrades
    if (s.hero) {
      s.hero.need = BALANCE.progression.initialXpByMode[s.runMode]
      const bonusHp = BALANCE.meta.research.vitality.benefitPerRank * permanent.vitality
      s.hero.damage *= 1 + BALANCE.meta.research.power.benefitPerRank * permanent.power
      s.hero.max += bonusHp
      s.hero.hp += bonusHp
      if (unlocked || apex) {
        const bonuses = unlocked?.bonuses ?? []
        const startBonuses = BALANCE.meta.startingBonuses
        s.xpGainMultiplier = 1 + (research?.insight ?? 0) * BALANCE.meta.research.insight.benefitPerRank
          + (bonuses.includes('ember-spark') ? startBonuses['ember-spark'].bonus : 0)
        s.pickupGainMultiplier = 1 + (research?.scavenging ?? 0) * BALANCE.meta.research.scavenging.benefitPerRank
          + (bonuses.includes('wanderer-kit') ? startBonuses['wanderer-kit'].bonus : 0)
        if (bonuses.includes('guardian-vow')) {
          const extra = Math.round(s.hero.max * startBonuses['guardian-vow'].bonus)
          s.hero.max += extra
          s.hero.hp += extra
        }
      }
    }
    installHallRun(s, apex?.snapshot.hall ?? hall.snapshot(buildLab && labHall && unlocked ? { ...unlocked, hall: labHall } : unlocked, s.heroId))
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
    if (chapterActor && chapterBattleId) audio.prepareBossAttackAudio?.(chapterBattleId)
    else if (bosses) audio.prepareBossAttackAudio?.(nextTimedBoss(s))
    // Initialize exploration only for a new expedition, never on picker close/resume.
    es2Audio?.setScene((activeTrial || buildLab) ? heroTrialScoreScene('calm', !!activeTrial, buildLab) : eclipseChapter?'total-eclipse':shatteredChapter?'shattered-heaven':endgameActive && s.runMode === 'chaos-arena' ? 'chaos' : endgameActive && s.runMode === 'endless-eclipse' ? 'abyss-endless' : apex ? trialScoreScene('calm', apex.ruleset) : difficultyScoreScene('calm', s.difficulty?.difficulty))
    screen('play')
    hooks.content?.(s, { type: 'start' })
    audio.playSfx('start')
    audio.resetBattleClock(0.06)
    message('幽暮之門已開啟')
    setScene(s, 0, false, hooks)
    if (mythic) {
      const hero = s.hero!
      mythicBossActor = bosses?.spawn(s, mythic.bossId, { x: hero.x + 245, y: hero.y }, hooks) ?? null
      if (!mythicBossActor) { screen('menu'); throw new Error('Mythic encounter failed to spawn') }
      s.cam.x = combatCameraTargetX(s, hero)
    } else if (!rush && !buildLab) spawnOpeningWave(s, factions ?? undefined)
    hud()
  }

  function chooseUpgrade(id: AbilityId): void {
    if (s.mode !== 'level' || !s.hero || ui.specialChoice || !ui.upgrades.some(up => up.id === id)) return
    // The shared reward dialog owns confirmation, including evolution picks.
    if (!applyUpgrade(s, id, hooks, contentRegistry, { evolutionSound: false })) return
    screen('play')
    audio.playSfx('reward-choice')
    flushRewardChoices()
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
    audio.playSfx('reward-choice')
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
    uiFoley('back')
    flushRewardChoices()
    hud()
  }

  function togglePause(feedback = true): void {
    if(rush?.snapshot().intermission)return
    if (s.mode === 'play') {
      if (feedback !== false) audio.playSfx('pause')
      screen('paused')
    } else if (s.mode === 'paused') {
      wakeAudio()
      if (feedback !== false) audio.playSfx('resume')
      audio.resetBattleClock(0.05)
      screen('play')
    }
  }

  function openSettings(): void {
    if (ui.settingsOpen) return
    resumeAfterSettings = s.mode === 'play'
    if (resumeAfterSettings) togglePause()
    else uiFoley('inspect')
    ui.settingsOpen = true
  }

  function closeSettings(): void {
    if (!ui.settingsOpen) return
    ui.settingsOpen = false
    if (resumeAfterSettings && s.mode === 'paused') togglePause()
    else uiFoley('back')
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
    writeMenuMeta(store => {
      const before = store.get().state
      const result = store.purchaseResearch(id)
      return { ok: result.ok, cue: researchCelebrationVariant(id, before, result.state) }
    }, value => finishPurchase(!!value?.ok, reason, value?.cue))
  }

  function refreshEndgameDifficulty(combatSeconds?: number): void {
    if (!endgameActive || !objectiveRuntime) return
    const next = objectiveRuntime.difficulty(combatSeconds), previous = s.endgameModifiers
    if (previous && previous.enemyHp === next.enemyHp && previous.enemyDamage === next.enemyDamage && previous.spawnFrequency === next.spawnFrequency && previous.activeModifier === next.activeModifier && previous.nextModifier === next.nextModifier && previous.nextModifierAt === next.nextModifierAt) return
    s.endgameModifiers = Object.freeze(next)
    ui.endgamePreview = s.endgameModifiers
  }

  function chooseMythicIntermission(kind: RushReward): boolean {
    const hero=s.hero
    if(!rush||!hero||s.mode!=='paused')return false
    const accepted=rush.chooseIntermission(kind,request=>commitRushReward(kind,request.healMissingFraction,hero,n=>healHero(s,n),()=>{
      const choice=pickUpgrades(hero,random,contentRegistry,s)[0]
      return !!choice&&applyUpgrade(s,choice.id,hooks,contentRegistry)
    },()=>{
      const pool=[...RELIC_BY_ID.values()].filter(relic=>!relic.cursed)
      const start=Math.floor(random()*pool.length)
      for(let i=0;i<pool.length;i++)if(acquireRelic(s,pool[(start+i)%pool.length]!.id))return true
      return false
    }))
    if(!accepted)return false
    ui.mythicRush=rush.snapshot();es2Audio?.setScene('exploration');screen('play');audio.playSfx('upgrade');hud();return true
  }

  function advance(dt: number): void {
    // Event choices are deliberate atomic transactions; gameplay cannot run
    // underneath the modal, even when the underlying screen is still 'play'.
    if (ui.worldEventChoice) return
    // Preserve gentle ambient life by default; keep the upgrade backdrop fully still when requested.
    s.worldClock += s.mode === 'play' || (s.mode === 'level' && ui.upgradeEffect === 'still') ? 0 : dt * 0.3
    if (s.mode !== 'play' || ((edition || campaign) && ending)) return
    if(rush?.snapshot().intermission){ui.mythicRush=rush.snapshot();screen('paused');hud();return}
    if (mythic && mythicCleared) { end(s.time <= BALANCE.bosses.mythicTrial.timeLimitSeconds); return }
    // New warnings and spawn pulses use the current frame's mutation or epoch.
    // Existing actors/tells keep their snapshots. Objective settlement still follows combat.
    const refreshLiveEndgame = endgameActive && objectiveRuntime ? refreshEndgameDifficulty : undefined
    step(s, dt, moveVector(keys, stick), hooks, contentRegistry, battleBossAdapter, factions ?? undefined, refreshLiveEndgame)
    if (mythic && !ending && (mythicCleared || s.time >= BALANCE.bosses.mythicTrial.timeLimitSeconds)) {
      end(mythicCleared && s.time <= BALANCE.bosses.mythicTrial.timeLimitSeconds)
      return
    }
    if(rush&&!ending){
      rush.tick(s.time-rush.snapshot().seconds)
      const snapshot=rush.snapshot();ui.mythicRush=snapshot
      if(snapshot.status==='victory'||snapshot.status==='defeat'){end(snapshot.status==='victory');return}
      if(snapshot.intermission&&s.mode==='play'){screen('paused');hud();return}
      const id=rush.nextBoss(),hero=s.hero
      if(id&&hero&&bosses&&s.mode==='play'){
        const actor=bosses.spawn(s,id,{x:hero.x+245,y:hero.y},hooks)
        if(actor&&rush.registerBoss(actor))bossSequence++
      }
    }
    // Count the simulated frame even if it opened an upgrade/treasure choice.
    // Use the authoritative combat clock, never the paused ambient clock.
    if (objectiveRuntime && (ui.mode === 'play' || ui.mode === 'level')) {
      objectiveRuntime.tick(s.time - objectiveRuntime.snapshot().seconds, true)
      refreshEndgameDifficulty()
      if (ui.mode === 'level') ui.objectiveProgress = objectiveRuntime.snapshot()
    }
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
    if(!rush)worldEvents?.tick()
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
          ...(endgameActive && s.endgameModifiers ? { cohortMultiplier: s.endgameModifiers.spawnFrequency / MODES['chaos-arena'].modifiers.spawnFrequency } : {}),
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
      const chapterMusic = liveBoss?.chapterBossId ? `chapter-${liveBoss.chapterBossId}-${liveBoss.bossPhase??1}` as const : undefined
      const mythicMusic = es2Audio && !adaptiveScoreFailed ? mythicScoreScene(!!mastery, liveBoss?.bossArtId, liveBoss?.bossPhase ?? 1) : undefined
      audio.setBossWarning?.(mythicMusic ? null : upcoming?.seconds ?? null)
      if (chapterActor && chapterBattleId) audio.prepareBossAttackAudio?.(chapterBattleId)
      else if (liveBoss?.bossArtId) audio.prepareBossAttackAudio?.(liveBoss.bossArtId)
      else if (upcoming?.bossId && bosses) audio.prepareBossAttackAudio?.(upcoming.bossId)
      audio.setBossTheme?.(liveBoss && !mythicMusic && !chapterMusic ? (liveBoss.bossArtId ?? 'abyss-monarch') : null, liveBoss?.bossPhase ?? 1)
      const living = countLivingEnemies(s.mobs, factions?.runtime.enemies)
      const phase = liveBoss ? 'boss' : living >= 16 ? 'combat' : 'calm'
      if (!liveBoss && !upcoming && audio.setBattleMood) {
        const elite = s.mobs.some(m => m.hp > 0 && m.elite) || factions?.runtime.enemies.some(m => m.hp > 0 && m.affix)
        audio.setBattleMood(elite ? 'elite' : living >= 32 ? 'intense' : living >= 16 ? 'combat' : 'exploration')
      }
      audio.setCombatIntensity(phase)
      setAdaptiveScore(
        !!chapterMusic || !!mythicMusic || (!(liveBoss && audio.setBossTheme) && !(upcoming && audio.setBossWarning)),
      )
      es2Audio?.setScene(chapterMusic ?? mythicMusic ?? (phase === 'boss' ? 'boss' : (activeTrial || buildLab) ? heroTrialScoreScene(phase, !!activeTrial, buildLab) : eclipseChapter?'total-eclipse':shatteredChapter?'shattered-heaven':endgameActive && s.runMode === 'chaos-arena' ? 'chaos' : endgameActive && s.runMode === 'endless-eclipse' ? 'abyss-endless' : apex ? trialScoreScene(phase, apex.ruleset) : difficultyScoreScene(phase, s.difficulty?.difficulty)))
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

  function closeWorldEvent(): void {
    if (!ui.worldEventChoice) return
    ui.worldEventChoice = null; uiFoley('back'); flushRewardChoices()
  }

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
    get chapterBossQa() {
      if (!chapterQaEnabled()) return undefined
      const snapshot=chapterActor?.snapshot(s)
      if(!snapshot)return undefined
      return {id:snapshot.actor.chapterBossId,phase:snapshot.actor.bossPhase??1,hp:snapshot.actor.hp,
        warning:snapshot.warning?.id??null,damageTaken:s.damageTaken,legacy:!!s.combatTelemetry.bossTimings.legacy,score:es2Audio?.scene??null}
    },
    stageChapterBossQa() {
      if(!chapterQaEnabled()||!chapterActor||!chapterArt||s.mode!=='play'||!s.hero||s.bossSpawned)return false
      // QA only: move to the original standard boss deadline and suppress
      // background waves. The ordinary step still performs the real spawn.
      s.time=getMode('standard').bossAt
      s.mobs=[];s.enemyShots=[];s.shots=[];s.swipes=[]
      factions?.reset()
      s.spawnT=9000;s.hero.attack=9000;s.hero.inv=0
      if(s.chapterWorld){s.chapterWorld.nextAt=Infinity;s.chapterWorld.hazard=undefined}
      if(s.eclipseWorld){s.eclipseWorld.nextAt=Infinity;s.eclipseWorld.hazard=undefined}
      return true
    },
    hitChapterBossQa(fraction=4) {
      if(!chapterQaEnabled()||s.mode!=='play'||!Number.isFinite(fraction)||fraction<=0||fraction>4)return false
      const actor=chapterActor?.snapshot(s)?.actor
      if(!actor||actor.hp<=0)return false
      hit(s,actor,actor.max*fraction,hooks)
      return true
    },
    level() { if (!apex && s.hero) addXp(s, s.hero.need, hooks) },
    prepareEvolution(id: EvolutionId) {
      if (apex || !s.hero || s.mode !== 'play') return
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
      if (apex) return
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
    get heroCanvasRecoil() {
      const hero = import.meta.env.DEV ? s.hero : undefined
      if (!hero || s.mode !== 'play' || peekHeroVisualPose(s, hero) !== 'hurt') return undefined
      const impact = sampleHeroImpact(hero, s.worldClock)
      return impact ? { direction: peekHeroBodyDirection(hero), phase: impact.progress } : undefined
    },
    get heroSpecialAimDirection() { return import.meta.env.DEV && s.hero ? readHeroSpecialAimDirection(s.hero) : undefined },
    get heroSpecialCanvasReady() {
      return import.meta.env.DEV && s.hero ? liveCanvasHeroReview?.isQReady?.(s.heroId, readHeroSpecialAimDirection(s.hero)) : undefined
    },
    get heroSpecialVisualDirection() { return import.meta.env.DEV && s.hero ? peekHeroSpecialVisualDirection(s, s.hero) : undefined },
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
      if (apex || window.location.search.indexOf('showcase=1') < 0 || s.mode !== 'play' ||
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
      if (apex) return false
      const hero = s.hero
      if (!import.meta.env.DEV || typeof window === 'undefined' ||
          new URLSearchParams(window.location.search).get('heroActiveVideoQa') !== '1' ||
          s.mode !== 'play' || !hero || !heroSpecialization || heroSpecialization.snapshot().cooldown > 0 ||
          (scene === 'movement' && !heroRigActionQaEnabled() && !heroCanvasQaEnabled())) return false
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
      if (apex) return false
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
      if (apex) return
      const hero = s.hero
      if (!hero) return
      hero.strike = 0.29
      s.swipes.push({ x: hero.x, y: hero.y, a: 0, life: 0.29, max: 0.29, r: 75 })
      impact(s, hero.x + 80, hero.y, 45)
    },
    captureBossPhase(phase: 2 | 3) {
      if (apex || !import.meta.env.DEV || typeof window === 'undefined' || !s.hero || s.mode !== 'play' || !bosses) return false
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
      if (apex || !bossRigHurtQaEnabled() || !bosses || s.mode !== 'play' || !s.hero || !boss ||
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
      if (apex || !bossRigDeathQaEnabled() || !bosses || s.mode !== 'play' || !s.hero ||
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
      if (apex || !bossRigDeathQaEnabled() || !boss?.bossArtId || !boss.bossPhase || !bosses) return null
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
      if (apex || !import.meta.env.DEV || !bossRigQaEnabled()) return false
      bossRigFramingModeQa = wide ? 'fit' : undefined
      bossRigQaFrame = null
      return true
    },
    get bossRigQa() { return bossRigQaEnabled() && bossRigQaFrame?.frame === frameDrawn ? bossRigQaFrame : null },
    stageBossRigQa(id, phase) {
      if (apex || !bossRigQaEnabled() || !bosses || !Object.hasOwn(BOSS_DEFINITIONS, id)) return false
      const boss = stageShowcaseBoss(phase, id)
      if (boss?.bossArtId !== id || boss.bossPhase !== phase) return false
      if (bossRigDeathQaEnabled() || bossRigHurtQaEnabled()) bossRigCombatActorQa = boss
      if (phase === 2 && supportsBossP2ArtQa(id) && bossP2ArtQaEnabled()) bossP2ArtActorQa = boss
      return true
    },
    stageBossRigCandidateQa(id, phase) {
      if (apex || !bossRigQaEnabled() || !bosses) return false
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
    showcaseBoss(phase: 1 | 2 | 3 = 1) {
      if (apex) return
      const hero = s.hero
      if (!hero || s.mode !== 'play' || ![1, 2, 3].includes(phase)) return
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

  // Define a lazy read-only test snapshot only in DEV, not on the production
  // API. Eager object spreads would sample before a hero enters Battle.
  if (import.meta.env.DEV) Object.defineProperty(testApi, 'heroCanvasBasicProjectiles', {
    get(): TestApi['heroCanvasBasicProjectiles'] {
      return s.mode === 'play' && !ui.worldEventChoice && s.hero &&
        peekHeroSpecialVisualDirection(s, s.hero) === undefined
        ? peekBasicProjectilePaint(s.hero, s.worldClock) : undefined
    },
  })
  if (import.meta.env.DEV) Object.defineProperty(testApi, 'heroCanvasTerminalFacing', {
    get(): TestApi['heroCanvasTerminalFacing'] {
      if (s.mode === 'result') return settledCanvasFacing && { ...settledCanvasFacing }
      return s.mode === 'play' && s.hero ? peekHeroCanvasTerminalFacing(s.hero) : undefined
    },
  })
  if (import.meta.env.DEV) Object.defineProperty(testApi, 'heroCanvasSpacing', {
    get(): TestApi['heroCanvasSpacing'] {
      const h = s.hero
      if (!h || s.mode !== 'play') return undefined
      const targets: { x: number; y: number; radius: number }[] = []
      for (const mob of s.mobs)
        if (mob.hp > 0) targets.push({ x: mob.x, y: mob.y, radius: mob.r })
      for (const mob of factions?.runtime.enemies ?? [])
        if (mob.hp > 0) targets.push({ x: mob.x, y: mob.y, radius: mob.radius })
      return {
        range: h.range,
        aiming: previewBasicAttackAim(s, h, factions ?? undefined) !== undefined,
        pose: peekHeroVisualPose(s, h),
        targets: targets.sort((a,b) => (a.x-h.x)**2+(a.y-h.y)**2 - ((b.x-h.x)**2+(b.y-h.y)**2)).slice(0,24),
      }
    },
  })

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
    // Removing the audio prompt can move lobby controls before the click completes.
    const deferControlWake = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false
      const button = target.closest('button')
      return !!button && (button.matches('[data-es2-audio-unlock], [data-es2-audio-on-click]') ||
        !!button.closest('.es2-top-actions')?.querySelector('[data-es2-audio-unlock]'))
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (ui.settingsOpen) {
        if (e.code === 'Escape') { e.preventDefault(); closeSettings() }
        return
      }
      if ((e.code === 'Enter' || e.code === 'Space') && deferControlWake(e.target)) return
      if (((s.mode === 'menu' || s.mode === 'result') && (audio.musicOn || audio.sfxOn)) || s.mode === 'play') wakeAudio()
      if (s.mode === 'play' && PREVENT_DEFAULT_KEYS.includes(e.code)) e.preventDefault()
      if (s.mode === 'play') keys[e.code] = true
      if (e.repeat) return
      if (e.code === 'Space' && s.mode === 'play') gameplay.dash()
      if (e.code === 'KeyP' || e.code === 'Escape') togglePause()
      const n = upgradeKeyIndex(e.code)
      if (s.mode === 'level' && ui.specialChoice) {
        const choice = ui.specialChoice.items[n]
        if (choice) gameplay.chooseTreasure(choice.id)
      } else {
        const pick = ui.upgrades[n]
        if (s.mode === 'level' && pick) gameplay.chooseUpgrade(pick.id)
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
    const onForeground = (): void => {
      if (doc.hidden) return
      if (es2Audio) es2Audio.restore()
      else audio.recover?.(true)
    }
    const onVisibility = (): void => {
      if (doc.hidden) {
        if (import.meta.env.DEV) cancelTerminalPresentation()
        onBlur()
        if (es2Audio) es2Audio.interrupt()
        else audio.interrupt()
      } else onForeground()
    }
    const onPageHide = (): void => {
      if (import.meta.env.DEV) cancelTerminalPresentation()
      onBlur()
      if (es2Audio) es2Audio.interrupt()
      else audio.interrupt()
    }
    // Mouse activation begins at pointerdown; touch/pen activation occurs on
    // pointerup. Starting resume on touch-down can leave a restricted promise
    // pending before the browser has granted transient user activation.
    const onPointerDown = (e: PointerEvent): void => {
      if (e.pointerType !== 'touch' && e.pointerType !== 'pen' && !deferControlWake(e.target)) wakeAudio()
    }
    const onPointerUp = (e: PointerEvent): void => {
      if ((e.pointerType === 'touch' || e.pointerType === 'pen') && !deferControlWake(e.target)) wakeAudio()
    }
    const stopUiFeedback = attachUiFeedback(doc, {
      wake: wakeAudio, play: (...args) => audio.playSfx(...args), es5: es5Ui,
    })
    win.addEventListener('keydown', onKeyDown)
    win.addEventListener('keydown', onMovementKeyDown, true)
    win.addEventListener('keyup', onKeyUp, true)
    win.addEventListener('blur', onBlur)
    win.addEventListener('pagehide', onPageHide)
    win.addEventListener('pageshow', onForeground)
    doc.addEventListener('visibilitychange', onVisibility)
    doc.addEventListener('pointerdown', onPointerDown, true)
    doc.addEventListener('pointerup', onPointerUp, true)
    return () => {
      win.removeEventListener('keydown', onKeyDown)
      win.removeEventListener('keydown', onMovementKeyDown, true)
      win.removeEventListener('keyup', onKeyUp, true)
      win.removeEventListener('blur', onBlur)
      win.removeEventListener('pagehide', onPageHide)
      win.removeEventListener('pageshow', onForeground)
      doc.removeEventListener('visibilitychange', onVisibility)
      doc.removeEventListener('pointerdown', onPointerDown, true)
      doc.removeEventListener('pointerup', onPointerUp, true)
      stopUiFeedback()
    }
  }

  function mount(canvas: HTMLCanvasElement, minimap: HTMLCanvasElement | null): () => void {
    if (opts.hostOwnsAudio) {
      ui.musicOn = audio.musicOn; ui.musicVolume = audio.musicVolume
      ui.sfxOn = audio.sfxOn; ui.sfxVolume = audio.sfxVolume
      ui.audioUnlocked = audio.unlocked
    }
    if (edition) refreshMeta()
    void refreshCampaignArchive()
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
    // The new Canvas assets belong to the ordinary DEV Battle actor. The
    // historical rig review is an isolated reference, never an art input.
    if (import.meta.env.DEV && directionalAnimationsEnabled() && !bossRigQaEnabled()) {
      void import('./render/es4-hero-canvas-review').then(({ createHeroCanvasReview }) => {
        if (!unmounted) assets.canvasHeroReview = liveCanvasHeroReview = createHeroCanvasReview()
      }).catch(error => console.warn('Hero Canvas review unavailable', error))
    } else if (import.meta.env.DEV && bossRigQaEnabled() && (automaticBattleRigsQa() || directionalAnimationsEnabled())) {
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
    prepareNamedBossVisual = id => { void assets.productionWorld?.namedBosses?.ready(id) }
    let disposeApprovedFactionDefeats: (() => void) | undefined
    let primeFactionDefeatReview: (() => void) | undefined
    if (factions) {
      assets.factions = factions
      if (import.meta.env.DEV) {
        const explicitDeathQa = typeof window !== 'undefined' &&
          new URLSearchParams(window.location.search).get('es3FactionDeathQa') === '1'
        if (explicitDeathQa || automaticBattleRigsQa()) {
          primeFactionDefeatReview = () => {
            const artwork = assets.factionArtwork
            if (!artwork || (!explicitDeathQa && (presentationPolicy?.reduceMotion ?? assets.prefersReducedMotion()))) return
            primeFactionDefeatReview = undefined
            void loadFactionDeathReviewArt(artwork).catch(error => console.warn('Faction death review unavailable', error))
          }
        }
      }
    }
    if (import.meta.env.VITE_ES5_EDITION === '1') prepareLegacyBossVisual = () => prepareLegacyBossArtwork(assets.art.boss)
    let warmed = false
    warmBattleRenderer = () => {
      if (warmed) return
      warmed = true
      preloadCombatArt()
      assets.productionHeroes = loadProductionHeroes()
      if ((import.meta.env.DEV || import.meta.env.VITE_ES5_EDITION === '1') && chapterActor && chapterBattleId) {
        chapterReadiness = import('./content/chapters/art-admission').then(m => m.loadChapterBattleArt(chapterBattleId)).then(body=>{
          if(unmounted){body.dispose();return false}
          chapterArt=body
          assets.chapterBoss={body,snapshot:chapterActor.snapshot}
          return true
        }).catch(error=>{console.warn('Chapter boss art unavailable',error);return false})
      }
      if (factions) {
        assets.factionArtwork = loadProductionFactionArt()
        if (import.meta.env.PROD) disposeApprovedFactionDefeats = armApprovedFactionDefeats(assets.factionArtwork)
        if (localEs5Host && opts.screeningVariantShare) {
          audio.prepareEs5VariantAudio?.()
          evolvedReadiness = loadFactionVariantReviewArt(assets.factionArtwork).then(() => {
            if (!unmounted) evolvedArtReady = true
            return !unmounted
          }, error => {
            console.warn('Faction variant review unavailable', error)
            return false
          })
        }
        if (import.meta.env.PROD || (import.meta.env.DEV && automaticBattleRigsQa())) {
          const factionArtwork = assets.factionArtwork
          void import('./render/es2/faction-living-review').then(({ armFactionLivingReviewRequests }) => {
            if (!unmounted) factionLivingReviewControls = armFactionLivingReviewRequests(factionArtwork)
          }).catch(error => console.warn('Faction living art review unavailable', error))
        }
        if (import.meta.env.DEV) primeFactionDefeatReview?.()
      }
    }
    if (s.hero) warmBattleRenderer()
    if (contentRegistry.packs.some(pack => pack.effects?.length)) assets.content = contentRegistry
    if (bosses) assets.bosses = bosses
    assets.cameraShakeEnabled = () => ui.cameraShake
    assets.heroHpBarEnabled = () => ui.heroHpBar
    assets.heroXpBarEnabled = () => ui.heroXpBar
    assets.presentation = () => presentationPolicy
    if (import.meta.env.DEV) assets.canvasHeroTerminal = terminalPresentation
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
      gameplay.advance(dt)
      // The ES2 lobby/Hall has an opaque fullscreen background. Never paint
      // an invisible battlefield there; audio and the existing rAF stay live.
      if (s.mode !== 'menu') {
        frameDrawn++
        if (import.meta.env.DEV) {
          assets.phoneArtObserver = s.mode === 'play' ? phoneArtObserver : undefined
          primeFactionDefeatReview?.()
          if (s.mode === 'play' && s.hero && ui.heroSpecial && ui.heroSpecial.cooldown <= 1.25 &&
              !ui.settingsOpen && !canvas.ownerDocument.hidden &&
              !(presentationPolicy?.reduceMotion ?? assets.prefersReducedMotion()) &&
              peekHeroSpecialVisualDirection(s, s.hero) === undefined)
            assets.canvasHeroReview?.primeQ?.(s.heroId, readHeroSpecialAimDirection(s.hero))
          if (ui.resultCanvasPending && !terminalPresentation?.beforePaint(t, s.hero, s.mode === 'result' &&
              !ui.settingsOpen && !canvas.ownerDocument.hidden && !(presentationPolicy?.reduceMotion ?? assets.prefersReducedMotion())))
            cancelTerminalPresentation()
        }
        drawFrame(ctx, s, dpr, assets)
        if (s.hero && mini && frameDrawn % 7 === 0) drawMiniMap(mini, s, assets)
      }
      if (es2Audio && adaptiveScoreActive) es2Audio.tick(audioMode(s.mode))
      else audio.tick(audioMode(s.mode))
      raf = requestAnimationFrame(frame)
    }
    resizeRenderer = resize
    addEventListener('resize', resize)
    resize()
    const unlisten = listen()
    if (import.meta.env.DEV || !edition) window.__test = testApi
    raf = requestAnimationFrame(frame)
    return () => {
      unmounted = true
      cancelAnimationFrame(raf)
      assets.heroSkeleton?.clear()
      if (import.meta.env.DEV) {
        cancelTerminalPresentation()
        assets.canvasHeroReview?.clear()
        if (liveCanvasHeroReview === assets.canvasHeroReview) liveCanvasHeroReview = undefined
      }
      assets.pixiVfx?.dispose()
      if (pixiVfx === assets.pixiVfx) pixiVfx = undefined
      resizeRenderer = () => {}
      warmBattleRenderer = () => {}
      prepareLegacyBossVisual = () => {}
      prepareNamedBossVisual = () => {}
      if (import.meta.env.VITE_ES5_EDITION === '1') disposeLegacyBossArtwork(assets.art.boss)
      assets.productionWorld?.namedBosses?.dispose()
      evolvedRendererEpoch++
      campaignEpoch++; campaignTicket=null; campaignBusy=false
      chapterActor?.reset()
      chapterArt?.dispose()
      chapterArt=undefined
      chapterReadiness=undefined
      waitingForChapterStart=false
      ui.chapterArtStatus=undefined
      evolvedReadiness = undefined
      evolvedArtReady = false
      waitingForEvolvedStart = false
      ui.evolvedArtStatus = undefined
      removeEventListener('resize', resize)
      unlisten()
      bossRigQaFrame = null
      enemyRigQa = undefined
      if (import.meta.env.DEV) phoneArtObserver = undefined
      disposeApprovedFactionDefeats?.()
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
      if (!opts.hostOwnsAudio) audio.dispose()
    }
  }

  const devShowcase = (): boolean => !apex && import.meta.env.DEV && typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('content-showcase') === '1'

  const gameplay = {
    advance: scoped(advance),
    start: scoped(start),
    chooseUpgrade: scoped(chooseUpgrade),
    chooseTreasure: scoped(chooseTreasure),
    cancelTreasure: scoped(cancelTreasure),
    rerollTreasureChoice: scoped(rerollTreasureChoice),
    openWorldEvent: scoped(openWorldEvent),
    chooseWorldEvent: scoped(chooseWorldEvent),
    dash: scoped(() => heroDash(s, hooks)),
  }
  return {
    ...(chapterSandbox ? { chapterSandbox: true as const } : {}),
    ...(campaign ? { campaignChapter: campaign.id } : {}),
    ...(apex ? { apexChallenge: apex } : {}),
    get apexPersonalBest() { return apex ? apexBest.value : undefined },
    get apexRecordStatus() { return apexRecordStatus.value },
    ...(buildLab ? { buildLab: {
      configureHall(progress: HallProgress) {
        if (s.mode !== 'menu' || ui.settingsOpen) return false
        const saved = metaStore?.get().state
        if (!saved || saved.version !== 4 || saved.cloudWallet || !validHall(progress, saved)) return false
        labHall = cloneHall(progress)
        uiFoley('change')
        return true
      },
      upgrade(id: AbilityId) {
        if (s.mode !== 'play' || !s.hero || ui.settingsOpen) return false
        const ok = applyUpgrade(s, id, hooks, contentRegistry)
        if (ok) {
          if (!EVOLUTIONS.some(evolution => evolution.id === id) && contentRegistry.getAbility(id)?.kind !== 'evolution') uiFoley('change')
          hud()
        }
        else uiFoley('deny')
        return ok
      },
      spawnTarget(type: Exclude<import('./types').MobType, 'boss'> | FactionKind | BossId) {
        if (s.mode !== 'play' || !s.hero || ui.settingsOpen) return false
        const distance = BALANCE.enemies.initialSpawnRadius
        let ok = false
        // Named BOSS spawns already own their entrance audio; do not layer a UI cue.
        if (['slime', 'bat', 'goblin', 'golem', 'warlock'].includes(type)) {
          ok = !!spawnMob(s, undefined, factions?.runtime.enemies.length ?? 0,
            { type: type as Exclude<import('./types').MobType, 'boss'>, elite: false }, 'opening')
        } else if (factions && Object.hasOwn(ENEMY_DEFINITIONS, type)) {
          const point = clearSpawnPoint(s, random() * Math.PI * 2, distance)
          ok = !!point && !!factions.spawn(s, type as FactionKind, point.x, point.y)
        } else if (bosses && Object.hasOwn(BOSS_DEFINITIONS, type)) {
          const point = clearSpawnPoint(s, random() * Math.PI * 2, distance, distance, 48)
          const spawned = !!point && !!bosses.spawn(s, type as BossId, point, hooks)
          if (!spawned) uiFoley('deny')
          return spawned
        }
        uiFoley(ok ? 'confirm' : 'deny')
        return ok
      },
      reset() {
        if (s.mode !== 'play' || !s.hero || ui.settingsOpen) return false
        start()
        return true
      },
      finish() { if (s.mode === 'play') end(false) },
    } } : {}),
    ...(import.meta.env.DEV ? {
      setPhoneArtObserver: (observe?: ObserveEnemyArt) => { phoneArtObserver = observe },
      readPhoneSceneCounters: () => pixiVfx?.stats(),
    } : {}),
    ...(!edition && !opts.profileStore && hall.allowsWallet && (!unlockedPlaytest || emulator) ? { cloudWallet: {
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
    advance: gameplay.advance,
    listen,
    mount,
    enableMenuAudio() { if (s.mode === 'menu' && audio.musicOn) wakeAudio() },
    ...(difficultySelection ? { selectDifficulty(difficulty: DifficultyId) {
      if (s.mode !== 'menu' || ui.previewDifficulty === difficulty || !resolveDifficultyPreview(ui.runMode, difficulty)
        || (difficultyProgression && !unlockedDifficultyIds().includes(difficulty))) return
      ui.previewDifficulty = difficulty
      wakeAudio()
      audio.playSfx(`difficulty-${difficulty}`)
    } } : {}),
    selectRunMode(mode: RunModeId, feedback = true) {
      if (apex || buildLab || mastery || campaign || chapterSandbox || s.mode !== 'menu' || !isRunModeId(mode)) return
      saveSelection('eclipseSelectedRunMode', mode)
      s.runMode = mode
      if (ui.runMode === mode) return
      ui.runMode = mode
      if (feedback) { wakeAudio(); audio.playSfx('select') }
    },
    buyPermanentUpgrade(id: PermanentUpgrade) {
      if (apex || buildLab || campaign || s.mode !== 'menu' || !walletReady()) return
      if (metaStore) {
        purchaseHallResearch(id, '永久研究未完成：儲存失敗或條件不足')
      } else {
        const ok = profileStore.buyUpgrade(id)
        const rank = profileStore.get().upgrades[id]
        finishPurchase(ok, '餘燼不足或已達最高階', hallRankVariant(rank, BALANCE.meta.research[id].maxRank, false))
      }
    },
    purchaseResearch(id: string) {
      if (apex || buildLab || s.mode !== 'menu' || !walletReady() || !metaStore) return
      purchaseHallResearch(id, '研究未解鎖或儲存失敗')
    },
    purchaseTalent(id: string, expectedRank: number) {
      if (apex || buildLab || !metaStore || !hall.canEdit(s.mode, walletAccount)) return
      const heroId = s.heroId
      writeMenuMeta(store => {
        const before = store.get().state
        const result = store.purchaseTalent(id, heroId, expectedRank)
        return { ok: result.ok, cue: talentCelebrationVariant(id, heroId, before, result.state) }
      }, value => finishPurchase(!!value?.ok, '研究未解鎖或儲存失敗', value?.cue))
    },
    setHallAttunement(universal: string[], signature: string | null, resonance: string | null) {
      if (apex || buildLab || !metaStore || !hall.canEdit(s.mode, walletAccount)) return
      const heroId = s.heroId
      const selected = [...universal]
      writeMenuMeta(store => {
        const before = store.get().state
        const result = store.setHallAttunement(heroId, selected, signature, resonance)
        return { ok: result.ok, cue: attunementCelebrationVariant(heroId, before, result.state) }
      }, value => {
        if (value?.ok) {
          refreshMeta()
          if (value.cue !== undefined) audio.playSfx('upgrade', value.cue)
          else audio.playSfx('select')
        } else { message('研究未解鎖或儲存失敗'); audio.playSfx('deny', 1) }
      })
    },
    purchaseEquipment(id: string) {
      if (apex || buildLab || s.mode !== 'menu' || !walletReady() || !metaStore) return
      writeMenuMeta(store => store.purchaseEquipment(id).ok, ok => finishPurchase(!!ok, '裝備未解鎖或儲存失敗', HALL_UPGRADE.equipment))
    },
    purchaseBonus(id: string) {
      if (apex || buildLab || s.mode !== 'menu' || !walletReady() || !metaStore) return
      writeMenuMeta(store => store.purchaseBonus(id).ok, ok => finishPurchase(!!ok, '祝福未解鎖或儲存失敗', HALL_UPGRADE.blessing))
    },
    selectCosmetic(hero: JobId, skin: CosmeticId) {
      if (apex || buildLab || s.mode !== 'menu') return
      if (metaStore) {
        writeMenuMeta(store => store.selectCosmetic(hero, skin).ok, ok => {
          if (ok) { refreshMeta(); audio.playSfx('select') }
          else { message('造型尚未解鎖或儲存失敗'); audio.playSfx('deny') }
        })
      } else {
        const ok = profileStore.selectCosmetic(hero, skin)
        if (ok) { refreshMeta(); audio.playSfx('select') }
        else audio.playSfx('deny')
      }
    },
    resetProgress() {
      if (apex || buildLab || campaign || s.mode !== 'menu' || !walletReady()) return
      const finish = (ok: boolean | null) => {
        if (!ok) { message('永久資料無法安全重置，原有紀錄已保留'); return }
        profileStore.reset()
        refreshMeta()
        audio.playSfx('scene')
      }
      if (metaStore) writeMenuMeta(store => store.reset().ok, finish)
      else finish(true)
    },
    selectJob(job: JobId) { selectHero(job) },
    selectHero,
    activateHeroSpecial: scoped(() => {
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
    }),
    start() {
      if (apex) {
        if (s.mode !== 'menu' && s.mode !== 'result') return
        apexRng = seeded(apex.seed)
      }
      gameplay.start(s.mode === 'result' ? activeTrial : null)
    },
    chooseMythicIntermission,
    openWorldEvent: gameplay.openWorldEvent,
    chooseWorldEvent: gameplay.chooseWorldEvent,
    ...(trialPreview ? { startHeroTrial(tier: HeroTrialTier = 1) {
      if (s.mode !== 'menu' || ui.settingsOpen || metaStore?.get().status !== 'ready') return false
      const id: HeroTrialId = `hero-trial:${s.heroId}:${tier}`
      if (!getHeroTrialCriteria(id)) return false
      trialReturnMode = ui.runMode
      gameplay.start(id)
      return ui.mode === 'play'
    } } : {}),
    closeWorldEvent,
    chooseUpgrade: gameplay.chooseUpgrade,
    chooseTreasure: gameplay.chooseTreasure,
    cancelTreasure: gameplay.cancelTreasure,
    rerollTreasureChoice: gameplay.rerollTreasureChoice,
    togglePause,
    dash: gameplay.dash,
    toggleMusic() {
      ui.musicOn = audio.toggleMusic(audioMode(s.mode))
      ui.audioUnlocked = audio.unlocked
      ui.musicVolume = audio.musicVolume
    },
    toggleSfx() {
      ui.sfxOn = audio.toggleSfx()
      if (ui.sfxOn) uiFoley('change')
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
      campaignEpoch++; campaignTicket=null; campaignBusy=false
      chapterActor?.reset()
      delete s.eclipseWorld
      delete s.chapterWorld
      factionLivingReviewControls?.reset()
      stagedEnemyCoverageQa = undefined
      if (s.mode !== 'menu') audio.playSfx('scene')
      ui.worldEventChoice = null
      ui.worldEventMarkers = []
      worldEvents?.reset()
      if (mythic) { bosses?.reset(s); mythicBossActor = null; mythicCleared = false }
      if(rush){rush.withdraw();bosses?.reset(s);rush=null;ui.mythicRush=undefined}
      chaosDirector = null
      pendingObjectiveRelic = null
      objectiveRuntime = null
      ui.objectiveProgress = null
      ui.endgamePreview = undefined
      endgameActive = false
      delete s.abyssHazard
      heroSpecialization = null
      ui.heroSpecial = null
      activeTrial = null
      delete s.heroTrialEncounter
      ui.heroTrialProgress = null
      ui.heroTrialResult = null
      if (trialReturnMode) s.runMode = trialReturnMode
      trialReturnMode = null
      syncMenuSelection()
      delete s.oathWorld
      screen('menu')
    },
    setStick(v) { stick = v ?? { x: 0, y: 0 } },
  }
}

