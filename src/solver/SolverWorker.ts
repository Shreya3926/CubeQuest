import CubeImport from 'cubejs'

// Defensive interop: cubejs is an older CJS package with no ESM build.
// Vite's dependency pre-bundling almost always exposes a CJS
// `module.exports = Cube` as a proper default export, but this covers the
// (less likely) case where it comes through as a namespace object instead.
const Cube = ((CubeImport as unknown as { default?: typeof CubeImport }).default ?? CubeImport) as typeof CubeImport

/**
 * SolverWorker.ts
 * ---------------
 * Runs entirely off the main thread. `Cube.initSolver()` performs a
 * computationally expensive precalculation (~4-5 seconds per the cubejs
 * docs) — doing that on the main thread would freeze the 3D view for
 * several seconds, so per the brief's guidance ("Use a Web Worker for
 * solver computation if solver calculations become expensive"), it all
 * happens here instead.
 *
 * Message protocol (see solver/Solver.ts for the main-thread side):
 *   in  {id, type: 'init'}
 *   out {id, type: 'ready'}
 *
 *   in  {id, type: 'solve', payload: {moveHistory: string[]}}
 *   out {id, type: 'solution', moves: string[]}
 *   out {id, type: 'error', message: string}   (either message type can error)
 *
 * Why moveHistory instead of a facelet string: cubejs (like most
 * Kociemba-based solvers) can represent a cube state either via a 54-char
 * facelet string or by replaying moves from solved. The facelet string's
 * exact per-face reading order/orientation (particularly for the back
 * face) is a well-known source of subtle, hard-to-detect bugs. Replaying
 * this app's own move history — which is already extensively verified —
 * on a fresh cubejs Cube via its own move() sidesteps that risk entirely:
 * the only thing that needs to agree between the two engines is standard
 * cube notation, which both implement identically by construction.
 *
 * CORRECTNESS NOTE (found via the self-verification safety net catching a
 * bad solution in testing): cubejs's move() accepts "a string, array of
 * moves, or a single move" — but per cubejs's own README, the ARRAY form
 * means an array of NUMERIC move codes (0-17, e.g. Cube.inverse([1, 8, 12])),
 * not an array of notation strings. Passing our string[] moveHistory
 * directly to move() was silently misinterpreted rather than throwing.
 * The fix: join moveHistory into the single space-separated STRING format
 * shown in every one of cubejs's own examples (cube.move("U F R2 B' D2 L'")),
 * which is unambiguously the documented, working input format.
 *
 * DIAGNOSTIC LOGGING: since this project's author (Claude) cannot install
 * or run cubejs in its own sandbox, every solve request logs its exact
 * input/output to the browser console. If a solver error recurs, check
 * the console first — it will show precisely what was sent to cubejs and
 * what it returned, which narrows down "still running old code" (a known
 * Vite worker HMR flakiness) vs. a genuine new bug much faster than the
 * app's own generic error message alone.
 */

console.log('[CubeQuest SolverWorker] loaded — build marker: join-string-fix-v2')

let solverInitialized = false

function ensureSolverInitialized() {
  if (!solverInitialized) {
    console.log('[CubeQuest SolverWorker] running Cube.initSolver() (one-time ~4-5s precompute)…')
    Cube.initSolver()
    solverInitialized = true
    console.log('[CubeQuest SolverWorker] solver ready')
  }
}

interface IncomingMessage {
  id: number
  type: 'init' | 'solve'
  payload?: { moveHistory: string[] }
}

self.onmessage = (event: MessageEvent<IncomingMessage>) => {
  const { id, type, payload } = event.data

  try {
    if (type === 'init') {
      ensureSolverInitialized()
      self.postMessage({ id, type: 'ready' })
      return
    }

    if (type === 'solve') {
      ensureSolverInitialized()
      const cube = new Cube()
      const moveString = payload?.moveHistory?.length ? payload.moveHistory.join(' ') : ''
      console.log('[CubeQuest SolverWorker] applying move string:', JSON.stringify(moveString))

      if (moveString) {
        cube.move(moveString)
      }
      console.log('[CubeQuest SolverWorker] cube state after replay (facelet string):', cube.asString())

      if (cube.isSolved()) {
        console.log('[CubeQuest SolverWorker] already solved after replay, nothing to solve')
        self.postMessage({ id, type: 'solution', moves: [] })
        return
      }

      const solutionString = cube.solve()
      console.log('[CubeQuest SolverWorker] raw solution string from cube.solve():', JSON.stringify(solutionString))
      const moves = solutionString.trim().length > 0 ? solutionString.trim().split(/\s+/) : []
      self.postMessage({ id, type: 'solution', moves })
      return
    }
  } catch (err) {
    console.error('[CubeQuest SolverWorker] threw an error:', err)
    self.postMessage({ id, type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
