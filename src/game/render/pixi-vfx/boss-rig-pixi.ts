import { createBossRigBattleMotion } from './boss-rig-battle-motion'
import { Container, Sprite, type Texture } from 'pixi.js'
import { ABYSS_RIG_PARTS, FROST_RIG_PARTS, TITAN_RIG_PARTS, SERAPH_RIG_PARTS, SERAPH_SEGMENTED_WINGS, hasSegmentedSeraphWings, TITAN_SEGMENTED_LEGS, ABYSS_CLOTH_PARTS, SERAPH_HALO_PARTS, hasRigParts, createBossRigPoseSampler, isBossRigCandidate, isAbyssBossRigCandidate, isFrostBossRigCandidate, isSeraphBossRigCandidate, isTitanBossRigCandidate, type BossRigPart, type BossRigId, type BossRigRenderId } from './boss-rig'
import { sampleEntryTransform, sampleBossDefeat, sampleFinalTransform } from './boss-rig-final-transform'
import type { BossBodyMotion } from '../../content/bosses/controller'
import { SERAPH_CANDIDATE_ARMS, SERAPH_CANDIDATE_WINGS } from './boss-rig-seraph-layout'
import { ABYSS_CANDIDATE_ARMS } from './boss-rig-abyss-layout'
import { TITAN_CANDIDATE_LAYOUT, TITAN_P2_REVIEW_LAYOUT } from './boss-rig-titan-layout'
import { FROST_CANDIDATE_LAYOUT, frostArtworkOffset, frostHeldStaffLocalRotation } from './boss-rig-frost-layout'

import { REVIEW_P2_ARMS, REVIEW_SHOULDER_MOUNTS } from './boss-rig-shoulder-review'
import { ABYSS_P2_ROBE_ANCHOR_X, fitP2Material, FROST_P2_STAFF_GRIP } from './boss-rig-p2-art-layout'

// Optional imported review assets. Missing pieces never enter the render path.
const loaders = !import.meta.env.DEV && import.meta.env.VITE_ES5_EDITION === '1' ? {} : import.meta.glob<string>('../../../assets/es2/production/bosses/candidates/rigs/batch-{39,40,41,42,43,44}/*/phase-2/*.webp', { query: '?url', import: 'default' })
const registry = {
  'abyss-monarch/phase-2': { batch: 39, parts: ABYSS_RIG_PARTS },
  'frost-sovereign/phase-2': { batch: 40, parts: FROST_RIG_PARTS },
  'infernal-titan/phase-2': { batch: 41, parts: TITAN_RIG_PARTS },
  'eclipse-seraph/phase-2': { batch: 42, parts: SERAPH_RIG_PARTS },
} as const

export async function loadBossRigImages(id: BossRigId): Promise<Partial<Record<BossRigPart, HTMLImageElement>> | null> {
  const { batch, parts } = registry[id]
  const base = '../../../assets/es2/production/bosses/candidates/rigs/batch-' + batch + '/' + id + '/'
  if (!parts.every(part => !!loaders[base + part + '.webp'])) return null
  const load = async (dir: string, part: BossRigPart) => {
    const image = new Image()
    image.src = await loaders[dir + part + '.webp']!()
    await image.decode()
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('Invalid Boss rig part')
    return [part, image] as const
  }
  const entries = await Promise.all(parts.map(part => load(base, part)))
  if (id === 'eclipse-seraph/phase-2') {
    const segmented = '../../../assets/es2/production/bosses/candidates/rigs/batch-43/' + id + '/'
    if (hasSegmentedSeraphWings(part => !!loaders[segmented + part + '.webp'])) {
      // Keep both original wings if any optional segment fails to decode.
      const optional = await Promise.all(SERAPH_SEGMENTED_WINGS.map(part => load(segmented, part))).catch(() => [])
      entries.push(...optional)
    }
  }
  const extra = '../../../assets/es2/production/bosses/candidates/rigs/batch-44/' + id + '/'
  // Optional replacement sets are atomic, including when a single decode fails.
  const addGroup = async (keys: readonly BossRigPart[], dirFor: (key: BossRigPart) => string = () => extra) => {
    if (!hasRigParts(keys, key => !!loaders[dirFor(key) + key + '.webp'])) return
    const optional = await Promise.all(keys.map(key => load(dirFor(key), key))).catch(() => [])
    entries.push(...optional)
  }
  if (id === 'infernal-titan/phase-2') await addGroup(TITAN_SEGMENTED_LEGS)
  if (id === 'abyss-monarch/phase-2') await addGroup(ABYSS_CLOTH_PARTS)
  if (id === 'frost-sovereign/phase-2') await addGroup(['cloak-back'])
  if (id === 'eclipse-seraph/phase-2') {
    await addGroup(SERAPH_HALO_PARTS, key => key === 'halo' ? '../../../assets/es2/production/bosses/candidates/rigs/batch-43/' + id + '/' : extra)
    await addGroup(['robe-back'])
  }
  return Object.fromEntries(entries) as Partial<Record<BossRigPart, HTMLImageElement>>
}

/** Prototype rigid hierarchy. Cloth skinning and hand sockets still require authored QA. */
export function createBossRig(id: BossRigRenderId, textures: Partial<Record<BossRigPart, Texture>>, artQa = false, production = false) {
  const frost = id === 'frost-sovereign/phase-2'
  const frostCandidate = (import.meta.env.DEV || production) && isFrostBossRigCandidate(id) ? id : undefined
  const frostLayout = frostCandidate ? FROST_CANDIDATE_LAYOUT[frostCandidate] : undefined
  const titanCandidate = (import.meta.env.DEV || production) && isTitanBossRigCandidate(id) ? id : undefined
  const titan = id === 'infernal-titan/phase-2' || !!titanCandidate
  const titanP2Layout = (import.meta.env.DEV || production) && id === 'infernal-titan/phase-2' ? TITAN_P2_REVIEW_LAYOUT : undefined
  const titanLayout = titanCandidate ? TITAN_CANDIDATE_LAYOUT[titanCandidate] : undefined
  const originalTitan = id === 'infernal-titan/phase-2' && !titanP2Layout && !artQa
  const seraphCandidate = (import.meta.env.DEV || production) && isSeraphBossRigCandidate(id) ? id : undefined
  const abyssCandidate = (import.meta.env.DEV || production) && isAbyssBossRigCandidate(id) ? id : undefined
  const abyssFinal = abyssCandidate === 'abyss-monarch/phase-3'
  const abyssPrototype = id === 'abyss-monarch/phase-2'
  const seraph = id === 'eclipse-seraph/phase-2' || !!seraphCandidate
  const abyss = abyssPrototype || !!abyssCandidate
  const originalAbyss = abyssPrototype && !artQa
  const reviewMount = (import.meta.env.DEV || production) && (isBossRigCandidate(id) || artQa) && Object.hasOwn(REVIEW_SHOULDER_MOUNTS, id)
    ? REVIEW_SHOULDER_MOUNTS[id as keyof typeof REVIEW_SHOULDER_MOUNTS] : undefined
  const p2ReviewArms = (import.meta.env.DEV || production) && artQa && Object.hasOwn(REVIEW_P2_ARMS, id)
    ? REVIEW_P2_ARMS[id as keyof typeof REVIEW_P2_ARMS] : undefined
  const candidateArms = seraphCandidate ? SERAPH_CANDIDATE_ARMS[seraphCandidate]
    : abyssCandidate ? ABYSS_CANDIDATE_ARMS[abyssCandidate] : titanLayout?.arms ?? frostLayout?.arms ?? titanP2Layout?.arms ?? p2ReviewArms
  const root = new Container(), body = new Container()
  root.addChild(body); root.visible = false
  function part(parent: Container, key: BossRigPart, x: number, y: number, height: number, ax = .5, ay = 0): Sprite {
    const texture = textures[key]!
    const sprite = new Sprite(texture)
    sprite.anchor.set(ax, ay)
    sprite.position.set(x, y)
    sprite.height = height
    sprite.width = height * texture.width / texture.height
    parent.addChild(sprite)
    return sprite
  }
  const titanHalo = titanCandidate === 'infernal-titan/phase-3'
    ? part(body, 'halo', 0, -.80, .67, .5, .5) : undefined
  // Wing segments and the replacement head/halo pair are independent optional sets.
  const segmented = seraph && hasSegmentedSeraphWings(key => !!textures[key])
  const wing = (side: -1 | 1) => {
    const left = side === -1
    const joint = new Container()
    joint.position.set(side * .17, -.73)
    body.addChild(joint)
    if (!segmented) {
      part(joint, left ? 'wing-left' : 'wing-right', 0, 0, .65, left ? .86 : .14, .14)
      return { joint, outer: undefined }
    }
    const outer = new Container()
    const rootKey = left ? 'wing-root-left' : 'wing-root-right'
    const outerKey = left ? 'wing-outer-left' : 'wing-outer-right'
    const artPivot = seraphCandidate && SERAPH_CANDIDATE_WINGS[seraphCandidate][left ? 0 : 1]
    joint.addChild(outer)
    if (artPivot) {
      const rootHeight = .30
      const texture = textures[rootKey]!
      const rootWidth = rootHeight * texture.width / texture.height
      outer.position.set(
        (artPivot.distalHinge[0] - artPivot.backRoot[0]) * rootWidth,
        (artPivot.distalHinge[1] - artPivot.backRoot[1]) * rootHeight,
      )
      part(outer, outerKey, 0, 0, .49, ...artPivot.outerRoot)
      part(joint, rootKey, 0, 0, rootHeight, ...artPivot.backRoot)
    } else {
      outer.position.set(side * .26, .09)
      part(outer, outerKey, 0, 0, .49, left ? .86 : .14, .12)
      part(joint, rootKey, 0, 0, .30, left ? .88 : .12, .20)
    }
    return { joint, outer }
  }
  const wingLeft = seraph ? wing(-1) : undefined
  const wingRight = seraph ? wing(1) : undefined
  const iceWing = (side: -1 | 1, layout: NonNullable<NonNullable<typeof frostLayout>['iceWings']>) => {
    const left = side < 0
    const rootKey = left ? 'wing-root-left' : 'wing-root-right'
    const outerKey = left ? 'wing-outer-left' : 'wing-outer-right'
    const joint = new Container(); joint.position.set(side * layout.rootX, layout.rootY); body.addChild(joint)
    const hinge = layout.hinges[left ? 0 : 1]
    const outer = new Container()
    const texture = textures[rootKey]!
    const width = layout.rootHeight * texture.width / texture.height
    outer.position.set(...frostArtworkOffset(hinge.backRoot, hinge.distalHinge, width, layout.rootHeight))
    joint.addChild(outer)
    part(outer, outerKey, 0, 0, layout.outerHeight, ...hinge.outerRoot)
    part(joint, rootKey, 0, 0, layout.rootHeight, ...hinge.backRoot)
    return { joint, outer }
  }
  const frostHalo = frostLayout?.iceWings ? part(body, 'halo', 0, -.83, .55, .5, .5) : undefined
  const iceWingLeft = frostLayout?.iceWings ? iceWing(-1, frostLayout.iceWings) : undefined
  const iceWingRight = frostLayout?.iceWings ? iceWing(1, frostLayout.iceWings) : undefined
  const splitCloth = abyss && hasRigParts(ABYSS_CLOTH_PARTS, key => !!textures[key])
  const cloakKey = splitCloth || frostLayout || (frost && textures['cloak-back']) ? 'cloak-back' : seraph && textures['robe-back'] ? 'robe-back' : 'cloak'
  const abyssHalo = abyssCandidate ? part(body, 'halo', 0, -.82, abyssFinal ? .57 : .53, .5, .5) : undefined
  const cloakFit = (artQa ? fitP2Material(id, cloakKey, -.79, .82) : null) ?? { y: -.79, height: .82 }
  const cloak = titan ? undefined : part(body, cloakKey, 0, cloakFit.y, cloakFit.height)
  const cutRobe = (key: 'robe-left' | 'robe-right', left: boolean) => {
    const y = abyssCandidate ? -.51 : -.55
    const fit = artQa ? fitP2Material(id, key, y, .55, .08) : null
    return part(body, key, left ? -.14 : .14, fit?.y ?? y, fit?.height ?? .55,
      fit ? ABYSS_P2_ROBE_ANCHOR_X[key] : left ? .45 : .55, .08)
  }
  const robeLeft = splitCloth ? cutRobe('robe-left', true) : undefined
  const robeRight = splitCloth ? cutRobe('robe-right', false) : undefined
  const frostShoeY = -.23
  const frostFootLeft = frostLayout ? part(body, 'shin-foot-left', -.105, frostShoeY, .255, .55, .10) : undefined
  const frostFootRight = frostLayout ? part(body, 'shin-foot-right', .105, frostShoeY, .255, .45, .10) : undefined
  const frostRobeLeft = frostLayout ? part(body, 'robe-left', -.10, -.50, .52, .63, .06) : undefined
  const frostRobeRight = frostLayout ? part(body, 'robe-right', .10, -.50, .52, .37, .06) : undefined
  const frostRobeFront = frostLayout ? part(body, 'robe-front', 0, -.48, .46, .5, .055) : undefined
  const splitLegs = titan && hasRigParts(TITAN_SEGMENTED_LEGS, key => !!textures[key])
  const leg = (side: -1 | 1) => {
    const left = side === -1
    const hip = new Container(); hip.position.set(side * (titanLayout?.hipX ?? titanP2Layout?.hipX ?? .15), titanLayout?.hipY ?? titanP2Layout?.hipY ?? -.39); body.addChild(hip)
    if (!splitLegs) {
      part(hip, left ? 'leg-left' : 'leg-right', 0, 0, .40, .5, .08)
      return { hip, knee: undefined }
    }
    const knee = new Container(); hip.addChild(knee)
    const thigh = left ? 'thigh-left' : 'thigh-right'
    const shin = left ? 'shin-foot-left' : 'shin-foot-right'
    const artPivot = (titanLayout ?? titanP2Layout)?.legs[left ? 0 : 1]
    if (artPivot) {
      const thighHeight = titanP2Layout ? .23 : .25
      const texture = textures[thigh]!
      const thighWidth = thighHeight * texture.width / texture.height
      knee.position.set(
        (artPivot.knee[0] - artPivot.hip[0]) * thighWidth,
        (artPivot.knee[1] - artPivot.hip[1]) * thighHeight,
      )
      part(knee, shin, 0, 0, titanP2Layout ? .25 : .31, ...artPivot.shinRoot)
      part(hip, thigh, 0, 0, thighHeight, ...artPivot.hip)
    } else {
      knee.position.set(0, .17)
      part(knee, shin, 0, 0, .25, .5, .08)
      part(hip, thigh, 0, 0, .23, .5, .08)
    }
    return { hip, knee }
  }
  const legLeft = titan ? leg(-1) : undefined
  const legRight = titan ? leg(1) : undefined
  const moonY = abyssFinal ? -.55 : -.59
  const moonLeft = abyssPrototype || abyssFinal
    ? part(body, abyssFinal ? 'crescent-left' : 'crescent', abyssFinal ? -.40 : -.31, moonY, abyssFinal ? .49 : .47, .5, .5) : undefined
  const moonRight = abyssPrototype || abyssFinal
    ? part(body, abyssFinal ? 'crescent-right' : 'crescent', abyssFinal ? .40 : .31, moonY, abyssFinal ? .49 : .47, .5, .5) : undefined
  if (moonRight && abyssPrototype) moonRight.scale.x *= -1 // P2 uses one symmetric ornament.
  const orbY = abyssFinal ? -.59 : moonY
  const orbLeft = abyssPrototype || abyssFinal ? part(body, 'orb', abyssFinal ? -.38 : -.30, orbY, abyssFinal ? .10 : .16, .5, .5) : undefined
  const orbRight = abyssPrototype || abyssFinal ? part(body, 'orb', abyssFinal ? .38 : .30, orbY, abyssFinal ? .10 : .16, .5, .5) : undefined
  const crystal = frost ? part(body, 'crystal', .29, -.76, .19, .5, .5) : undefined
  const waist = titan ? part(body, 'waist', 0, titanLayout?.waistY ?? -.43, titanLayout?.waistHeight ?? .23,
    .5, titanLayout ? .17 : 0) : undefined
  const torsoY = titan ? -.76 : frostLayout ? -.75 : -.68
  const torsoHeight = titan ? .48 : frostLayout ? .63 : .69
  const torsoFit = (artQa ? fitP2Material(id, 'torso', torsoY, torsoHeight) : null) ?? { y: torsoY, height: torsoHeight }
  part(body, 'torso', 0, torsoFit.y, torsoFit.height)
  // Never draw the separate ring alongside the original halo-bearing head.
  const splitHalo = seraph && hasRigParts(SERAPH_HALO_PARTS, key => !!textures[key])
  const halo = splitHalo ? part(body, 'halo', 0, -.81, .48, .5, .5) : undefined
  part(body, splitHalo ? 'head-no-halo' : 'head', 0, frostLayout ? -.99 : production && titanP2Layout ? -.86 : originalTitan ? -.93 : -.96,
    titan ? .28 : frostLayout ? .32 : .35)
  const arms = (side: -1 | 1, upper: BossRigPart, fore: BossRigPart) => {
    const shoulder = new Container(), elbow = new Container()
    let heldStaff: Sprite | undefined
    const shoulderX = frostLayout?.shoulderX ?? titanLayout?.shoulderX ?? titanP2Layout?.shoulderX ?? reviewMount?.[0] ?? (titan ? .25 : abyssCandidate ? .17 : .19)
    const shoulderY = frostLayout?.shoulderY ?? titanLayout?.shoulderY ?? titanP2Layout?.shoulderY ?? reviewMount?.[1] ?? (titan ? -.73 : -.66)
    shoulder.position.set(originalTitan ? side < 0 ? -.15 : .19 : side * shoulderX, originalTitan ? -.66 : shoulderY)
    body.addChild(shoulder)
    const artPivot = candidateArms?.[side < 0 ? 0 : 1]
    if (artPivot) {
      const upperHeight = frostLayout?.upperHeight ?? (titanLayout ? .34 : titanP2Layout ? .37 : abyssCandidate ? .28 : .29)
      const upperTexture = textures[upper]!
      const upperWidth = upperHeight * upperTexture.width / upperTexture.height
      elbow.position.set(
        (artPivot.elbow[0] - artPivot.shoulder[0]) * upperWidth,
        (artPivot.elbow[1] - artPivot.shoulder[1]) * upperHeight,
      )
      shoulder.addChild(elbow)
      const foreHeight = frostLayout?.foreHeight ?? (titanLayout ? .31 : titanP2Layout ? .34 : abyssCandidate ? .24 : .25)
      if (side < 0 && frostLayout?.staff.canonicalVisible) {
        const foreTexture = textures[fore]!
        const foreWidth = foreHeight * foreTexture.width / foreTexture.height
        const [x, y] = frostArtworkOffset(artPivot.foreRoot, frostLayout.staff.handGrip, foreWidth, foreHeight)
        // The shaft is a sibling directly behind the gauntlet. Both share this grip position through the elbow.
        heldStaff = part(elbow, 'staff', x, y, frostLayout.staff.height, ...frostLayout.staff.shaftGrip)
      } else if (side < 0 && p2ReviewArms && frost) {
        const grip = FROST_P2_STAFF_GRIP
        const texture = textures[fore]!
        const [x, y] = frostArtworkOffset(artPivot.foreRoot, grip.hand, foreHeight * texture.width / texture.height, foreHeight)
        const fit = fitP2Material(id, 'staff', 0, .77)!
        heldStaff = part(elbow, 'staff', x, y, fit.height, ...grip.shaft)
        heldStaff.rotation = grip.rotation
      }
      part(elbow, fore, 0, 0, foreHeight, ...artPivot.foreRoot)
      part(shoulder, upper, 0, 0, upperHeight, ...artPivot.shoulder)
    } else {
      elbow.position.set(side * (titan ? .09 : .07), titan ? .24 : .17)
      shoulder.addChild(elbow)
      if (artQa && frost && side < 0) {
        const grip = FROST_P2_STAFF_GRIP
        const texture = textures[fore]!
        const [x, y] = frostArtworkOffset(grip.foreRoot, grip.hand, .25 * texture.width / texture.height, .25)
        const fit = fitP2Material(id, 'staff', 0, .77)!
        heldStaff = part(elbow, 'staff', x, y, fit.height, ...grip.shaft)
        heldStaff.rotation = grip.rotation
      }
      part(elbow, fore, 0, 0, titan ? .34 : .25, side < 0 ? .75 : .25, .08)
      part(shoulder, upper, 0, 0, titan ? .37 : .29, side < 0 ? .75 : .25, .12)
    }
    return { shoulder, elbow, heldStaff }
  }
  const left = arms(-1, 'upper-left', 'fore-left')
  const right = arms(1, 'upper-right', 'fore-right')
  // The authored diagonal staff is attached to the screen-left hand. Grip pivot is provisional.
  const staff = frost && !artQa ? part(left.elbow, 'staff', -.05, .19, .77, .35, .70) : undefined
  if (staff) staff.rotation = -.48
  const samplePose = createBossRigPoseSampler()
  const battlePose = (import.meta.env.DEV || production) ? createBossRigBattleMotion(id) : undefined
  return {
    root,
    pose(motion: BossBodyMotion, clock: number, x: number, y: number, size: number, battle?: { actor: object; pursuing: boolean }) {
      const qa = battle && battlePose?.(motion, clock, size, battle.actor, battle.pursuing)
      const p = qa || samplePose(motion, clock)
      const reveal = (import.meta.env.DEV || production)
        ? motion.pose === 'transform' ? isBossRigCandidate(id) ? sampleFinalTransform(id, motion.progress) : sampleEntryTransform(id, motion.progress)
          : motion.pose === 'death' ? sampleBossDefeat(id, motion.progress) : undefined
        : undefined
      if (reveal) {
        p.bob += reveal.rise
        p.lean += reveal.lean
        p.leftShoulder -= reveal.shoulder
        p.rightShoulder += reveal.shoulder
        p.leftElbow -= reveal.elbow
        p.rightElbow += reveal.elbow
        p.kneeLeft += reveal.knee
        p.kneeRight += reveal.knee
        p.orbit += reveal.orbit
      }
      root.position.set(x, y); root.scale.set(size)
      body.position.y = titan ? p.bob * .3 : p.bob; body.rotation = p.lean
      if (cloak) cloak.rotation = p.cloth - p.lean * .3
      if (robeLeft && robeRight) {
        robeLeft.rotation = p.cloth * 1.4 - p.lean * .3
        robeRight.rotation = -p.cloth * 1.4 - p.lean * .3
      }
      if (halo) halo.rotation = p.orbit
      if (abyssHalo) abyssHalo.rotation = p.orbit * .60
      if (titanHalo) titanHalo.rotation = p.orbit * .35
      if (frostHalo) frostHalo.rotation = p.orbit * .35
      if (frostRobeLeft && frostRobeRight && frostRobeFront) {
        frostRobeLeft.rotation = p.cloth * .55
        frostRobeRight.rotation = -p.cloth * .55
        frostRobeFront.rotation = p.cloth * .22
      }
      if (frostFootLeft && frostFootRight) {
        frostFootLeft.position.x = -.105 + (qa?.leftStep ?? 0)
        frostFootRight.position.x = .105 + (qa?.rightStep ?? 0)
        frostFootLeft.rotation = qa ? -qa.leftLift * .10 : p.stride * .26
        frostFootRight.rotation = qa ? qa.rightLift * .10 : -p.stride * .26
        frostFootLeft.position.y = frostShoeY - (qa ? qa.leftLift * .038 : Math.max(0, p.stride) * .075)
        frostFootRight.position.y = frostShoeY - (qa ? qa.rightLift * .038 : Math.max(0, -p.stride) * .075)
      }
      if (iceWingLeft && iceWingRight) {
        iceWingLeft.joint.rotation = -p.wing * .18 - (reveal?.wing ?? 0)
        iceWingRight.joint.rotation = p.wing * .18 + (reveal?.wing ?? 0)
        iceWingLeft.outer.rotation = -p.outerWing * .14
        iceWingRight.outer.rotation = p.outerWing * .14
      }
      if (titanLayout && waist) waist.rotation = p.cloth * .35 - p.stride * .15
      if (wingLeft && wingRight) {
        wingLeft.joint.rotation = -p.wing - (reveal?.wing ?? 0)
        wingRight.joint.rotation = p.wing + (reveal?.wing ?? 0)
        if (wingLeft.outer && wingRight.outer) {
          wingLeft.outer.rotation = -p.outerWing
          wingRight.outer.rotation = p.outerWing
        }
      }
      if (legLeft && legRight) {
        legLeft.hip.rotation = qa ? -qa.leftStep * 2.25 : p.stride
        legRight.hip.rotation = qa ? -qa.rightStep * 2.25 : -p.stride
        if (legLeft.knee && legRight.knee) {
          legLeft.knee.rotation = -p.kneeLeft
          legRight.knee.rotation = p.kneeRight
        }
      }
      if (moonLeft && moonRight && orbLeft && orbRight) {
        moonLeft.rotation = p.orbit; moonRight.rotation = -p.orbit
        orbLeft.position.y = orbY + p.orbit * .24; orbRight.position.y = orbY - p.orbit * .24
      }
      if (crystal) crystal.rotation = p.orbit
      if (originalAbyss) {
        // Seat the original shoulder through casting. Review rigs have their
        // own authored pivot tables and are deliberately not moved here.
        const leftSeat = splitCloth ? -.19 : -.155
        left.shoulder.position.set(leftSeat + p.cast * .075, -.66 + p.cast * .022)
        if (!splitCloth) right.shoulder.x = .14 - p.cast * .04
      }
      left.shoulder.rotation = p.leftShoulder; right.shoulder.rotation = p.rightShoulder
      left.elbow.rotation = p.leftElbow; right.elbow.rotation = p.rightElbow
      if (left.heldStaff && frostLayout) {
        left.heldStaff.rotation = frostHeldStaffLocalRotation(p.lean + p.leftShoulder + p.leftElbow,
          frostLayout.staff.restRotation)
      }
      return qa
    },
  }
}
