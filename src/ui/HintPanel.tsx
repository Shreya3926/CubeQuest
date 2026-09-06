import { useCube } from '@/hooks/useCube'

/**
 * HintPanel.tsx
 * -------------
 * Pure React/DOM. Each press of "Hint" advances one stage:
 *   1. highlights the face to turn (reuses the same sticker-glow
 *      mechanism the player's own clicks use — see GameManager's
 *      requestHint, which calls the same setSelectedFace the click
 *      handler does)
 *   2. adds a plain-language direction
 *   3. reveals the exact notation
 * Hidden entirely while a solution is being shown/played — the two
 * assist mechanisms don't overlap.
 */
export default function HintPanel() {
  const { hintStage, hintContent, hintsUsedThisLevel, requestHint, isSolvingHint, activeMove, solverError } = useCube()

  const atMax = hintStage >= 3

  return (
    <div className="cq-hint-panel">
      <div className="cq-hint-panel-header">
        <span>Hints used: {hintsUsedThisLevel}</span>
      </div>

      {hintContent && (
        <div className="cq-hint-panel-content">
          {hintContent.notationText ? (
            <span className="cq-hint-panel-notation">{hintContent.notationText}</span>
          ) : (
            <span>
              Try the <strong>{hintContent.face}</strong> face.
            </span>
          )}
          {hintContent.directionText && <span className="cq-hint-panel-direction">{hintContent.directionText}</span>}
        </div>
      )}

      <button
        className="cq-hint-panel-button"
        onClick={requestHint}
        disabled={atMax || isSolvingHint || Boolean(activeMove)}
      >
        {isSolvingHint ? 'Thinking…' : atMax ? 'Hint (revealed)' : 'Hint'}
      </button>

      {solverError && <div className="cq-solver-error">Solver error: {solverError}</div>}
    </div>
  )
}
