import { afterEach, describe, expect, it } from 'vitest'
import { rand, random, seeded, setRandom, withRandom } from './math'

afterEach(() => setRandom())
describe('synchronous run-owned RNG', () => {
  it('interleaves two seeded streams without consuming ambient randomness', () => {
    setRandom(() => .5)
    const a = seeded(42), b = seeded(42)
    const draw = () => [random(), rand(0, 10)]
    expect(withRandom(a, draw)).toEqual(withRandom(b, draw))
    expect(random()).toBe(.5)
    expect(withRandom(b, draw)).toEqual(withRandom(a, draw))
    expect(random()).toBe(.5)
  })
  it('restores nested scopes and exception paths', () => {
    setRandom(() => .5)
    expect(withRandom(() => .1, () => [random(), withRandom(() => .2, random), random()])).toEqual([.1, .2, .1])
    expect(() => withRandom(() => .3, () => { throw new Error('boom') })).toThrow('boom')
    expect(random()).toBe(.5)
  })
})
