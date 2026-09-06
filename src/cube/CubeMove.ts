import type { CubieDefinition } from '@/cube/CubeState'
import type { Axis, FaceName } from '@/cube/CubeGeometry'
import { rotateOrientation, rotateVectorAroundAxis } from '@/cube/CubeGeometry'

/**
 * CubeMove.ts
 * -----------
 * Everything related to MOVES: the Move type itself, notation formatting,
 * and the pure function that applies a move to a cubie array.
 *
 * PHASE 4 BUG-FIX REWRITE: applyMove now rotates each affected cubie's
 * `gridPosition` AND `orientation` — and explicitly does NOT touch
 * `localStickers`. That's the whole fix. See CubeState.ts for the full
 * explanation of why the old (stickers-keyed-by-world-face) model was
 * wrong. The rotation MATH itself (rotateVectorAroundAxis, the FACE_AXIS
 * sign convention, BASE_ANGLE) is unchanged from before — it was never the
 * bug — it's just been factored out into CubeGeometry.ts so the graphics
 * layer can reuse the exact same primitives for orientation lookups.
 */

export type Modifier = 'CW' | 'CCW' | 'DOUBLE'

export interface Move {
  face: FaceName
  modifier: Modifier
}

export function moveToNotation(move: Move): string {
  const suffix = move.modifier === 'CCW' ? "'" : move.modifier === 'DOUBLE' ? '2' : ''
  return `${move.face}${suffix}`
}

/**
 * Which axis a face's layer rotates around, and which side of that axis
 * the face sits on. `sign` does double duty:
 *   1. it picks out which 9 cubies belong to this face's layer
 *      (their coordinate along `axis` must equal `sign`)
 *   2. it flips the rotation direction for "negative side" faces (L, D, B),
 *      because turning L clockwise (as viewed from the left) is the
 *      mirror image, in a fixed world axis system, of turning R clockwise
 *      (as viewed from the right) — the same real-world fact that makes
 *      L and R notation asymmetric on a physical cube.
 *
 * Exported because AnimationManager needs the same axis/sign facts to know
 * which literal axis to spin the pivot group around and which 9 cubies to
 * re-parent into it — the animation layer must never invent its own copy
 * of this mapping.
 */
export const FACE_AXIS: Record<FaceName, { axis: Axis; sign: 1 | -1 }> = {
  R: { axis: 'x', sign: 1 },
  L: { axis: 'x', sign: -1 },
  U: { axis: 'y', sign: 1 },
  D: { axis: 'y', sign: -1 },
  F: { axis: 'z', sign: 1 },
  B: { axis: 'z', sign: -1 },
}

/** The signed rotation angle (radians) a modifier represents on a POSITIVE-side
 * face (R/U/F). Negative-side faces (L/D/B) negate this — see FACE_AXIS.sign.
 * Exported so AnimationManager can compute the exact target angle to
 * interpolate the pivot group toward, using the identical convention
 * applyMove uses for the logical permutation. */
export const BASE_ANGLE: Record<Modifier, number> = {
  CW: -Math.PI / 2,
  CCW: Math.PI / 2,
  DOUBLE: Math.PI,
}

/** How many "quarter-turn-CW" applications a modifier represents, before
 * accounting for which side of the axis the face is on. */
const BASE_STEPS: Record<Modifier, number> = { CW: 1, CCW: -1, DOUBLE: 2 }

function coordIndexForAxis(axis: Axis): 0 | 1 | 2 {
  return axis === 'x' ? 0 : axis === 'y' ? 1 : 2
}

/**
 * Returns the ids of the cubies that belong to a move's layer, given the
 * CURRENT (pre-move) cubie positions. Exported so GameManager can compute
 * this once, at the moment a move starts, and hand the resulting id list to
 * AnimationManager — that's the only point at which "which 9 cubies" is
 * knowable, since applyMove itself only runs after the animation finishes.
 */
export function getAffectedCubieIds(cubies: CubieDefinition[], move: Move): string[] {
  const { axis, sign } = FACE_AXIS[move.face]
  const coordIndex = coordIndexForAxis(axis)
  return cubies.filter((cubie) => cubie.gridPosition[coordIndex] === sign).map((cubie) => cubie.id)
}

/**
 * Applies a single move to a cubie array and returns a NEW array (cubies
 * not in the affected layer are returned unchanged, same object reference,
 * so React only re-renders what actually moved).
 *
 * For every cubie in the layer:
 *   - `gridPosition` is rotated around the move's axis
 *   - `orientation` (all three local-axis basis vectors) is rotated by the
 *     exact same transform, since a physical cubie's position and rotation
 *     always change together
 *   - `localStickers` is carried over UNCHANGED via the spread — this is
 *     the fix: sticker colors belong permanently to the physical cubie and
 *     are never recomputed from where it ends up.
 */
export function applyMove(cubies: CubieDefinition[], move: Move): CubieDefinition[] {
  const { axis, sign } = FACE_AXIS[move.face]
  const steps = BASE_STEPS[move.modifier] * sign
  const coordIndex = coordIndexForAxis(axis)

  return cubies.map((cubie) => {
    if (cubie.gridPosition[coordIndex] !== sign) return cubie // outside this move's layer, untouched

    return {
      ...cubie,
      gridPosition: rotateVectorAroundAxis(axis, cubie.gridPosition, steps),
      orientation: rotateOrientation(axis, cubie.orientation, steps),
      // localStickers deliberately NOT overridden here — it's carried over
      // unchanged by the spread above. Do not add a line that touches it.
    }
  })
}
