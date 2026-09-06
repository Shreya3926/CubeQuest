import type { FaceName } from '@/cube/CubeState'
import type { Modifier, Move } from '@/cube/CubeMove'

const VALID_FACES: FaceName[] = ['U', 'D', 'L', 'R', 'F', 'B']

/**
 * MoveParser.ts
 * -------------
 * Turns a standard notation string into a Move object. This is the
 * boundary every input source (keyboard, on-screen buttons, and later the
 * solver's solution strings) crosses to reach GameManager's executeMove —
 * see CubeMove.ts for the actual rotation logic.
 */
export function parseMove(notation: string): Move {
  const trimmed = notation.trim()
  const face = trimmed[0] as FaceName

  if (!VALID_FACES.includes(face)) {
    throw new Error(`"${notation}" is not a valid move — expected one of ${VALID_FACES.join(', ')}`)
  }

  const suffix = trimmed.slice(1)
  let modifier: Modifier = 'CW'
  if (suffix === "'") modifier = 'CCW'
  else if (suffix === '2') modifier = 'DOUBLE'
  else if (suffix !== '') {
    throw new Error(`"${notation}" has an unrecognized modifier "${suffix}" (expected "", "'", or "2")`)
  }

  return { face, modifier }
}
