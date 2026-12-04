// Archive-only motion assets: no animation is decoded until a selected image is mounted.
const urls = import.meta.glob('../../../assets/es2/production/archive-motion/*/*@3x-animated.webp', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>
export type ArchiveMotionGroup = 'boss' | 'enemy' | 'relic' | 'achievement'
export function archiveMotionUrl(group: ArchiveMotionGroup, id: string): string | undefined {
  return urls[`../../../assets/es2/production/archive-motion/${group}/${id}@3x-animated.webp`]
}
