/**
 * Lighting.tsx
 *
 * Isolated lighting rig for the cube scene. Kept separate from CubeScene
 * so lighting can be tuned/polished (Phase 12) without touching scene
 * composition or camera logic.
 *
 * Demonstrates the CG lighting concepts required by the brief:
 *  - ambient/environment lighting (soft fill, no harsh shadows)
 *  - a directional "key" light that casts shadows and defines form
 *  - a dimmer rim/fill light from the opposite side to avoid pure-black
 *    shadow faces on the cube
 */
export default function Lighting() {
  return (
    <>
      <ambientLight intensity={0.45} />

      <directionalLight
        position={[5, 8, 5]}
        intensity={1.2}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />

      {/* Cool rim light from the back-left, unshadowed, just to soften the dark side of the cube */}
      <directionalLight position={[-6, 3, -4]} intensity={0.35} color="#8ea2ff" />
    </>
  )
}
