import { useCube } from '@/hooks/useCube'

/**
 * FaceControlPanel.tsx
 * ---------------------
 * Pure React/DOM — no Three.js here. Reads selectedFace from CubeContext
 * (set by clicking a sticker in the 3D scene, via graphics/Cubie.tsx) and
 * offers CW/CCW buttons that call rotateSelectedFace. This is the plain-UI
 * counterpart to the "Selected Face: R / Swipe Right -> R" panel the brief
 * describes for gesture mode — same underlying state, different input method.
 *
 * Phase 4 addition: shows a small "animating" indicator whenever
 * GameManager has an active move, so the animation-lock/queue behavior
 * (clicks during a turn queue up rather than being dropped or overlapping)
 * is visible, not just functionally correct.
 */
export default function FaceControlPanel() {
  const { selectedFace, rotateSelectedFace, activeMove } = useCube()

  return (
    <div className="cq-face-panel">
      <div className="cq-face-panel-label">
        {selectedFace ? (
          <>
            Selected Face: <strong>{selectedFace}</strong>
          </>
        ) : (
          'Click a sticker to select a face'
        )}
        {activeMove && <span className="cq-face-panel-animating"> · rotating…</span>}
      </div>

      {selectedFace && (
        <div className="cq-face-panel-buttons">
          <button onClick={() => rotateSelectedFace('CCW')}>{selectedFace}&apos; (CCW)</button>
          <button onClick={() => rotateSelectedFace('CW')}>{selectedFace} (CW)</button>
        </div>
      )}
    </div>
  )
}
