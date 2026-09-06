import { Suspense, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, ContactShadows, PerspectiveCamera } from '@react-three/drei'
import Lighting from '@/graphics/Lighting'
import Cube3D, { type Cube3DHandle } from '@/graphics/Cube3D'
import AnimationManager from '@/animation/AnimationManager'
import { useCube } from '@/hooks/useCube'
import { CAMERA_FOV, CAMERA_START_POSITION, SCENE_BACKGROUND } from '@/utils/constants'

/**
 * CubeScene.tsx is the single entry point into the 3D world. App.tsx mounts
 * this once and never reaches inside it — everything below this line is
 * owned by the graphics layer.
 *
 * Phase 4 update: mounts AnimationManager alongside Cube3D. Cube3D exposes
 * an imperative handle (getCubieObjects) via ref, which is exactly what
 * AnimationManager needs to find the 9 Object3D instances to re-parent for
 * whichever move GameManager currently has active — see
 * animation/AnimationManager.tsx for the actual hierarchy/rotation work.
 *
 * NOT yet implemented here (intentionally deferred):
 *  - CameraController orbit/reset/zoom API beyond drei's OrbitControls defaults
 */
export default function CubeScene() {
  const { selectFace, activeMove, affectedIds, onAnimationComplete } = useCube()
  const cubeRef = useRef<Cube3DHandle>(null)

  return (
    <Canvas shadows dpr={[1, 2]} gl={{ antialias: true }} onPointerMissed={() => selectFace(null)}>
      <color attach="background" args={[SCENE_BACKGROUND]} />
      <fog attach="fog" args={[SCENE_BACKGROUND, 10, 22]} />

      <PerspectiveCamera makeDefault fov={CAMERA_FOV} position={CAMERA_START_POSITION} />
      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={3.5}
        maxDistance={10}
        enableDamping
        dampingFactor={0.08}
      />

      <Lighting />

      <Suspense fallback={null}>
        <Cube3D ref={cubeRef} />
        <ContactShadows position={[0, -1.65, 0]} opacity={0.55} scale={10} blur={2.2} far={4} />
      </Suspense>

      <AnimationManager
        activeMove={activeMove}
        affectedIds={affectedIds}
        getCubieObjects={() => cubeRef.current?.getCubieObjects() ?? []}
        onComplete={onAnimationComplete}
      />
    </Canvas>
  )
}
