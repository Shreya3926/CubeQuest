export interface SolverHandle {
  /** Kicks off the ~4-5s Cube.initSolver() precompute in the worker.
   * Not strictly required before calling solve() — the worker lazily
   * initializes on first use either way — but calling this early (as soon
   * as a level loads) means the precompute is likely already done by the
   * time the player actually requests a hint. */
  initialize: () => Promise<void>
  /** Given the exact move sequence from a solved cube to the current
   * state, returns the remaining solution as an array of notation moves
   * (e.g. ["R", "U'", "F2"]), or [] if already solved. */
  solve: (moveHistory: string[]) => Promise<string[]>
}

interface PendingRequest {
  resolve: (value: { moves?: string[] }) => void
  reject: (error: Error) => void
}

/**
 * Solver.ts
 * ---------
 * Owns a single lazily-created Web Worker (see solver/SolverWorker.ts) and
 * exposes a small promise-based API instead of the worker's raw
 * postMessage protocol. Requests are correlated by an incrementing id so
 * multiple in-flight calls (unlikely in practice, but cheap to handle
 * correctly) never get crossed.
 */
export function createSolver(): SolverHandle {
  let worker: Worker | null = null
  let nextId = 0
  const pending = new Map<number, PendingRequest>()

  function getWorker(): Worker {
    if (worker) return worker

    worker = new Worker(new URL('./SolverWorker.ts', import.meta.url), { type: 'module' })

    worker.onmessage = (event: MessageEvent) => {
      const { id, type } = event.data
      const entry = pending.get(id)
      if (!entry) return
      pending.delete(id)

      if (type === 'error') {
        entry.reject(new Error(event.data.message))
      } else {
        entry.resolve(event.data)
      }
    }

    worker.onerror = (event: ErrorEvent) => {
      // A worker-level failure (e.g. cubejs failed to load) rejects every
      // still-pending request rather than letting them hang forever.
      const error = new Error(event.message || 'Solver worker failed to load')
      for (const [id, entry] of pending) {
        entry.reject(error)
        pending.delete(id)
      }
    }

    return worker
  }

  function send(type: 'init' | 'solve', payload?: unknown): Promise<{ moves?: string[] }> {
    const id = nextId++
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject })
      getWorker().postMessage({ id, type, payload })
    })
  }

  return {
    initialize: async () => {
      await send('init')
    },
    solve: async (moveHistory: string[]) => {
      const result = await send('solve', { moveHistory })
      return result.moves ?? []
    },
  }
}
