import { LEVEL_1 } from '@/levels/level1'
import { LEVEL_2 } from '@/levels/level2'
import { LEVEL_3 } from '@/levels/level3'

export type LevelId = 'level1' | 'level2' | 'level3'

export interface LevelDefinition {
  id: LevelId
  order: 1 | 2 | 3
  name: string
  difficultyLabel: string
  description: string
  /** Applied internally, instantly, on top of a solved cube — never shown
   * to the player. Fixed/predefined by design: the brief explicitly rules
   * out a random-scramble feature, in favor of repeatable, hand-tuned
   * difficulty per level (see level1.ts / level2.ts / level3.ts). */
  scrambleMoves: string[]
  /** Move count at or below which the player earns 3 stars (optimal solve).
   * ≤ parMoves → 3★ | ≤ parMoves × 1.5 → 2★ | any completion → 1★ */
  parMoves: number
  /** Approximate time in seconds for a fluent player — shown on results screen
   * as a reference; not used for scoring. */
  parSeconds: number
}

/** A LevelDefinition plus per-player progress, for UI consumption
 * (LevelSelect renders this — see ui/LevelSelect.tsx). Computed by
 * GameManager from LEVELS + its persisted completion state. */
export interface LevelSummary extends LevelDefinition {
  unlocked: boolean
  completed: boolean
  /** Best star rating earned across all attempts. 0 = never completed. */
  bestStars: 0 | 1 | 2 | 3
}

/**
 * LevelData.ts
 * ------------
 * Types plus the aggregated, ordered list of all levels. Each level's own
 * definition (name, difficulty, scramble) lives in its own file
 * (level1.ts / level2.ts / level3.ts) so adding or tuning a level never
 * requires touching this file.
 */
export const LEVELS: LevelDefinition[] = [LEVEL_1, LEVEL_2, LEVEL_3]

export function getLevelById(id: LevelId): LevelDefinition | undefined {
  return LEVELS.find((level) => level.id === id)
}
