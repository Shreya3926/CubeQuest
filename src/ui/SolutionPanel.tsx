import { useCube } from '@/hooks/useCube'

/**
 * SolutionPanel.tsx
 * -----------------
 * Pure React/DOM. Before a solution is requested, shows just the
 * "Show Solution" button. Once GameManager has fetched (and
 * self-verified) a solution, shows the full move sequence with the
 * upcoming move highlighted, and Play/Pause, Previous/Next, Restart, and
 * Close controls — all of which drive the SAME animated executeMove-style
 * pipeline every other move on this cube uses (see GameManager's
 * startMove calls in showSolution/resumeSolution/stepSolution*). The cube
 * is never silently teleported to solved — every move in this list is
 * physically animated when played.
 */
export default function SolutionPanel() {
  const {
    solutionMoves,
    solutionIndex,
    isSolutionPaused,
    isSolvingSolution,
    activeMove,
    solverError,
    showSolution,
    pauseSolution,
    resumeSolution,
    stepSolutionForward,
    stepSolutionBackward,
    restartSolution,
    closeSolution,
  } = useCube()

  if (!solutionMoves) {
    return (
      <div className="cq-solution-panel cq-solution-panel-collapsed">
        <button className="cq-solution-show-button" onClick={showSolution} disabled={isSolvingSolution}>
          {isSolvingSolution ? 'Solving…' : 'Show Solution'}
        </button>
        {solverError && <div className="cq-solver-error">Solver error: {solverError}</div>}
      </div>
    )
  }

  const isBusy = Boolean(activeMove)
  const atStart = solutionIndex <= 0
  const atEnd = solutionIndex >= solutionMoves.length

  return (
    <div className="cq-solution-panel">
      <div className="cq-solution-panel-header">
        <span>
          Solution — move {Math.min(solutionIndex + 1, solutionMoves.length)} of {solutionMoves.length}
        </span>
        <button className="cq-solution-close" onClick={closeSolution}>
          ✕
        </button>
      </div>

      <div className="cq-solution-moves">
        {solutionMoves.map((notation, i) => (
          <span
            key={`${notation}-${i}`}
            className="cq-solution-move"
            data-state={i < solutionIndex ? 'done' : i === solutionIndex ? 'current' : 'upcoming'}
          >
            {notation}
          </span>
        ))}
      </div>

      <div className="cq-solution-controls">
        <button onClick={restartSolution} disabled={isBusy} title="Restart">
          ⟲
        </button>
        <button onClick={stepSolutionBackward} disabled={isBusy || atStart} title="Previous move">
          ‹
        </button>
        {isSolutionPaused ? (
          <button onClick={resumeSolution} disabled={isBusy || atEnd} title="Play" data-primary="true">
            ▶ Play
          </button>
        ) : (
          <button onClick={pauseSolution} disabled={isBusy} title="Pause" data-primary="true">
            ❚❚ Pause
          </button>
        )}
        <button onClick={stepSolutionForward} disabled={isBusy || atEnd} title="Next move">
          ›
        </button>
      </div>
    </div>
  )
}
