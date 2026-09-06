import { createContext, useContext } from 'react'
import type { RefObject } from 'react'
import type { CubieDefinition, FaceName } from '@/cube/CubeState'
import type { Move } from '@/cube/CubeMove'
import type { LevelId, LevelSummary } from '@/levels/LevelData'
import type { HintContent, HintStage } from '@/solver/HintSystem'
import type { NormalizedLandmark } from '@/webcam/GestureDetector'
import type { Stars } from '@/game/Scoring'
import type { StarsMap } from '@/game/LevelManager'

export type RotationDirection = 'CW' | 'CCW'
export type Screen = 'levelSelect' | 'playing'

export interface CubeContextValue {
  cubies: CubieDefinition[]
  selectedFace: FaceName | null
  selectFace: (face: FaceName | null) => void
  rotateSelectedFace: (direction: RotationDirection) => void
  /** The single entry point for executing a move by notation string
   * (e.g. "R", "U'", "F2"). Every input source funnels through this —
   * see game/GameManager.tsx for why. Internally queues if a move is
   * already animating. */
  executeMove: (notation: string) => void
  /** The move currently being animated, or null when idle. Read by
   * graphics/AnimationManager (via CubeScene) to know what to spin. */
  activeMove: Move | null
  /** Ids of the cubies belonging to the active move's layer, computed at
   * the moment the move started (see CubeMove.getAffectedCubieIds). */
  affectedIds: string[]
  /** Called by AnimationManager exactly once, when the pivot has finished
   * rotating and cubies have been re-parented back — this is what commits
   * the logical CubeState and starts the next queued move, if any. */
  onAnimationComplete: () => void

  // --- Phase 4: levels -----------------------------------------------------
  /** 'levelSelect' shows ui/LevelSelect; 'playing' shows the active-level HUD. */
  screen: Screen
  /** All 3 levels with unlocked/completed computed for the current player. */
  levels: LevelSummary[]
  currentLevelId: LevelId | null
  /** Resets the cube to solved, instantly applies that level's predefined
   * scramble (never shown to the player), and switches to 'playing'. */
  loadLevel: (id: LevelId) => void
  /** Returns to the level-select screen without changing progress. */
  goToLevelSelect: () => void
  /** Non-null exactly while a level is active AND the cube is currently
   * solved — derived, not an event flag, so it naturally clears the
   * moment the player makes another move. Drives ui/LevelCompleteBanner. */
  justSolvedLevelId: LevelId | null

  // --- Phase 5: solver, hints, solution playback --------------------------
  /** True once the solver's one-time ~4-5s precompute has finished in its
   * Web Worker. Hint/Solution requests still work before this — they just
   * take longer the very first time — but the UI uses this to show a
   * "warming up" state instead of letting a first press look unresponsive. */
  solverReady: boolean
  /** Non-null if the solver worker failed (e.g. couldn't load cubejs) —
   * surfaced so the UI can disable hint/solution rather than hang forever. */
  solverError: string | null

  hintStage: HintStage
  /** What to actually show for the current hint stage, or null at stage 0
   * or before a hint has been computed for the current state yet. */
  hintContent: HintContent | null
  hintsUsedThisLevel: number
  /** Advances to the next hint stage (fetching the current best move from
   * the solver on first press for this state). No-ops past stage 3, and
   * while a move is mid-animation or solution playback is active. */
  requestHint: () => void
  isSolvingHint: boolean

  /** Full solution for the CURRENT cube state, once "Show Solution" has
   * been pressed — null when no solution is being displayed/played. */
  solutionMoves: string[] | null
  /** Index into solutionMoves of the NEXT move to play (0 initially). */
  solutionIndex: number
  isSolutionPaused: boolean
  isSolvingSolution: boolean
  /** Fetches the solution for the current state and starts auto-playing it. */
  showSolution: () => void
  pauseSolution: () => void
  resumeSolution: () => void
  stepSolutionForward: () => void
  stepSolutionBackward: () => void
  /** Resets the cube to exactly how it was when "Show Solution" was
   * pressed, and solutionIndex back to 0 — does NOT re-fetch a new
   * solution, just replays the same one from the start. */
  restartSolution: () => void
  /** Closes the solution panel entirely (does not undo any progress made). */
  closeSolution: () => void

  // --- Phase 6: webcam gesture control ------------------------------------
  /** True while gesture mode is active (camera open, rAF loop running). */
  gestureMode: boolean
  /** Toggle gesture mode on or off. The single source of truth for on/off
   * lives in GameManager — this is the one place that state is changed. */
  toggleGestureMode: () => void
  /** True once the video stream is playing and MediaPipe inference has
   * started. False whenever gestureMode is off or initializing. */
  webcamReady: boolean
  /** Human-readable error if camera or model initialization failed.
   * Null while healthy. Drives the GestureStatusBadge error state. */
  webcamError: string | null
  /** Ref to the hidden <video> element that receives the webcam stream.
   * Created in GameManager; shared with WebcamPreview so both the
   * detection loop and the preview canvas can access the same element. */
  videoRef: RefObject<HTMLVideoElement | null>
  /** Ref to the most recent hand landmark result from detectForVideo.
   * Empty array when no hand is visible. Written in the rAF detection
   * loop (never React state) so WebcamPreview's canvas draws without
   * triggering any re-renders. */
  latestLandmarksRef: RefObject<NormalizedLandmark[][]>

  // --- Phase 7: timer, move counter, scoring ------------------------------
  /** Elapsed seconds since the level loaded (stops when solved). Updated
   * every second by a setInterval in GameManager. */
  elapsedSeconds: number
  /** Number of moves the PLAYER has submitted (not counting solution
   * playback moves). Increments in onAnimationComplete when not in
   * solution-playback mode. Resets on loadLevel. */
  playerMoveCount: number
  /** Star rating awarded when the level was solved this session.
   * null while the puzzle is still in progress. */
  solveStars: Stars | null
  /** Best star rating ever earned per level, loaded from localStorage
   * and updated whenever a level is completed. Drives LevelSelect stars. */
  bestStarsMap: StarsMap
}

export const CubeContext = createContext<CubeContextValue | null>(null)

/**
 * useCube.ts
 * ----------
 * Thin accessor hook. The actual state lives in game/GameManager.tsx,
 * which provides this context — this file just defines the shape of that
 * contract so graphics/ and ui/ components can depend on it without
 * importing GameManager directly.
 */
export function useCube(): CubeContextValue {
  const ctx = useContext(CubeContext)
  if (!ctx) {
    throw new Error('useCube() must be called within a <GameManager> provider')
  }
  return ctx
}
