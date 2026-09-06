import type { Move, Modifier } from '@/cube/CubeMove'

const INVERSE_MODIFIER: Record<Modifier, Modifier> = {
  CW: 'CCW',
  CCW: 'CW',
  DOUBLE: 'DOUBLE',
}

/**
 * SolutionPlayer.ts
 * -----------------
 * Pure helper for solution playback: inverting a single move, used by
 * "step backward" (see game/GameManager.tsx's stepSolutionBackward) to
 * undo the most recently played solution move by applying its inverse
 * through the exact same animated executeMove path forward moves use —
 * there's no separate "undo" code path in the animation/state layer at
 * all, just this one small transform.
 */
export function invertMove(move: Move): Move {
  return { face: move.face, modifier: INVERSE_MODIFIER[move.modifier] }
}
