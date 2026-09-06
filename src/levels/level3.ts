import type { LevelDefinition } from '@/levels/LevelData'

/**
 * level3.ts — Expert
 * ------------------
 * Purpose: a long, thoroughly mixed sequence touching all 6 faces (some
 * with double turns) — a genuinely scrambled-looking cube with no obvious
 * starting point, matching the brief's "long solution, more difficult
 * state, limited hints, higher score multiplier" description.
 */
export const LEVEL_3: LevelDefinition = {
  id: 'level3',
  order: 3,
  name: 'Level 3',
  difficultyLabel: 'Expert',
  description: 'Every face has moved — a fully scrambled cube with no shortcuts.',
  scrambleMoves: ['R', "U'", 'F2', 'L', "B'", 'D2', "R'", 'U', 'B', "L'", 'F', "D'", 'R2', "U'", 'L2', 'B2'],
  parMoves: 20,
  parSeconds: 180,
}
