/**
 * Scoring.ts
 * ----------
 * Pure star-rating calculation. Kept separate from GameManager so it can be
 * unit-tested independently and so the formula is easy to tune without
 * hunting through the orchestrator.
 *
 * Star tiers (based on moves used, compared to par):
 *   ★★★  — solved in ≤ parMoves (optimal or near-optimal)
 *   ★★☆  — solved in ≤ parMoves × 1.5 (good, a few extra moves)
 *   ★☆☆  — any completion (solver-assisted or brute-forced)
 *
 * Hints and solution playback are tracked separately (hintsUsed) but do not
 * directly reduce stars here — the move count already reflects any extra moves
 * the player made after dismissing a hint.
 */

export type Stars = 1 | 2 | 3

/**
 * Formats elapsed seconds as MM:SS for display.
 * e.g. 75 → "1:15"
 */
export function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

/**
 * Returns the star rating for a completed solve.
 * @param moves   Number of moves the player used (player-initiated only,
 *                not counting solution playback moves).
 * @param parMoves  The level's par (optimal) move count.
 */
export function calcStars(moves: number, parMoves: number): Stars {
  if (moves <= parMoves) return 3
  if (moves <= Math.ceil(parMoves * 1.5)) return 2
  return 1
}
