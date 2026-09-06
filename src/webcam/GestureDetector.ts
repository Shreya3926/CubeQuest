/**
 * GestureDetector.ts
 * ------------------
 * Pure math — no React, no DOM, no MediaPipe import. Takes the 21
 * NormalizedLandmark points MediaPipe produces and returns a SwipeDirection
 * (or null if no gesture was detected). Kept separate so the detection
 * logic is independently unit-testable without a camera, browser, or
 * renderer in the loop.
 *
 * Landmark indices used (MediaPipe Hand Landmarker spec):
 *   0  — wrist
 *   5  — index finger MCP (first knuckle)
 *  17  — pinky finger MCP (first knuckle)
 *
 * These three points form a stable triangle at the base of the palm. Using
 * their centroid rather than a single fingertip gives a smooth, jitter-
 * resistant signal: fingertips oscillate even when the hand is held still,
 * whereas the palm base barely moves.
 *
 * Swipe detection:
 *   - Compare the centroid from the PREVIOUS frame to the centroid from
 *     the CURRENT frame.
 *   - If neither axis exceeds SWIPE_THRESHOLD, emit null (no gesture).
 *   - If both axes exceed the threshold, the dominant axis wins (the one
 *     with greater absolute delta) — prevents corner-case diagonals from
 *     firing an ambiguous move.
 *   - Normalized MediaPipe coordinates: x ∈ [0,1] left→right (mirrored
 *     from the camera's perspective, so the user's right hand moving right
 *     produces an increasing x), y ∈ [0,1] top→bottom.
 *
 * The UP/DOWN → CW/CCW mapping lives in GestureController, NOT here.
 * This file only answers "which direction did the palm move?" — what that
 * means for a given face's rotation is the controller's concern.
 */

export type SwipeDirection = 'LEFT' | 'RIGHT' | 'UP' | 'DOWN'

export interface Point2D {
  x: number
  y: number
}

/**
 * Minimal shape of the landmark objects MediaPipe produces.
 * Declared here (not imported from @mediapipe/tasks-vision) so this file
 * stays free of external dependencies and unit-testable without the SDK.
 */
export interface NormalizedLandmark {
  x: number
  y: number
  z: number
}

/** Indices of the three palm-base landmarks used for the centroid. */
const PALM_INDICES = [0, 5, 17] as const

/**
 * Returns the centroid of the three stable palm-base landmarks.
 * Exported so callers can cache the current frame's centroid and pass it
 * as `prev` on the next frame without re-computing inside detectSwipe.
 *
 * Returns null if the landmarks array doesn't have all required indices
 * (defensive — MediaPipe should always produce 21 points, but the caller
 * must not crash if it ever doesn't).
 */
export function palmCentroid(landmarks: NormalizedLandmark[]): Point2D | null {
  for (const i of PALM_INDICES) {
    if (!landmarks[i]) return null
  }
  const sumX = PALM_INDICES.reduce<number>((acc, i) => acc + landmarks[i].x, 0)
  const sumY = PALM_INDICES.reduce<number>((acc, i) => acc + landmarks[i].y, 0)
  return { x: sumX / PALM_INDICES.length, y: sumY / PALM_INDICES.length }
}

/**
 * Given the palm centroid from the PREVIOUS frame and the CURRENT frame,
 * returns the dominant SwipeDirection if either axis exceeds `threshold`,
 * or null if the movement was sub-threshold (hand held still or barely
 * moving).
 *
 * `threshold` is in normalized MediaPipe coordinates (0–1). A value of
 * 0.05 means 5% of the video width/height — roughly 32px at 640×480.
 * Callers should pass SWIPE_THRESHOLD (see below) rather than a magic
 * number so the value stays in one place.
 */
export function detectSwipe(
  prev: Point2D,
  curr: Point2D,
  threshold: number,
): SwipeDirection | null {
  const dx = curr.x - prev.x
  const dy = curr.y - prev.y
  const absDx = Math.abs(dx)
  const absDy = Math.abs(dy)

  // Sub-threshold in both axes — not a gesture, just hand jitter or stillness.
  if (absDx < threshold && absDy < threshold) return null

  // Dominant axis wins. Ties go to horizontal (arbitrary, consistent).
  if (absDx >= absDy) {
    return dx > 0 ? 'RIGHT' : 'LEFT'
  } else {
    return dy > 0 ? 'DOWN' : 'UP'
  }
}

/**
 * Default swipe threshold in normalized coordinates.
 * 0.06 ≈ 6% of frame width at 640px ≈ ~38px per-frame delta.
 * Tuned to require a deliberate swipe without demanding exaggerated motion.
 * Exposed as a named constant so GestureController (or a settings screen
 * later) can override it without touching this file.
 */
export const SWIPE_THRESHOLD = 0.06

/**
 * Cooldown period (ms) between consecutive gesture fires.
 * After a swipe is detected, further gestures are suppressed for this
 * long regardless of how quickly the hand moves — prevents one physical
 * swipe from firing a move on every intermediate frame.
 */
export const GESTURE_COOLDOWN_MS = 800
