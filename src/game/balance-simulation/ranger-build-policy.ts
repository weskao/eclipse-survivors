export function rangerSurvivalUpgrade<T extends {id:string}>(options: readonly T[]): T | undefined {
  return options.find(option => option.id === 'maxhp') ?? options.find(option => option.id === 'shield') ?? options.find(option => option.id === 'heal') ?? options[0]
}
