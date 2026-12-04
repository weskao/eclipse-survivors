#!/usr/bin/env python3
"""Wizard free-hand posture checks on the authored DEV rig."""
import json
import math
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'docs/art-review/es4-hero-rig/wizard'
# Cuff-to-skin landmark in each unposed native reference crop.
WRIST = ((389, 233), (389, 306), (383, 298), (387, 309),
         (115, 317), (245, 180), (70, 335), (161, 265))


def sample(track, phase):
    for (p0, a), (p1, b) in zip(track, track[1:]):
        if phase <= p1:
            return a + (b - a) * (phase - p0) / (p1 - p0)
    return track[-1][1]


def rotate(a, x, y):
    return (math.cos(a) * x - math.sin(a) * y,
            math.sin(a) * x + math.cos(a) * y)


def transform(clip, joint, pose, phase):
    bone = clip['bones'][joint]
    pivot, parent = bone['pivot'], bone['parent']
    track = bone.get('angles', {}).get(pose)
    angle = sample(track, phase) if track else 0
    if parent == -1:
        return pivot, angle
    origin, parent_angle = transform(clip, parent, pose, phase)
    px, py = clip['bones'][parent]['pivot']
    dx, dy = rotate(parent_angle, pivot[0] - px, pivot[1] - py)
    return (origin[0] + dx, origin[1] + dy), angle + parent_angle


class WizardFreeHandFit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.clips = sorted((json.loads(p.read_text()) for p in ROOT.rglob('manifest.json')),
                           key=lambda d: d['direction'])

    def test_relaxed_wrist_stays_below_elbow_in_each_direction(self):
        self.assertEqual([c['direction'] for c in self.clips], list(range(8)))
        for clip in self.clips:
            direction = clip['direction']
            index, elbow = next((i, b) for i, b in enumerate(clip['bones'])
                                if b['role'] == 'forearm' and b['side'] == 1)
            wx, wy = WRIST[direction]
            for phase in (0, .25, .5, .75, 1):
                for pose in ('idle', 'run', 'dash', 'hurt'):
                    _, angle = transform(clip, index, pose, phase)
                    dx, dy = rotate(angle, wx - elbow['pivot'][0], wy - elbow['pivot'][1])
                    with self.subTest(direction=direction, pose=pose, phase=phase):
                        self.assertGreater(dy, math.hypot(dx, dy) * .56)

    def test_spell_preparation_and_release_join_without_open_hand_snap(self):
        for clip in self.clips:
            for b in clip['bones']:
                if b['role'] not in ('weapon-arm', 'forearm') or b['side'] != 1:
                    continue
                with self.subTest(direction=clip['direction'], bone=b['name']):
                    angle = b['angles']
                    self.assertEqual(set(clip['poses']), set(angle))
                    for before, after in (('idle', 'windup'), ('windup', 'hold'), ('hold', 'cast')):
                        self.assertEqual(angle[before][-1][1], angle[after][0][1])
                    for pose in ('idle', 'run', 'victory'):
                        self.assertEqual(angle[pose][0][1], angle[pose][-1][1])
                    if b['role'] == 'forearm':
                        self.assertGreater(abs(angle['idle'][0][1] - angle['cast'][2][1]), .022)

    def test_staff_and_spell_origin_share_the_original_grip_joint(self):
        for clip in self.clips:
            index, socket = next((i, b) for i, b in enumerate(clip['bones']) if b.get('launchSocket'))
            prop = clip['bones'][socket['parent']]
            grip = clip['bones'][prop['parent']]
            self.assertEqual(grip['pivot'], prop['pivot'])
            self.assertIsNone(grip.get('rect'))
            self.assertEqual(clip['bones'][grip['parent']]['side'], 0)
            for pose in clip['poses']:
                grip_xy, _ = transform(clip, prop['parent'], pose, .38)
                launch_xy, _ = transform(clip, index, pose, .38)
                self.assertAlmostEqual(math.dist(grip_xy, launch_xy),
                                       math.dist(prop['pivot'], socket['pivot']))


if __name__ == '__main__':
    unittest.main()
