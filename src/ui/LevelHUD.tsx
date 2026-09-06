import { useCube } from '@/hooks/useCube'
import { formatTime } from '@/game/Scoring'

/**
 * LevelHUD.tsx
 * ------------
 * Shown only while `screen === 'playing'`. Per the brief, the player
 * should never see the scramble sequence — just the resulting state and
 * the prompt "Solve the Cube!".
 *
 * Phase 7: now shows the live stopwatch (elapsed seconds → MM:SS) and
 * the player's running move count, displayed top-right as a pill badge.
 * Both are derived from GameManager state — no additional logic here.
 */
export default function LevelHUD() {
  const {
    levels,
    currentLevelId,
    goToLevelSelect,
    justSolvedLevelId,
    solutionMoves,
    elapsedSeconds,
    playerMoveCount,
  } = useCube()

  const level = levels.find((l) => l.id === currentLevelId)
  if (!level) return null

  return (
    <div className="cq-level-hud">
      <div className="cq-level-hud-left">
        <button className="cq-level-hud-back" onClick={goToLevelSelect}>
          ‹ Levels
        </button>
        <div className="cq-level-hud-label">
          {level.name} — <strong>{level.difficultyLabel}</strong>
        </div>
        {!justSolvedLevelId && (
          <div className="cq-level-hud-prompt">
            {solutionMoves ? 'Watching solution…' : 'Solve the Cube!'}
          </div>
        )}
      </div>

      {/* Live stats — only visible while playing (not solved yet) */}
      {!justSolvedLevelId && (
        <div className="cq-level-hud-stats">
          <div className="cq-hud-stat">
            <span className="cq-hud-stat-label">Time</span>
            <span className="cq-hud-stat-value">{formatTime(elapsedSeconds)}</span>
          </div>
          <div className="cq-hud-stat">
            <span className="cq-hud-stat-label">Moves</span>
            <span className="cq-hud-stat-value">{playerMoveCount}</span>
          </div>
        </div>
      )}
    </div>
  )
}
