import type { LevelDefinition } from '@/levels/LevelData'

/**
 * level1.ts — Beginner
 * --------------------
 * Purpose (per the project brief): teach basic cube manipulation, introduce
 * controls, and stay short enough to solve by intuition/undo without needing
 * hints. Four moves, two faces (R, U) — deliberately small.
 *
 * scrambleMoves is fixed and internal-only: it's applied instantly (no
 * animation) on load, and the player never sees this array — they just see
 * the resulting scrambled cube and "Solve the Cube!"
 */
export const LEVEL_1: LevelDefinition = {
  id: 'level1',
  order: 1,
  name: 'Level 1',
  difficultyLabel: 'Beginner',
  description: 'A gentle introduction — one corner out of place, a handful of moves to fix it.',
  scrambleMoves: ['R', 'U', "R'", "U'"],
  parMoves: 4,
  parSeconds: 30,
}
