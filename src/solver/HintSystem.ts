import type { Move } from '@/cube/CubeMove'

export type HintStage = 0 | 1 | 2 | 3

export interface HintContent {
  /** Stage 1+: the face to highlight (reuses the same selection/highlight
   * mechanism the player's own clicks use — see game/GameManager.tsx). */
  face: Move['face']
  /** Stage 2+: a plain-language direction. */
  directionText?: string
  /** Stage 3: the exact notation, e.g. "R2". */
  notationText?: string
}

/**
 * HintSystem.ts
 * -------------
 * Pure formatting: given the next solving move and how many hint stages
 * the player has revealed, returns what to show. No state lives here —
 * GameManager owns `hintStage` and calls this to render it. Kept separate
 * so the "what does stage N show" logic is a plain, testable function
 * rather than buried in a component.
 */
export function describeHint(move: Move, stage: HintStage): HintContent | null {
  if (stage === 0) return null

  const content: HintContent = { face: move.face }

  if (stage >= 2) {
    content.directionText =
      move.modifier === 'CW' ? 'Rotate clockwise.' : move.modifier === 'CCW' ? 'Rotate counter-clockwise.' : 'Rotate 180°.'
  }

  if (stage >= 3) {
    const suffix = move.modifier === 'CCW' ? "'" : move.modifier === 'DOUBLE' ? '2' : ''
    content.notationText = `${move.face}${suffix}`
  }

  return content
}
