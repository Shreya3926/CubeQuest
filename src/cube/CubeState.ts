import { STICKER_COLORS } from '@/utils/constants'
import { IDENTITY_ORIENTATION } from '@/cube/CubeGeometry'
import type { GridCoord, LocalAxis, Orientation, GridPosition } from '@/cube/CubeGeometry'

// Re-exported for backward compatibility — CubeGeometry.ts is the
// canonical source of these types, but most of the codebase reaches them
// via '@/cube/CubeState' since that's the file that historically owned
// the cube's data shape.
export type { FaceName, GridCoord, GridPosition } from '@/cube/CubeGeometry'

/**
 * CubeState.ts
 * ------------
 * PHASE 4 BUG-FIX REWRITE. The previous version stored one `stickers` map
 * per cubie, keyed by world FaceName, and applyMove PERMUTED that map's
 * keys every move. That's the exact bug that was reported: a color stored
 * under "U" would get re-stored under "F" after a turn, which is
 * indistinguishable from "the color at this cubie's fixed local slot just
 * changed" — i.e. recoloring stationary geometry to fake movement, instead
 * of the physical piece actually carrying its colors through the turn.
 *
 * Fixed architecture — three separate concerns per cubie:
 *
 *   1. PERMANENT IDENTITY: `localStickers`, keyed by the cubie's own LOCAL
 *      faces ('+x' | '-x' | ... ), never by a world direction. Assigned
 *      once in generateSolvedCubies() and NEVER written again by anything,
 *      anywhere in the codebase — applyMove (cube/CubeMove.ts) does not
 *      touch this field. A physical piece's stickers don't change color;
 *      only where the piece IS and which way it's turned change.
 *   2. POSITION: `gridPosition`, exactly as before.
 *   3. ORIENTATION: `orientation` (see CubeGeometry.ts) — where the
 *      cubie's local axes currently point in world space. This is new;
 *      the old model had no way to represent "this cubie has been turned"
 *      independent of which stickers show, which was the root cause.
 *
 * A world-facing facelet view (what the solver eventually wants) is a
 * DERIVED projection of (2)+(3)+(1) — for each of the 27 grid slots, find
 * whichever cubie's local sticker currently points that way. Nothing here
 * needs that yet, but the split makes it a straightforward query later
 * rather than a second source of truth to keep in sync.
 *
 * Still free of any Three.js import, for the same reason as before: pure
 * data + pure functions, unit-testable without a renderer.
 */

export interface CubieDefinition {
  /** Stable id assigned once at creation, e.g. "1_-1_0" (its SOLVED-state
   * position). Used as the React key and as the animation layer's lookup
   * key — it must remain constant for a cubie's entire lifetime, even
   * after dozens of moves have changed its gridPosition many times over. */
  id: string
  gridPosition: GridPosition
  /** Permanent — this cubie's SOLVED-state grid position, set once and
   * never touched again. Combined with `orientation === identity`, this is
   * what "solved" means for a single cubie: back where it started, facing
   * the way it started. See cube/CubeValidator.ts (Phase 4). */
  homePosition: GridPosition
  orientation: Orientation
  /** Permanent physical identity — the colors on this cubie's LOCAL faces.
   * A corner has 3 entries, an edge has 2, a center has 1, the invisible
   * core has 0. Set once, read everywhere, written nowhere else. */
  localStickers: Partial<Record<LocalAxis, string>>
}

const AXIS_VALUES: GridCoord[] = [-1, 0, 1]

/**
 * Builds all 27 cubie definitions for a SOLVED cube, each at identity
 * orientation. Because orientation starts at identity, a cubie's local
 * axis and its world-facing direction coincide at this exact moment —
 * which is why the solved-state color assignment below can use grid
 * position directly, exactly like the old version did.
 */
export function generateSolvedCubies(): CubieDefinition[] {
  const cubies: CubieDefinition[] = []

  for (const x of AXIS_VALUES) {
    for (const y of AXIS_VALUES) {
      for (const z of AXIS_VALUES) {
        const localStickers: Partial<Record<LocalAxis, string>> = {}

        if (x === 1) localStickers['+x'] = STICKER_COLORS.R
        if (x === -1) localStickers['-x'] = STICKER_COLORS.L
        if (y === 1) localStickers['+y'] = STICKER_COLORS.U
        if (y === -1) localStickers['-y'] = STICKER_COLORS.D
        if (z === 1) localStickers['+z'] = STICKER_COLORS.F
        if (z === -1) localStickers['-z'] = STICKER_COLORS.B

        cubies.push({
          id: `${x}_${y}_${z}`,
          gridPosition: [x, y, z],
          homePosition: [x, y, z],
          orientation: IDENTITY_ORIENTATION,
          localStickers,
        })
      }
    }
  }

  return cubies
}

/** The core cubie (0,0,0) has no stickers and is never visible — filter it out before rendering. */
export function isVisibleCubie(cubie: CubieDefinition): boolean {
  const [x, y, z] = cubie.gridPosition
  return !(x === 0 && y === 0 && z === 0)
}
