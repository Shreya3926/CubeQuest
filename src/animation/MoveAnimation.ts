/**
 * MoveAnimation.ts
 * ----------------
 * Describes ONE in-flight face rotation as pure data + pure math — no
 * Three.js objects live in here except the Object3D references it's told
 * to animate. AnimationManager (the React/R3F-facing piece) owns actually
 * creating/destroying the pivot group and driving this forward each frame.
 *
 * Separating "the math of one rotation" from "the orchestration of the
 * animation loop" mirrors the CubeState/CubeMove split: this file could be
 * unit-tested with a fake clock and no renderer at all.
 */

/** Ease-in-out cubic. Chosen over linear specifically to demonstrate
 * *why* easing matters for this CG project: a linear ramp has a visible,
 * jarring velocity discontinuity at t=0 and t=1 (it starts and stops
 * instantly at full speed); ease-in-out has zero velocity at both
 * endpoints, so the turn visually "settles" instead of snapping still. */
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

export interface MoveAnimationConfig {
  /** Radians to rotate through, sign included (e.g. -PI/2 for a CW quarter turn). */
  targetAngle: number
  /** Total duration in milliseconds. */
  durationMs: number
}

/**
 * A minimal stateful progress tracker. `advance(deltaSeconds)` returns the
 * CURRENT eased angle for this frame; `isComplete` flips true once the
 * full duration has elapsed. AnimationManager reads `currentAngle` each
 * frame and writes it onto the pivot group's rotation — this class never
 * touches Three.js itself, keeping the interpolation math independently
 * verifiable from the rendering side effect it drives.
 */
export class MoveAnimation {
  readonly targetAngle: number
  private readonly durationSeconds: number
  private elapsedSeconds = 0

  constructor(config: MoveAnimationConfig) {
    this.targetAngle = config.targetAngle
    this.durationSeconds = config.durationMs / 1000
  }

  get isComplete(): boolean {
    return this.elapsedSeconds >= this.durationSeconds
  }

  /** Advances internal time and returns the eased angle for the CURRENT
   * elapsed time (already clamped to [0, targetAngle] at completion). */
  advance(deltaSeconds: number): number {
    this.elapsedSeconds = Math.min(this.elapsedSeconds + deltaSeconds, this.durationSeconds)
    const rawProgress = this.durationSeconds === 0 ? 1 : this.elapsedSeconds / this.durationSeconds
    const easedProgress = easeInOutCubic(rawProgress)
    return this.targetAngle * easedProgress
  }
}
