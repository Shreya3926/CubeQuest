import { IDENTITY_ORIENTATION } from '@/cube/CubeGeometry'
import type { Vector3i, Orientation } from '@/cube/CubeGeometry'
import type { CubieDefinition } from '@/cube/CubeState'

/**
 * CubeValidator.ts
 * ----------------
 * Solved-state detection. Because every move only ever turns a face (never
 * rotates the whole cube), the solved state is unique: it's reached
 * exactly when every cubie is back at its `homePosition` AND facing its
 * original way (`orientation` equals identity). There's no need to
 * inspect sticker colors at all — position + orientation fully determine
 * whether the cube is solved, which is exactly why CubeState.ts keeps
 * those two fields separate from the (never-changing) sticker colors.
 *
 * ORIENTATION CAVEAT — CENTER CUBIES:
 * A face-center cubie (exactly one non-zero coordinate in its home position)
 * has only one sticker, so its rotation about its own face-normal is
 * physically unobservable on a real Rubik's cube. The Kociemba two-phase
 * algorithm (cubejs) treats center orientations as free variables — it
 * guarantees correct cubie placement and corner/edge orientation, but does
 * not constrain how far each center has spun about its own axis.
 * Requiring identity orientation for centers causes `isSolved` to return
 * false even when the cube looks and is fully solved — visibly broken for
 * any Level 2+ scramble whose solution leaves center orientations at
 * non-identity. Centers are therefore excluded from the orientation check.
 */

function sameVector(a: Vector3i, b: Vector3i): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
}

function isIdentityOrientation(orientation: Orientation): boolean {
  return (
    sameVector(orientation.worldOfLocalX, IDENTITY_ORIENTATION.worldOfLocalX) &&
    sameVector(orientation.worldOfLocalY, IDENTITY_ORIENTATION.worldOfLocalY) &&
    sameVector(orientation.worldOfLocalZ, IDENTITY_ORIENTATION.worldOfLocalZ)
  )
}

/** A face-center has exactly one non-zero coordinate in its solved-state
 * home position. Its spin about its own axis is unobservable, so orientation
 * is not checked for it in `isSolved`. */
function isCenterCubie(cubie: CubieDefinition): boolean {
  return cubie.homePosition.filter((v) => v !== 0).length === 1
}

export function isSolved(cubies: CubieDefinition[]): boolean {
  return cubies.every((cubie) => {
    if (!sameVector(cubie.gridPosition, cubie.homePosition)) return false
    // Centers: being back at home is sufficient — their spin is unobservable.
    if (isCenterCubie(cubie)) return true
    // Corners and edges: must also be facing the right way.
    return isIdentityOrientation(cubie.orientation)
  })
}
