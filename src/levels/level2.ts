import type { LevelDefinition } from '@/levels/LevelData'

/**
 * level2.ts — Intermediate
 * ------------------------
 * Purpose: more moves, more faces (F, R, U), less obvious at a glance —
 * requires actually planning a few moves ahead rather than pure intuition.
 */
export const LEVEL_2: LevelDefinition = {
  id: 'level2',
  order: 2,
  name: 'Level 2',
  difficultyLabel: 'Intermediate',
  description: 'Multiple layers mixed together — plan a few moves ahead.',
  scrambleMoves: ['F', 'R', 'U', "R'", "U'", "F'", 'R', 'U', "R'", "U'"],
  parMoves: 12,
  parSeconds: 90,
}
