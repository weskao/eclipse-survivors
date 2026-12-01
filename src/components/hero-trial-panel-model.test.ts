import { describe, expect, it } from 'vitest'
import { resolveTrialPanelId, trialStarsEarned } from './hero-trial-panel-model'

describe('hero trial panel presentation', () => {
  it('follows selected hero and tier in the menu, not stale HUD/result identities', () => {
    expect(resolveTrialPanelId('menu','ranger',3,'hero-trial:knight:1','hero-trial:wizard:2')).toBe('hero-trial:ranger:3')
    expect(resolveTrialPanelId('menu','wizard',2,undefined,'hero-trial:ranger:1')).toBe('hero-trial:wizard:2')
  })
  it('keeps the authoritative live or settled trial identity for each presentation', () => {
    expect(resolveTrialPanelId('hud','ranger',1,'hero-trial:knight:3','hero-trial:wizard:2')).toBe('hero-trial:knight:3')
    expect(resolveTrialPanelId('result','ranger',1,'hero-trial:knight:3','hero-trial:wizard:2')).toBe('hero-trial:wizard:2')
    expect(resolveTrialPanelId('hud','ranger',1)).toBe('hero-trial:ranger:1')
  })
  it('counts only earned stars and shows zero for an unplayed tier', () => {
    expect(trialStarsEarned()).toBe(0)
    expect(trialStarsEarned({clear:false,role:true,time:false})).toBe(1)
    expect(trialStarsEarned({clear:true,role:false,time:true})).toBe(2)
    expect(trialStarsEarned({clear:true,role:true,time:true})).toBe(3)
  })
})
