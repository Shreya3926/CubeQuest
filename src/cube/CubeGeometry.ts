/**
 * CubeGeometry.ts
 * ---------------
 * Pure integer-vector math for a cube whose only rotations are multiples of
 * 90° around a principal axis. Nothing in this file depends on React or
 * Three.js — it's the single shared source of rotation math for both the
 * logical layer (CubeState/CubeMove) and, via a tiny Three.js adapter in
 * graphics/orientationToQuaternion.ts, the rendering layer. Centralizing it
 * here is what guarantees the animated angle, the logical permutation, and
 * the rendered orientation can never independently drift apart.
 */

export type Axis = 'x' | 'y' | 'z'

/** A coordinate is always -1, 0, or 1 — this is a 3x3x3 grid. */
export type GridCoord = -1 | 0 | 1
export type Vector3i = [GridCoord, GridCoord, GridCoord]
export type GridPosition = Vector3i

export type FaceName = 'U' | 'D' | 'L' | 'R' | 'F' | 'B'

/** A cubie's own LOCAL faces, independent of which way it's currently
 * turned. '+x' is always "this cubie's local right side," full stop —
 * whether that local side is currently pointing at the world's R face, F
 * face, or anywhere else depends entirely on the cubie's `orientation`. */
export type LocalAxis = '+x' | '-x' | '+y' | '-y' | '+z' | '-z'

export const FACE_VECTORS: Record<FaceName, Vector3i> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
}

export function vectorToFace([x, y, z]: Vector3i): FaceName {
  if (x === 1) return 'R'
  if (x === -1) return 'L'
  if (y === 1) return 'U'
  if (y === -1) return 'D'
  if (z === 1) return 'F'
  if (z === -1) return 'B'
  throw new Error(`Vector [${x}, ${y}, ${z}] does not correspond to any cube face`)
}

/** Rotates a vector by `steps` quarter turns (90° each) around `axis`.
 * For axis x, the pair (y, z) transforms as (y, z) -> (z, -y) per step;
 * the pair for y is (z, x), for z is (x, y) — i.e. the cyclic order
 * x -> y -> z -> x. `steps` is normalized mod 4 first, so negative values
 * (counter-clockwise) work directly. This is the ONE rotation primitive
 * everything else in the cube layer builds on. */
export function rotateVectorAroundAxis(axis: Axis, vector: Vector3i, steps: number): Vector3i {
  const normalizedSteps = ((steps % 4) + 4) % 4
  let [x, y, z]: [number, number, number] = vector

  for (let i = 0; i < normalizedSteps; i++) {
    if (axis === 'x') {
      const p = y
      const q = z
      y = q
      z = -p
    } else if (axis === 'y') {
      const p = z
      const q = x
      z = q
      x = -p
    } else {
      const p = x
      const q = y
      x = q
      y = -p
    }
  }

  return [x, y, z] as Vector3i
}

/**
 * A cubie's current rotation, expressed as where its three LOCAL axes
 * currently point in WORLD space — i.e. the columns of a 3x3 rotation
 * matrix, stored as three integer unit vectors. This is the "orientation"
 * half of a physical cubie's state (the other half being gridPosition).
 *
 * Identity means the cubie is un-rotated: local +x points world +x, etc.
 * Every cubie starts here; applyMove rotates this alongside gridPosition,
 * and NEVER touches sticker colors — see cube/CubeMove.ts.
 */
export interface Orientation {
  worldOfLocalX: Vector3i
  worldOfLocalY: Vector3i
  worldOfLocalZ: Vector3i
}

export const IDENTITY_ORIENTATION: Orientation = {
  worldOfLocalX: [1, 0, 0],
  worldOfLocalY: [0, 1, 0],
  worldOfLocalZ: [0, 0, 1],
}

/** Rotates an entire orientation frame (all three basis vectors) by the
 * same quarter-turn transform used for position — a physical cubie's
 * position and rotation always change together, by construction. */
export function rotateOrientation(axis: Axis, orientation: Orientation, steps: number): Orientation {
  return {
    worldOfLocalX: rotateVectorAroundAxis(axis, orientation.worldOfLocalX, steps),
    worldOfLocalY: rotateVectorAroundAxis(axis, orientation.worldOfLocalY, steps),
    worldOfLocalZ: rotateVectorAroundAxis(axis, orientation.worldOfLocalZ, steps),
  }
}

function negate([x, y, z]: Vector3i): Vector3i {
  return [-x, -y, -z] as Vector3i
}

/** Given one of a cubie's local faces and its current orientation, returns
 * the WORLD-space unit vector that local face currently points toward.
 * This is how "local +x sticker" becomes "currently on the world R face"
 * — used both for rendering (a sticker's world-facing direction doesn't
 * actually need to be computed for placement, since the group's own
 * quaternion handles that) and, critically, for face SELECTION: clicking
 * a sticker needs to report which world face it currently sits on. */
export function worldDirectionOfLocalAxis(localAxis: LocalAxis, orientation: Orientation): Vector3i {
  const isPositive = localAxis[0] === '+'
  const letter = localAxis[1] as Axis
  const base =
    letter === 'x' ? orientation.worldOfLocalX : letter === 'y' ? orientation.worldOfLocalY : orientation.worldOfLocalZ
  return isPositive ? base : negate(base)
}

export function getWorldFaceForLocalAxis(localAxis: LocalAxis, orientation: Orientation): FaceName {
  return vectorToFace(worldDirectionOfLocalAxis(localAxis, orientation))
}
