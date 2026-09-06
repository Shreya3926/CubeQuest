import { forwardRef, useImperativeHandle, useRef } from 'react'
import * as THREE from 'three'
import Cubie from '@/graphics/Cubie'
import { useCube } from '@/hooks/useCube'
import { CUBIE_GAP } from '@/utils/constants'
import type { CubieRef } from '@/animation/AnimationManager'

export interface Cube3DHandle {
  /** Returns a live snapshot of every cubie's current Object3D — used by
   * AnimationManager to find the 9 objects it needs to re-parent into a
   * pivot group for the active move. Refs (not React state) because the
   * animation layer needs direct scene-graph access, not re-render-driven
   * data. */
  getCubieObjects: () => CubieRef[]
}

/**
 * Cube3D.tsx
 * ----------
 * Composes the full Rubik's Cube from <Cubie> instances, reading current
 * cubie state (position + orientation + permanent sticker identity) from
 * CubeContext.
 *
 * Phase 4 addition: each Cubie's root <group> is captured into a ref map
 * keyed by stable cubie id. AnimationManager reads this map (via the
 * forwarded getCubieObjects handle) to grab the actual THREE.Object3D
 * instances it needs to re-parent — something plain React props can't
 * express, since re-parenting is an imperative scene-graph operation, not
 * a declarative render output.
 */
const Cube3D = forwardRef<Cube3DHandle>(function Cube3D(_props, ref) {
  const { cubies, selectedFace, selectFace } = useCube()
  const objectRefs = useRef<Map<string, THREE.Object3D>>(new Map())

  useImperativeHandle(ref, () => ({
    getCubieObjects: () =>
      Array.from(objectRefs.current.entries()).map(([id, object]) => ({ id, object })),
  }))

  return (
    <group>
      {cubies.map((cubie) => {
        const [x, y, z] = cubie.gridPosition
        const worldPosition: [number, number, number] = [x * CUBIE_GAP, y * CUBIE_GAP, z * CUBIE_GAP]
        return (
          <Cubie
            key={cubie.id}
            definition={cubie}
            worldPosition={worldPosition}
            selectedFace={selectedFace}
            onSelectFace={selectFace}
            registerObject={(object) => {
              if (object) objectRefs.current.set(cubie.id, object)
              else objectRefs.current.delete(cubie.id)
            }}
          />
        )
      })}
    </group>
  )
})

export default Cube3D
