import { RoundedBox } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import {
  CUBIE_SIZE,
  HIGHLIGHT_COLOR,
  HIGHLIGHT_EMISSIVE_INTENSITY,
  STICKER_CORNER_RADIUS,
  STICKER_DEPTH,
  STICKER_SIZE_RATIO,
} from '@/utils/constants'

interface StickerProps {
  color: string
  /** Local position relative to the owning cubie's origin. */
  position: [number, number, number]
  /** Local rotation relative to the owning cubie's origin. */
  rotation: [number, number, number]
  /** True when this sticker's logical face is the currently selected face. */
  selected?: boolean
  /** Fired on click — Cubie.tsx supplies this to report which face was hit. */
  onClick?: (event: ThreeEvent<MouseEvent>) => void
}

/**
 * Sticker.tsx
 * -----------
 * A single colored square on one face of one cubie. This component knows
 * nothing about which face it represents or the cube's logical state — it
 * just draws a rounded, slightly raised, glossy-plastic slab at the
 * position/rotation it's told to, reports clicks upward, and glows when
 * told it's selected. Cubie.tsx computes the transforms and face identity;
 * this component's rendering logic never changes between phases.
 *
 * The click handler here IS the raycasting step: React Three Fiber
 * maintains a THREE.Raycaster internally and only fires onClick when that
 * raycaster's intersection test actually hits this mesh, so "click a
 * sticker" and "raycast against the scene" are the same event.
 */
export default function Sticker({ color, position, rotation, selected = false, onClick }: StickerProps) {
  const size = CUBIE_SIZE * STICKER_SIZE_RATIO

  return (
    <RoundedBox
      args={[size, size, STICKER_DEPTH]}
      radius={STICKER_CORNER_RADIUS}
      smoothness={3}
      position={position}
      rotation={rotation}
      castShadow
      onClick={onClick}
      onPointerOver={(event) => {
        event.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
      }}
    >
      <meshStandardMaterial
        color={color}
        roughness={0.28}
        metalness={0.02}
        emissive={selected ? HIGHLIGHT_COLOR : '#000000'}
        emissiveIntensity={selected ? HIGHLIGHT_EMISSIVE_INTENSITY : 0}
      />
    </RoundedBox>
  )
}
