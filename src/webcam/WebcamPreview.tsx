/**
 * WebcamPreview.tsx
 * -----------------
 * Floating webcam panel that appears in the bottom-right corner while
 * gesture mode is active. Responsibilities:
 *
 *   1. Hosts the <video> element that useGesture's stream wires to via
 *      videoRef (created in GameManager, shared here via context).
 *   2. Draws the MediaPipe 21-point hand skeleton on a <canvas> overlay,
 *      but ONLY when a hand is actually detected — the canvas is blank
 *      when no hand is visible (no empty skeleton flickering).
 *   3. Shows initializing / error states while the camera is starting.
 *   4. Provides a close button that calls toggleGestureMode(), turning
 *      off gesture mode (and triggering useGesture's cleanup).
 *
 * Canvas drawing notes:
 *   - The canvas runs its OWN rAF loop, reading latestLandmarksRef.current
 *     each frame. This is a plain ref (not React state), so landmark data
 *     never causes re-renders — the cube animation runs uninterrupted.
 *   - The video is CSS-mirrored (transform: scaleX(-1)) so the user sees
 *     a natural mirror of themselves. The canvas applies the same flip via
 *     ctx.scale(-1,1) + translate so landmark coordinates map correctly.
 *   - Landmark index highlights (yellow dots): 0 = wrist, 5 = index MCP,
 *     17 = pinky MCP — exactly the three points used for swipe detection,
 *     making it visually clear which part of the hand drives moves.
 */

import React, { useEffect, useRef } from 'react'
import { useCube } from '@/hooks/useCube'
import type { NormalizedLandmark } from '@/webcam/GestureDetector'

// ─── Hand skeleton connections (MediaPipe standard) ───────────────────────────

/** All 21-point MediaPipe hand connections: [from, to] index pairs. */
const HAND_CONNECTIONS: [number, number][] = [
  // Thumb
  [0, 1], [1, 2], [2, 3], [3, 4],
  // Index finger
  [0, 5], [5, 6], [6, 7], [7, 8],
  // Middle finger
  [5, 9], [9, 10], [10, 11], [11, 12],
  // Ring finger
  [9, 13], [13, 14], [14, 15], [15, 16],
  // Pinky
  [13, 17], [17, 18], [18, 19], [19, 20],
  // Palm base closing line
  [0, 17],
]

/** Indices of the three detection-centroid landmarks — highlighted in yellow. */
const CENTROID_INDICES = [0, 5, 17] as const

// ─── Canvas drawing helper ────────────────────────────────────────────────────

function drawHand(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  w: number,
  h: number,
): void {
  ctx.save()

  // Mirror to match the CSS-mirrored video: flip the canvas horizontally
  // so landmark x=0 (left of camera frame) maps to right of our viewport.
  ctx.scale(-1, 1)
  ctx.translate(-w, 0)

  // ── Connecting lines ──────────────────────────────────────────────────
  ctx.strokeStyle = 'rgba(0, 255, 170, 0.80)'
  ctx.lineWidth = 2.5
  ctx.lineCap = 'round'
  for (const [a, b] of HAND_CONNECTIONS) {
    const la = landmarks[a]
    const lb = landmarks[b]
    if (!la || !lb) continue
    ctx.beginPath()
    ctx.moveTo(la.x * w, la.y * h)
    ctx.lineTo(lb.x * w, lb.y * h)
    ctx.stroke()
  }

  // ── All 21 landmark dots (green) ──────────────────────────────────────
  ctx.fillStyle = 'rgba(0, 255, 170, 1)'
  for (const lm of landmarks) {
    if (!lm) continue
    ctx.beginPath()
    ctx.arc(lm.x * w, lm.y * h, 3.5, 0, Math.PI * 2)
    ctx.fill()
  }

  // ── Centroid-triangle nodes (yellow) — visually explains what drives
  //    the swipe detection so the demo makes the algorithm visible. ──────
  ctx.fillStyle = 'rgba(255, 210, 50, 1)'
  ctx.strokeStyle = 'rgba(255, 210, 50, 0.5)'
  ctx.lineWidth = 1.5
  for (const i of CENTROID_INDICES) {
    const lm = landmarks[i]
    if (!lm) continue
    ctx.beginPath()
    ctx.arc(lm.x * w, lm.y * h, 6, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function WebcamPreview() {
  const {
    gestureMode,
    webcamReady,
    webcamError,
    videoRef,
    latestLandmarksRef,
    toggleGestureMode,
  } = useCube()

  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  // ── Canvas rAF drawing loop ─────────────────────────────────────────────
  // Starts when both gestureMode and webcamReady are true; stops otherwise.
  // Reads latestLandmarksRef (plain ref — never state) so this loop never
  // triggers React re-renders.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !gestureMode || !webcamReady) {
      if (canvas) {
        const ctx = canvas.getContext('2d')
        ctx?.clearRect(0, 0, canvas.width, canvas.height)
      }
      return
    }

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId: number

    function drawFrame(): void {
      const video = videoRef.current
      if (!canvas || !ctx) return

      // Sync canvas pixel dimensions to the actual video stream resolution.
      const w = video?.videoWidth || 640
      const h = video?.videoHeight || 480
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h

      ctx.clearRect(0, 0, w, h)

      // Only draw when a hand is present — empty skeleton never rendered.
      const lms = latestLandmarksRef.current
      if (lms && lms.length > 0) {
        drawHand(ctx, lms[0], w, h)
      }

      rafId = requestAnimationFrame(drawFrame)
    }

    rafId = requestAnimationFrame(drawFrame)
    return () => cancelAnimationFrame(rafId)
  }, [gestureMode, webcamReady, videoRef, latestLandmarksRef])

  // ── Don't render the video element at all when gesture mode is off ──────
  // videoRef will be populated before useGesture's async init finishes
  // (WASM + getUserMedia take several seconds; React commits the DOM
  // synchronously before any effect runs).
  if (!gestureMode) return null

  return (
    <div className="cq-webcam-panel" role="region" aria-label="Gesture control preview">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="cq-webcam-header">
        <div className="cq-webcam-title">
          <span
            className={`cq-webcam-indicator ${webcamReady ? 'cq-webcam-indicator--live' : 'cq-webcam-indicator--wait'}`}
            aria-hidden="true"
          />
          <span>{webcamReady ? 'Gesture Control' : 'Initializing…'}</span>
        </div>
        <button
          className="cq-webcam-close"
          onClick={toggleGestureMode}
          aria-label="Close gesture control"
          title="Disable gesture control"
        >
          ✕
        </button>
      </div>

      {/* ── Viewport: video + canvas overlay + status ───────────────────── */}
      <div className="cq-webcam-viewport">
        {/* The video element IS the ref target — its srcObject is set by
            useGesture's init sequence after getUserMedia resolves. */}
        <video
          ref={videoRef as React.RefObject<HTMLVideoElement>}
          className="cq-webcam-video"
          autoPlay
          playsInline
          muted
        />

        {/* Canvas drawn on top — transparent background so video shows through */}
        <canvas ref={canvasRef} className="cq-webcam-canvas" />

        {/* Initializing overlay */}
        {!webcamReady && !webcamError && (
          <div className="cq-webcam-overlay">
            <div className="cq-webcam-spinner" />
            <span>Starting camera…</span>
            <span className="cq-webcam-hint">Loading MediaPipe model (7 MB)</span>
          </div>
        )}

        {/* Error overlay */}
        {webcamError && (
          <div className="cq-webcam-overlay cq-webcam-overlay--error">
            <span className="cq-webcam-error-icon" aria-hidden="true">⚠</span>
            <span>{webcamError}</span>
          </div>
        )}
      </div>

      {/* ── Footer hint ─────────────────────────────────────────────────── */}
      {webcamReady && (
        <div className="cq-webcam-footer">
          Select a face · swipe to rotate
        </div>
      )}
    </div>
  )
}
