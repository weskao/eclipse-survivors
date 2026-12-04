import { afterEach, describe, expect, it, vi } from 'vitest'
import { isIntegratedPlaytestEnabled, openIntegratedMastery, openIntegratedPlaytest } from './integrated-playtest'

afterEach(()=>vi.unstubAllEnvs())

function isolated() {
  vi.stubEnv('DEV',true); vi.stubEnv('VITE_ES5_INTEGRATED','1');vi.stubEnv('VITE_ES2_UNLOCKED','1')
  vi.stubEnv('VITE_ES4_HALL','1');vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR','0')
}

describe('single ES5 local launcher',()=>{
  it('requires an isolated development run and never opens production or emulator games',()=>{
    isolated(); expect(isIntegratedPlaytestEnabled()).toBe(true)
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR','1')
    expect(openIntegratedPlaytest('chapter-iv')).toBeNull()
    isolated(); vi.stubEnv('DEV',false)
    expect(openIntegratedPlaytest('expedition')).toBeNull()
  })
  it('opts in to endgame candidates only for the endgame launcher and never needs a second command',()=>{
    isolated(); vi.stubEnv('VITE_ES5_ENDGAME','0')
    const endgame = openIntegratedPlaytest('endgame')!
    const ordinary = openIntegratedPlaytest('expedition')!
    expect(endgame.ui.runMode).toBe('endless-eclipse')
    for (const engine of [endgame, ordinary]) {
      engine.state.W=1024; engine.state.H=720
      engine.selectRunMode('endless-eclipse')
      engine.start()
    }
    expect(endgame.state.endgameModifiers).toBeDefined()
    expect(ordinary.state.endgameModifiers).toBeUndefined()
    expect(endgame.cloudWallet).toBeUndefined()
  })
  it('opens a dedicated D0/D1/D2 difficulty lobby without exposing it to unrelated runs',()=>{
    isolated(); vi.stubEnv('VITE_ES5_ASCENSION','0')
    const trial=openIntegratedPlaytest('difficulty')!
    expect(trial.ui.previewDifficulty).toBe('d1')
    expect(trial.ui.difficultyUnlocks).toEqual(['d0','d1'])
    expect(trial.cloudWallet).toBeUndefined()
    const endgame=openIntegratedPlaytest('endgame')!
    expect(endgame.ui.previewDifficulty).toBeUndefined()
    expect(openIntegratedPlaytest('expedition')!.ui.previewDifficulty).toBeUndefined()
  })
  it('isolates the mastery boss from ordinary difficulty progression',()=>{
    isolated()
    const trial=openIntegratedPlaytest('mastery-d3')!
    const ordinary=openIntegratedPlaytest('difficulty')!
    expect(trial.ui.masteryPreview).toEqual({difficulty:'d3',bossId:'frost-sovereign'})
    expect(trial.ui.previewDifficulty).toBeUndefined()
    expect(ordinary.ui.masteryPreview).toBeUndefined()
  })
  it('opens D4 with selected compatible oaths, while retaining the shared development gate',()=>{
    isolated()
    const selection={difficulty:'d4',bossId:'infernal-titan',oaths:['barren-land']} as const
    const trial=openIntegratedMastery(selection)!
    expect(trial.ui.masteryPreview).toEqual({difficulty:'d4',bossId:'infernal-titan'})
    trial.state.W=1024;trial.state.H=720;trial.start()
    expect(trial.state.difficulty).toMatchObject({difficulty:'d4',healingMultiplier:.8,oaths:['barren-land']})
    vi.stubEnv('DEV',false)
    expect(openIntegratedMastery(selection)).toBeNull()
  })
  it('starts the evolved enemy candidate in a dedicated D2 run',()=>{
    isolated()
    const trial=openIntegratedPlaytest('evolved-enemies')!
    trial.state.W=1024;trial.state.H=720;trial.start()
    expect(trial.state.difficulty?.difficulty).toBe('d2')
    expect(trial.cloudWallet).toBeUndefined()
    const ordinary=openIntegratedPlaytest('expedition')!
    ordinary.state.W=1024;ordinary.state.H=720;ordinary.start()
    expect(ordinary.state.difficulty).toBeUndefined()
  })
  it('launches the hero trial and reward-free Build Lab from the same local launcher',()=>{
    isolated()
    const lab=openIntegratedPlaytest('build-lab')!
    const trial=openIntegratedPlaytest('hero-trials')!
    expect(lab.buildLab).toBeDefined()
    expect(lab.startHeroTrial).toBeUndefined()
    expect(trial.startHeroTrial).toBeDefined()
    expect(trial.buildLab).toBeUndefined()
    expect(lab.cloudWallet).toBeUndefined()
    expect(trial.cloudWallet).toBeUndefined()
  })
  it('selects both chapters distinctly without leaking their state into ordinary expeditions',()=>{
    isolated()
    expect(openIntegratedPlaytest('apex')).toBeNull() // Choose an Apex ruleset in its own embedded panel first.
    const chapter3=openIntegratedPlaytest('chapter-iii')!
    const chapter=openIntegratedPlaytest('chapter-iv')!
    const ordinary=openIntegratedPlaytest('expedition')!
    chapter.state.W=1024;chapter.state.H=720;ordinary.state.W=1024;ordinary.state.H=720
    chapter3.state.W=1024;chapter3.state.H=720
    chapter3.start();chapter.start();ordinary.start()
    expect(chapter3.state.chapterWorld).toBeDefined()
    expect(chapter3.state.eclipseWorld).toBeUndefined()
    expect(chapter.state.chapterWorld).toBeUndefined()
    expect(chapter.state.eclipseWorld).toBeDefined()
    expect(ordinary.state.eclipseWorld).toBeUndefined()
    expect(chapter.cloudWallet).toBeUndefined()
    expect(ordinary.cloudWallet).toBeUndefined()
  })
})
