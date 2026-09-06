/**
 * useGesture.ts
 * -------------
 * React hook that owns the complete MediaPipe HandLandmarker lifecycle:
 * camera permission → video stream → model loading → rAF detection loop →
 * swipe detection → onGesture callback. Cleanup reverses every step in
 * order when `enabled` becomes false or the component unmounts.
 *
 * This hook deliberately contains NO cube logic. Its entire output is a
 * SwipeDirection emitted via `onGesture`. What that direction means for
 * the selected face's rotation is GestureController's concern.
 *
 * ─── Asset paths (both served from public/ for offline demo use) ─────────
 *
 *   public/mediapipe/wasm/   — copied from node_modules/@mediapipe/tasks-vision/wasm/
 *   public/models/hand_landmarker.task  — 7.5 MB float16 model
 *
 * ─── Timing ──────────────────────────────────────────────────────────────
 *
 * The rAF callback receives a DOMHighResTimeStamp measured in milliseconds,
 * which is equivalent to performance.now(). MediaPipe's detectForVideo()
 * also expects milliseconds and requires the timestamp to be
 * monotonically increasing across calls — the rAF timestamp satisfies both
 * requirements. Date.now() is intentionally NOT used: it is wall-clock time
 * and can jump backwards (NTP, DST, etc.), which would cause MediaPipe to
 * throw an invalid-timestamp error.
 *
 * ─── Animation lock ──────────────────────────────────────────────────────
 *
 * `isAnimatingRef` is a RefObject<boolean> supplied by the caller. Reading
 * `.current` inside the rAF callback always gives the freshest value
 * without triggering re-renders or stale-closure issues — exactly the same
 * pattern used by GameManager to gate the animation queue.
 *
 * ─── Performance note ────────────────────────────────────────────────────
 *
 * MediaPipe HandLandmarker in VIDEO mode does NOT short-circuit when no
 * hand is present — it still runs inference on every frame. Actual frame
 * rate depends on hardware. Do not assume 60 FPS with hand tracking
 * running; benchmark on the target device before the demo.
 */

import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision'
import {
  palmCentroid,
  detectSwipe,
  SWIPE_THRESHOLD,
  GESTURE_COOLDOWN_MS,
} from './GestureDetector'
import type { SwipeDirection, Point2D } from './GestureDetector'

// ─── Asset paths ─────────────────────────────────────────────────────────────

/** Path to the locally-hosted MediaPipe WASM runtime (under public/). */
const MEDIAPIPE_WASM_PATH = '/mediapipe/wasm'

/** Path to the locally-hosted HandLandmarker float16 model (under public/). */
const MODEL_PATH = '/models/hand_landmarker.task'

// ─── Hook interface ───────────────────────────────────────────────────────────

export interface UseGestureOptions {
  /**
   * Whether gesture detection should be active. The single source of truth
   * for on/off lives in GestureController — this hook does not maintain its
   * own enabled state. When this transitions from true → false the hook
   * cleans up the camera and HandLandmarker completely.
   */
  enabled: boolean
  /**
   * Ref-backed animation lock. Read inside the rAF loop as `.current` so
   * the value is always fresh — no stale-closure risk, no re-renders.
   * Provide the same ref that GameManager's animation queue reads.
   */
  isAnimatingRef: RefObject<boolean>
  /**
   * Callback invoked at most once per GESTURE_COOLDOWN_MS, only when a
   * swipe passes all gates (hand detected, above threshold, not animating,
   * not in cooldown). The direction is raw spatial movement — mapping to
   * CW/CCW is GestureController's responsibility.
   */
  onGesture: (direction: SwipeDirection) => void
  /**
   * Ref to the <video> element that receives the webcam stream. The element
   * must exist in the DOM before the hook mounts it (i.e. the ref should be
   * attached to a rendered element). Created and owned by the caller (e.g.
   * WebcamPreview) so that the video can also be rendered to a canvas.
   */
  videoRef: RefObject<HTMLVideoElement | null>
}

export interface UseGestureReturn {
  /** True once the video stream is playing and inference can begin. */
  webcamReady: boolean
  /**
   * Non-null if an unrecoverable error occurred (camera denied, model load
   * failure, etc.). The string is human-readable and suitable for UI display.
   * Null while initializing or when successfully running.
   */
  webcamError: string | null
  /**
   * Ref holding the raw NormalizedLandmark[][] from the most recent
   * detectForVideo call. Empty array when no hand is in frame. Written
   * in the rAF loop — NOT React state — so reading it in WebcamPreview's
   * own rAF loop never causes extra renders. Cleared on cleanup.
   */
  latestLandmarksRef: RefObject<NormalizedLandmark[][]>
}

// ─── Hook implementation ──────────────────────────────────────────────────────

export function useGesture({
  enabled,
  isAnimatingRef,
  onGesture,
  videoRef,
}: UseGestureOptions): UseGestureReturn {
  const [webcamReady, setWebcamReady] = useState(false)
  const [webcamError, setWebcamError] = useState<string | null>(null)

  // Store onGesture in a ref so the rAF loop always calls the latest version
  // without needing to restart the effect when the callback identity changes.
  const onGestureRef = useRef<(direction: SwipeDirection) => void>(onGesture)
  onGestureRef.current = onGesture

  // Refs used inside the rAF loop — mutations here never trigger re-renders.
  const landmarkerRef = useRef<HandLandmarker | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafIdRef = useRef<number | null>(null)
  const prevCentroidRef = useRef<Point2D | null>(null)
  const lastGestureTimeRef = useRef<number>(0)
  // Ref holding the latest landmark result — written each frame, read by
  // WebcamPreview's canvas loop. Empty array = no hand currently detected.
  const latestLandmarksRef = useRef<NormalizedLandmark[][]>([])

  useEffect(() => {
    // Do nothing when disabled — the cleanup return handles teardown.
    if (!enabled) return

    // `cancelled` is the single abort flag for the async init sequence.
    // Every await checks it before proceeding so no orphaned work continues
    // after the effect cleans up (e.g. if `enabled` flips false mid-init).
    let cancelled = false

    // Local references so the cleanup closure can always reach them even if
    // the refs haven't been set yet (race between cleanup and async init).
    let localLandmarker: HandLandmarker | null = null
    let localStream: MediaStream | null = null
    let localRafId: number | null = null

    async function init(): Promise<void> {
      try {
        // ── Step 1: Load MediaPipe tasks-vision dynamically ────────────────
        // Dynamic import keeps the bundle split clean — the ~2 MB tasks-vision
        // library is only loaded when gesture mode is actually turned on.
        const { FilesetResolver, HandLandmarker } = await import(
          '@mediapipe/tasks-vision'
        )
        if (cancelled) return

        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_PATH)
        if (cancelled) return

        // ── Step 2: Create HandLandmarker in VIDEO mode ────────────────────
        // runningMode must be set at creation time via createFromOptions —
        // not via setOptions after the fact, which would require a full
        // re-initialization internally.
        localLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: MODEL_PATH,
            // Prefer GPU delegate for lower latency; falls back to CPU
            // automatically if the GPU backend isn't available.
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        })
        if (cancelled) {
          localLandmarker.close()
          return
        }
        landmarkerRef.current = localLandmarker

        // ── Step 3: Request camera access ─────────────────────────────────
        localStream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: 'user',
          },
          audio: false,
        })
        if (cancelled) {
          localStream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = localStream

        // ── Step 4: Wire stream → video element ───────────────────────────
        const video = videoRef.current
        if (!video) {
          throw new Error(
            'videoRef is not attached to a DOM element. ' +
              'Ensure <video ref={videoRef}> is rendered before enabling gestures.',
          )
        }
        video.srcObject = localStream

        // Wait for the browser to parse the stream's metadata (dimensions,
        // duration) — play() before this can fail on some browsers.
        await new Promise<void>((resolve, reject) => {
          // Guard: if metadata already loaded (e.g. fast browser), resolve immediately.
          if (video.readyState >= 1 /* HAVE_METADATA */) {
            resolve()
            return
          }
          const onMeta = () => { cleanup(); resolve() }
          const onErr = () => { cleanup(); reject(new Error('Video metadata load failed')) }
          const cleanup = () => {
            video.removeEventListener('loadedmetadata', onMeta)
            video.removeEventListener('error', onErr)
          }
          video.addEventListener('loadedmetadata', onMeta, { once: true })
          video.addEventListener('error', onErr, { once: true })
        })
        if (cancelled) return

        await video.play()
        if (cancelled) return

        setWebcamReady(true)

        // ── Step 5: Start the rAF detection loop ──────────────────────────
        function detect(timestamp: DOMHighResTimeStamp): void {
          // Check cancelled first — cleanup may have run before this frame.
          if (cancelled) return

          const lm = landmarkerRef.current
          const vid = videoRef.current

          // Guard: if either reference is gone, stop the loop.
          if (!lm || !vid) return

          // Guard: don't call detectForVideo on a video that hasn't received
          // data yet (readyState < HAVE_CURRENT_DATA). Re-queue and wait.
          if (vid.readyState < 2 /* HAVE_CURRENT_DATA */) {
            localRafId = requestAnimationFrame(detect)
            rafIdRef.current = localRafId
            return
          }

          // ── Inference ──────────────────────────────────────────────────
          // timestamp is DOMHighResTimeStamp (ms, monotonically increasing),
          // which is exactly what detectForVideo requires.
          const result = lm.detectForVideo(vid, timestamp)

          if (result.landmarks.length > 0) {
            // At least one hand detected — compute its palm centroid.
            const firstHand: NormalizedLandmark[] = result.landmarks[0]
            const centroid = palmCentroid(firstHand)

            if (centroid && prevCentroidRef.current) {
              // ── Swipe detection ──────────────────────────────────────
              const swipe = detectSwipe(
                prevCentroidRef.current,
                centroid,
                SWIPE_THRESHOLD,
              )

              if (swipe) {
                const now = performance.now()
                const cooldownExpired =
                  now - lastGestureTimeRef.current > GESTURE_COOLDOWN_MS
                // isAnimatingRef.current is always the live value — no stale closure.
                const notAnimating = !isAnimatingRef.current

                if (cooldownExpired && notAnimating) {
                  lastGestureTimeRef.current = now
                  onGestureRef.current(swipe)
                }
              }
            }

            // Update previous centroid for the next frame.
            prevCentroidRef.current = centroid
            // Publish landmarks for WebcamPreview's canvas drawing loop.
            latestLandmarksRef.current = result.landmarks
          } else {
            // No hand in frame — reset so that when the hand re-enters the
            // frame, the first centroid comparison is against null and no
            // spurious "entry swipe" fires.
            prevCentroidRef.current = null
            latestLandmarksRef.current = []
          }

          // Queue next frame unconditionally — the loop runs as long as
          // enabled is true and the component is mounted.
          localRafId = requestAnimationFrame(detect)
          rafIdRef.current = localRafId
        }

        localRafId = requestAnimationFrame(detect)
        rafIdRef.current = localRafId
      } catch (err) {
        if (cancelled) return

        const msg = err instanceof Error ? err.message : String(err)

        // Distinguish camera-denial from other failures for a friendlier UI message.
        const isDenied =
          msg.includes('Permission denied') ||
          msg.includes('NotAllowedError') ||
          msg.includes('NotFoundError')

        setWebcamError(
          isDenied
            ? 'Camera access denied. Enable camera permissions and try again.'
            : `Gesture mode failed to start: ${msg}`,
        )
      }
    }

    init()

    // ── Cleanup ────────────────────────────────────────────────────────────
    // Runs when `enabled` flips false OR when the component unmounts.
    // Order matters: stop the loop first, then close MediaPipe, then stop
    // the camera tracks so the browser's camera-in-use indicator goes dark.
    return () => {
      cancelled = true

      // 1. Cancel the pending animation frame.
      if (localRafId !== null) {
        cancelAnimationFrame(localRafId)
        localRafId = null
      }
      rafIdRef.current = null

      // 2. Close the HandLandmarker (frees WASM memory).
      if (localLandmarker) {
        try {
          localLandmarker.close()
        } catch {
          // close() can throw if the landmarker was never fully initialized.
          // Safe to ignore — the WASM context will be GC'd regardless.
        }
        localLandmarker = null
      }
      landmarkerRef.current = null

      // 3. Stop all camera tracks (kills the camera-in-use indicator light).
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop())
        localStream = null
      }
      streamRef.current = null

      // 4. Detach the stream from the video element.
      const video = videoRef.current
      if (video) {
        video.srcObject = null
        // Belt-and-suspenders: clear any pending event listeners that the
        // Promise-based metadata wait may have left behind.
        video.onloadedmetadata = null
        video.onerror = null
      }

      // 5. Reset per-frame state so a future re-enable starts cleanly.
      prevCentroidRef.current = null
      lastGestureTimeRef.current = 0
      latestLandmarksRef.current = []

      setWebcamReady(false)
      setWebcamError(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // Intentionally omitting videoRef and isAnimatingRef: they are RefObjects
    // whose identity is stable across renders (created with useRef). Adding
    // them would cause unnecessary effect restarts without any benefit.
  }, [enabled])

  return { webcamReady, webcamError, latestLandmarksRef }
}
