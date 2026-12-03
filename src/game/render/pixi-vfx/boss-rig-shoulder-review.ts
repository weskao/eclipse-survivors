// DEV-only locations on the existing chest and arm artwork. P2 replacements
// have their own silhouettes, so never apply these to the older P2 materials.
type Arm = {
  shoulder: readonly [number, number]
  elbow: readonly [number, number]
  foreRoot: readonly [number, number]
}
export const REVIEW_SHOULDER_MOUNTS = {
  'abyss-monarch/phase-1': [.134, -.577],
  'abyss-monarch/phase-2': [.123, -.594],
  'abyss-monarch/phase-3': [.118, -.604],
  'frost-sovereign/phase-2': [.112, -.576],
  'eclipse-seraph/phase-1': [.084, -.590],
  'eclipse-seraph/phase-2': [.111, -.590],
  'eclipse-seraph/phase-3': [.092, -.597],
} as const

export const REVIEW_P2_ARMS = {
  'abyss-monarch/phase-2': [
    { shoulder: [.72, .20], elbow: [.385, .706], foreRoot: [.75, .08] },
    { shoulder: [.31, .20], elbow: [.612, .686], foreRoot: [.25, .08] },
  ],
  'frost-sovereign/phase-2': [
    { shoulder: [.71, .20], elbow: [.422, .706], foreRoot: [.75, .08] },
    { shoulder: [.31, .23], elbow: [.602, .706], foreRoot: [.25, .08] },
  ],
  'eclipse-seraph/phase-2': [
    { shoulder: [.67, .21], elbow: [.469, .696], foreRoot: [.75, .08] },
    { shoulder: [.33, .21], elbow: [.495, .686], foreRoot: [.25, .08] },
  ],
} as const satisfies Record<string, readonly [Arm, Arm]>
