import type { Move } from '@/cube/CubeMove'

/**
 * AnimationQueue.ts
 * -----------------
 * Enforces the "gesture lock until the current animation completes" rule
 * from the project brief — but written generically, since keyboard spam,
 * rapid button clicks, and (Phase 9/10) webcam gestures all need the exact
 * same protection: only one move may be physically rotating at a time,
 * and any additional moves requested meanwhile queue up rather than being
 * dropped or, worse, applied instantly out of order.
 *
 * This is intentionally a dumb FIFO with no Three.js/React dependency —
 * AnimationManager is the only thing that drains it.
 */
export class AnimationQueue {
  private pending: Move[] = []
  private _isAnimating = false

  get isAnimating(): boolean {
    return this._isAnimating
  }

  enqueue(move: Move): void {
    this.pending.push(move)
  }

  /** Called by AnimationManager once it's ready to start a new rotation.
   * Returns undefined if nothing is queued. */
  dequeue(): Move | undefined {
    return this.pending.shift()
  }

  get hasPending(): boolean {
    return this.pending.length > 0
  }

  markAnimationStarted(): void {
    this._isAnimating = true
  }

  markAnimationFinished(): void {
    this._isAnimating = false
  }
}
