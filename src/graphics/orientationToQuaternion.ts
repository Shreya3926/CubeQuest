import * as THREE from 'three'
import type { Orientation } from '@/cube/CubeGeometry'

/**
 * orientationToQuaternion.ts
 * ---------------------------
 * Converts a pure-math Orientation (three integer basis vectors — see
 * cube/CubeGeometry.ts) into a THREE.Quaternion, so a cubie's <group> can
 * be given ONE authoritative `quaternion` prop derived directly from
 * CubeState. This is the only place Orientation touches Three.js; the
 * cube/ layer itself stays renderer-free, matching the same discipline as
 * CubeState.ts and CubeMove.ts.
 *
 * makeBasis builds a rotation matrix directly from the three world-space
 * directions the cubie's local x/y/z axes currently point along — exactly
 * what Orientation already stores, so this is a direct, lossless
 * translation rather than a re-derivation.
 */
export function orientationToQuaternion(orientation: Orientation): THREE.Quaternion {
  const xAxis = new THREE.Vector3(...orientation.worldOfLocalX)
  const yAxis = new THREE.Vector3(...orientation.worldOfLocalY)
  const zAxis = new THREE.Vector3(...orientation.worldOfLocalZ)
  const matrix = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)
  return new THREE.Quaternion().setFromRotationMatrix(matrix)
}
