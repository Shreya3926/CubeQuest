import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BASE_ANGLE, FACE_AXIS } from '@/cube/CubeMove'
import type { Move } from '@/cube/CubeMove'
import { MoveAnimation } from '@/animation/MoveAnimation'
import { FACE_ROTATION_DURATION_MS } from '@/utils/constants'

/**
 * AnimationManager.tsx
 * ---------------------
 * THE hierarchical-transformation demo for this project. When a move needs
 * animating, this component:
 *
 *   1. Finds the Object3D for each of the 9 affected cubies (Cube3D keeps
 *      a ref registry — see cubieRefs — since we need direct imperative
 *      access, not just React props).
 *   2. Creates a temporary pivot THREE.Group at the cube's center and calls
 *      `pivot.attach(cubieMesh)` for each of the 9 — attach() computes each
 *      cubie's new LOCAL transform so its WORLD transform is unchanged at
 *      the instant of re-parenting (a pure change of coordinate basis, not
 *      a jump). This is the "9 R-layer cubies are grouped" step.
 *   3. Every frame (via useFrame, R3F's hook into the render loop / rAF),
 *      advances a MoveAnimation and writes the current eased angle onto
 *      `pivot.rotation[axis]`. Because the 9 cubies are children of pivot,
 *      rotating pivot rotates all 9 as one rigid body for free — Three.js
 *      recomputes each child's world matrix from parent.matrixWorld *
 *      child.matrix every frame. This is "Group smoothly rotates 90°".
 *   4. On completion, re-parents each cubie back to the main cube group
 *      via `.attach()` again (preserving world transform once more), then
 *      SNAPS position/quaternion to the nearest exact grid-aligned value
 *      to eliminate any floating-point drift accumulated over the
 *      animation. This is "Cubies are reattached".
 *   5. Only THEN calls onComplete, which is where GameManager commits the
 *      logical CubeState — "Logical CubeState is updated". Visual and
 *      logical state can never disagree because nothing reads/writes the
 *      logical state until this exact moment.
 *
 * Coordinate systems note: step 2's attach() is doing a real change-of-basis
 * — re-expressing each cubie's world-space transform in the pivot's local
 * coordinate system. Step 4's attach() does the reverse: re-expressing it
 * back in the main cube group's coordinate system. The cubie's world
 * transform is invariant across both operations; only which coordinate
 * frame we're describing it IN changes.
 */

export interface CubieRef {
  id: string
  object: THREE.Object3D
}

interface AnimationManagerProps {
  /** The currently-animating move, or null when idle. Owned by GameManager. */
  activeMove: Move | null
  /** All cubie Object3D refs, keyed by stable cubie id (see Cube3D's registry). */
  getCubieObjects: () => CubieRef[]
  /** Which cubie ids belong to the active move's layer (computed by the caller
   * from the CURRENT — pre-move — grid positions, since that's the only
   * moment those 9 ids are knowable). */
  affectedIds: string[]
  /** Called exactly once, after the pivot has finished rotating and cubies
   * have been re-parented + snapped back into the main group. */
  onComplete: () => void
}

/** The exact signed angle (radians) this move's pivot should rotate through,
 * reusing CubeMove.ts's BASE_ANGLE/FACE_AXIS tables so the animated angle
 * and the logical permutation are guaranteed to agree — there is only ONE
 * place direction/sign is decided, not two copies that could drift apart. */
function targetAngleFor(move: Move): number {
  return BASE_ANGLE[move.modifier] * FACE_AXIS[move.face].sign
}

/**
 * Renders nothing itself — it's a controller that reaches into the scene
 * graph imperatively via refs. useFrame gives it a hook into R3F's
 * requestAnimationFrame-driven render loop so the interpolation happens
 * in lockstep with real-time rendering rather than on a separate timer.
 */
export default function AnimationManager({
  activeMove,
  getCubieObjects,
  affectedIds,
  onComplete,
}: AnimationManagerProps) {
  const pivotRef = useRef<THREE.Group | null>(null)
  const animationRef = useRef<MoveAnimation | null>(null)
  const attachedObjectsRef = useRef<THREE.Object3D[]>([])
  const parentGroupRef = useRef<THREE.Object3D | null>(null)
  const activeMoveRef = useRef<Move | null>(null)

  // --- Step 1 + 2: build the pivot and re-parent the 9 cubies into it ------
  useEffect(() => {
    if (!activeMove) return
    activeMoveRef.current = activeMove

    const allCubies = getCubieObjects()
    const affectedSet = new Set(affectedIds)
    const targets = allCubies.filter((c) => affectedSet.has(c.id)).map((c) => c.object)

    if (targets.length === 0) {
      // Nothing to animate (shouldn't normally happen) — bail out immediately
      // rather than silently hanging the animation lock forever.
      onComplete()
      return
    }

    const commonParent = targets[0].parent
    parentGroupRef.current = commonParent

    const pivot = new THREE.Group()
    commonParent?.add(pivot)
    pivotRef.current = pivot

    // The change-of-basis step: world transform is preserved, only the
    // coordinate frame the transform is expressed in changes (main group -> pivot).
    for (const obj of targets) {
      pivot.attach(obj)
    }
    attachedObjectsRef.current = targets

    animationRef.current = new MoveAnimation({
      targetAngle: targetAngleFor(activeMove),
      durationMs: FACE_ROTATION_DURATION_MS,
    })

    // Cleanup runs if this effect re-fires (a new move starts) or unmounts
    // mid-flight — tears down the pivot so we never leak an orphaned group.
    return () => {
      if (pivotRef.current?.parent) {
        pivotRef.current.parent.remove(pivotRef.current)
      }
      pivotRef.current = null
      animationRef.current = null
      attachedObjectsRef.current = []
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMove])

  // --- Step 3: advance the interpolation every rendered frame --------------
  useFrame((_, delta) => {
    const pivot = pivotRef.current
    const animation = animationRef.current
    const move = activeMoveRef.current
    if (!pivot || !animation || !move) return

    const axis = FACE_AXIS[move.face].axis
    const currentAngle = animation.advance(delta)
    pivot.rotation.set(0, 0, 0)
    pivot.rotation[axis] = currentAngle

    if (animation.isComplete) {
      finishAnimation()
    }
  })

  // --- Step 4 + 5: detach, snap to exact grid transforms, commit state -----
  function finishAnimation() {
    const pivot = pivotRef.current
    const parentGroup = parentGroupRef.current
    if (!pivot || !parentGroup) return

    for (const obj of attachedObjectsRef.current) {
      // Reverse change-of-basis: back into the main cube group's coordinate frame.
      parentGroup.attach(obj)

      // Snap to eliminate floating-point drift: after many compounded
      // rotations, tiny errors (1e-15-scale) accumulate in position and
      // quaternion components. Rounding position to the nearest known grid
      // step and re-deriving a clean quaternion from the nearest 90°-aligned
      // Euler angle keeps the visual state exactly synchronized with the
      // logical grid the whole game runs on.
      obj.position.set(
        Math.round(obj.position.x * 100) / 100,
        Math.round(obj.position.y * 100) / 100,
        Math.round(obj.position.z * 100) / 100,
      )

      const euler = new THREE.Euler().setFromQuaternion(obj.quaternion, 'XYZ')
      const snap = (rad: number) => Math.round(rad / (Math.PI / 2)) * (Math.PI / 2)
      euler.set(snap(euler.x), snap(euler.y), snap(euler.z))
      obj.quaternion.setFromEuler(euler)
    }

    pivot.parent?.remove(pivot)
    pivotRef.current = null
    animationRef.current = null
    attachedObjectsRef.current = []
    parentGroupRef.current = null
    activeMoveRef.current = null

    onComplete()
  }

  return null
}
