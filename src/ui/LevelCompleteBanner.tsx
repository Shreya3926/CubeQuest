import { useCube } from '@/hooks/useCube'
import { formatTime } from '@/game/Scoring'

/**
 * LevelCompleteBanner.tsx
 * -----------------------
 * Phase 7: full results card with animated stars, time, move count,
 * par comparison, and next-level / replay / menu navigation.
 *
 * Shown exactly while `justSolvedLevelId` is non-null. Disappears
 * automatically the moment the player makes another move (cube is no
 * longer solved) — same as Phase 5, no new dismiss state needed.
 *
 * Stars are awarded by GameManager's calcStars() and stored in `solveStars`.
 * The banner reads that value — no logic duplication here.
 */

/** Renders ★/☆ glyphs. Filled = earned, hollow = not yet. */
function StarRow({ stars }: { stars: 1 | 2 | 3 }) {
  return (
    <div className="cq-results-stars" aria-label={`${stars} out of 3 stars`}>
      {([1, 2, 3] as const).map((i) => (
        <span
          key={i}
          className={`cq-results-star ${i <= stars ? 'cq-results-star--filled' : 'cq-results-star--hollow'}`}
          style={{ animationDelay: `${(i - 1) * 0.12}s` }}
          aria-hidden="true"
        >
          {i <= stars ? '★' : '☆'}
        </span>
      ))}
    </div>
  )
}

export default function LevelCompleteBanner() {
  const {
    levels,
    justSolvedLevelId,
    loadLevel,
    goToLevelSelect,
    elapsedSeconds,
    playerMoveCount,
    solveStars,
  } = useCube()

  if (!justSolvedLevelId) return null

  const current = levels.find((l) => l.id === justSolvedLevelId)
  const next = levels.find((l) => current && l.order === current.order + 1)

  const stars = solveStars ?? 1
  const isOptimal = current ? playerMoveCount <= current.parMoves : false

  return (
    <div className="cq-level-complete-banner">
      <div className="cq-level-complete-card">
        {/* ── Header ─────────────────────────────────────────────── */}
        <div className="cq-level-complete-eyebrow">Level Complete</div>
        <h2 className="cq-level-complete-title">Cube Solved!</h2>

        {/* ── Stars ──────────────────────────────────────────────── */}
        <StarRow stars={stars} />

        {stars === 3 && (
          <div className="cq-results-badge cq-results-badge--gold">
            {isOptimal ? '⚡ Optimal Solve!' : '🏆 Excellent!'}
          </div>
        )}
        {stars === 2 && (
          <div className="cq-results-badge cq-results-badge--silver">👍 Good Solve!</div>
        )}
        {stars === 1 && (
          <div className="cq-results-badge cq-results-badge--bronze">✓ Completed!</div>
        )}

        {/* ── Stats ──────────────────────────────────────────────── */}
        <div className="cq-results-stats">
          <div className="cq-results-stat">
            <span className="cq-results-stat-label">Time</span>
            <span className="cq-results-stat-value">{formatTime(elapsedSeconds)}</span>
          </div>
          <div className="cq-results-stat-divider" />
          <div className="cq-results-stat">
            <span className="cq-results-stat-label">Moves</span>
            <span className="cq-results-stat-value">{playerMoveCount}</span>
            {current && (
              <span className="cq-results-stat-sub">par {current.parMoves}</span>
            )}
          </div>
        </div>

        {/* ── Navigation ─────────────────────────────────────────── */}
        <div className="cq-level-complete-buttons">
          {next && next.unlocked && (
            <button data-primary="true" onClick={() => loadLevel(next.id)}>
              Next Level →
            </button>
          )}
          <button onClick={() => justSolvedLevelId && loadLevel(justSolvedLevelId)}>
            Replay
          </button>
          <button onClick={goToLevelSelect}>Levels</button>
        </div>
      </div>
    </div>
  )
}
