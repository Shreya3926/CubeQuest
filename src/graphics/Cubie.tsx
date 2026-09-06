import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import type * as THREE from 'three'
import Sticker from '@/graphics/Sticker'
import { orientationToQuaternion } from '@/graphics/orientationToQuaternion'
import type { CubieDefinition } from '@/cube/CubeState'
import type { FaceName, LocalAxis } from '@/cube/CubeGeometry'
import { getWorldFaceForLocalAxis } from '@/cube/CubeGeometry'
import { CUBIE_BODY_COLOR, CUBIE_SIZE, STICKER_DEPTH, STICKER_SURFACE_GAP } from '@/utils/constants'

/**
 * Cubie.tsx
 * ---------
 * PHASE 4 BUG-FIX REWRITE.
 *
 * Previously this component read `definition.stickers` (keyed by WORLD
 * face) and placed each sticker at a position/rotation computed from that
 * world-face key. Since applyMove permuted which world-face key a color
 * was stored under, this caused the sticker's LOCAL placement to snap back
 * to a canonical slot every render — fighting against whatever physical
 * rotation the cubie's mesh had actually accumulated from the animation
 * layer. That mismatch is what produced skewed/thin-strip stickers.
 *
 * Fixed model: a cubie's stickers live at FIXED LOCAL slots
 * (LOCAL_FACE_TRANSFORMS below), forever — this never changes, regardless
 * of how many times the cubie has turned. The cubie's entire accumulated
 * rotation is instead expressed ONE time, as a single `quaternion` on the
 * root <group>, derived from CubeState's `orientation` field (see
 * graphics/orientationToQuaternion.ts). There is exactly one thing that
 * can visually rotate this cubie — this group's own transform — so there
 * is no longer any way for two independent rotations to compound.
 *
 * Because the sticker's world-facing direction is now fully determined by
 * (fixed local slot) + (group quaternion), a click needs to LOOK UP which
 * world face a given local sticker currently corresponds to — that's
 * getWorldFaceForLocalAxis, imported from the same pure-math module
 * CubeMove.ts uses, so the two are guaranteed to agree.
 */

const HALF = CUBIE_SIZE / 2
const OFFSET = HALF + STICKER_DEPTH / 2 + STICKER_SURFACE_GAP

/**
 * Fixed LOCAL placement for a sticker on each of a cubie's 6 local faces.
 * This is the cubie's own body geometry — completely independent of which
 * way the cubie is currently turned. Compare to the old FACE_TRANSFORMS,
 * which was keyed by world FaceName and therefore silently changed
 * meaning every time a move permuted the sticker map's keys.
 */
const LOCAL_FACE_TRANSFORMS: Record<
  LocalAxis,
  { position: [number, number, number]; rotation: [number, number, number] }
> = {
  '+y': { position: [0, OFFSET, 0], rotation: [Math.PI / 2, 0, 0] },
  '-y': { position: [0, -OFFSET, 0], rotation: [-Math.PI / 2, 0, 0] },
  '+z': { position: [0, 0, OFFSET], rotation: [0, 0, 0] },
  '-z': { position: [0, 0, -OFFSET], rotation: [0, Math.PI, 0] },
  '+x': { position: [OFFSET, 0, 0], rotation: [0, Math.PI / 2, 0] },
  '-x': { position: [-OFFSET, 0, 0], rotation: [0, -Math.PI / 2, 0] },
}

interface CubieProps {
  definition: CubieDefinition
  /** World-space position for this cubie's center (gridPosition * CUBIE_GAP, computed by Cube3D). */
  worldPosition: [number, number, number]
  /** Currently selected face (a WORLD face), or null if none. */
  selectedFace: FaceName | null
  /** Called with the WORLD face a clicked sticker currently sits on. */
  onSelectFace: (face: FaceName | null) => void
  /** Ref callback reporting this cubie's root Object3D (or null on unmount) up to Cube3D. */
  registerObject?: (object: THREE.Object3D | null) => void
}

export default function Cubie({
  definition,
  worldPosition,
  selectedFace,
  onSelectFace,
  registerObject,
}: CubieProps) {
  // Memoized on the orientation object's reference, not its contents —
  // applyMove returns the SAME cubie (and therefore the same orientation
  // reference) unchanged for the 17 cubies NOT in a move's layer each
  // turn, so this only recomputes for the 9 that actually rotated.
  const quaternion = useMemo(() => orientationToQuaternion(definition.orientation), [definition.orientation])

  const localFaceEntries = Object.entries(definition.localStickers) as [LocalAxis, string][]

  return (
    <group position={worldPosition} quaternion={quaternion} ref={registerObject}>
      <RoundedBox args={[CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE]} radius={0.09} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial color={CUBIE_BODY_COLOR} roughness={0.6} metalness={0.05} />
      </RoundedBox>

      {localFaceEntries.map(([localAxis, color]) => {
        const { position, rotation } = LOCAL_FACE_TRANSFORMS[localAxis]
        const currentWorldFace = getWorldFaceForLocalAxis(localAxis, definition.orientation)

        function handleClick(event: ThreeEvent<MouseEvent>) {
          event.stopPropagation()
          onSelectFace(currentWorldFace)
        }

        return (
          <Sticker
            key={localAxis}
            color={color}
            position={position}
            rotation={rotation}
            selected={currentWorldFace === selectedFace}
            onClick={handleClick}
          />
        )
      })}
    </group>
  )
}
