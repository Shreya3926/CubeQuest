import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CubeContext, type RotationDirection, type Screen } from '@/hooks/useCube'
import { generateSolvedCubies, isVisibleCubie } from '@/cube/CubeState'
import type { CubieDefinition, FaceName } from '@/cube/CubeState'
import { applyMove, getAffectedCubieIds, moveToNotation } from '@/cube/CubeMove'
import type { Move } from '@/cube/CubeMove'
import { parseMove } from '@/cube/MoveParser'
import { isSolved } from '@/cube/CubeValidator'
import { AnimationQueue } from '@/animation/AnimationQueue'
import { LEVELS, getLevelById } from '@/levels/LevelData'
import type { LevelId, LevelSummary } from '@/levels/LevelData'
import { isLevelUnlocked, loadProgress, saveProgress, loadBestStars, saveBestStars } from '@/game/LevelManager'
import type { CompletedMap, StarsMap } from '@/game/LevelManager'
import { calcStars } from '@/game/Scoring'
import type { Stars } from '@/game/Scoring'
import { createSolver } from '@/solver/Solver'
import type { SolverHandle } from '@/solver/Solver'
import { describeHint } from '@/solver/HintSystem'
import type { HintStage } from '@/solver/HintSystem'
import { invertMove } from '@/solver/SolutionPlayer'
import { useGesture } from '@/webcam/useGesture'
import type { SwipeDirection } from '@/webcam/GestureDetector'

interface GameManagerProps {
  children: ReactNode
}

/**
 * GameManager.tsx
 * ---------------
 * The orchestrator between React and the logical cube. It owns the one
 * piece of mutable cube state in the app and exposes it, plus a small set
 * of actions, via CubeContext — so the graphics layer and the HUD share
 * state without either reaching directly into the other.
 *
 * `executeMove` is the single funnel every player-facing input source
 * calls (mouse-selected face + CW/CCW buttons, keyboard shortcuts). It
 * doesn't commit `applyMove` synchronously — it starts (or queues) an
 * ANIMATED rotation; AnimationManager calls `onAnimationComplete` once the
 * pivot finishes, which is where `applyMove` actually runs and the next
 * queued move (if any) starts.
 *
 * PHASE 5 addition: solver, hints, solution playback.
 *   - `moveHistoryRef` tracks the exact move sequence from solved to the
 *     current state (reset to the level's scramble on load, appended to on
 *     every committed move). This is what gets replayed on a fresh cubejs
 *     Cube (in a Web Worker — see solver/Solver.ts) whenever a hint or
 *     solution is requested, avoiding the need for a facelet-string
 *     conversion (see solver/SolverWorker.ts for why that's the safer
 *     choice). Every solver result is self-verified (simulated via our own
 *     applyMove) before being trusted, since we can't fully test the
 *     third-party solver's behavior ourselves.
 *   - Hints and solution playback are two consumers of the SAME solver
 *     call. A hint reveals the next move progressively (face -> direction
 *     -> notation); solution playback fetches the FULL remaining solution
 *     and animates through it via the same startMove/onAnimationComplete
 *     machinery every other move already uses — not a separate "replace
 *     with solved" shortcut.
 *   - Solution playback (Play/Pause/Next/Previous/Restart) reuses
 *     startMove directly (bypassing executeMove's queue, since it's not
 *     player input) and chains automatically inside onAnimationComplete
 *     when not paused.
 */
export default function GameManager({ children }: GameManagerProps) {
  const [cubies, setCubies] = useState<CubieDefinition[]>(() =>
    generateSolvedCubies().filter(isVisibleCubie),
  )
  const [selectedFace, setSelectedFace] = useState<FaceName | null>(null)
  const [activeMove, setActiveMove] = useState<Move | null>(null)
  const [affectedIds, setAffectedIds] = useState<string[]>([])

  const [screen, setScreen] = useState<Screen>('levelSelect')
  const [currentLevelId, setCurrentLevelId] = useState<LevelId | null>(null)
  const [completedLevels, setCompletedLevels] = useState<CompletedMap>(() => loadProgress())

  // --- Phase 5 state -------------------------------------------------------
  const [solverReady, setSolverReady] = useState(false)
  const [solverError, setSolverError] = useState<string | null>(null)

  const [hintStage, setHintStage] = useState<HintStage>(0)
  const [hintMove, setHintMove] = useState<Move | null>(null)
  const [hintsUsedThisLevel, setHintsUsedThisLevel] = useState(0)
  const [isSolvingHint, setIsSolvingHint] = useState(false)

  const [solutionMoves, setSolutionMoves] = useState<string[] | null>(null)
  const [solutionIndex, setSolutionIndex] = useState(0)
  const [isSolutionPaused, setIsSolutionPaused] = useState(true)
  const [isSolvingSolution, setIsSolvingSolution] = useState(false)

  // --- Phase 7 state -------------------------------------------------------
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [playerMoveCount, setPlayerMoveCount] = useState(0)
  const [solveStars, setSolveStars] = useState<Stars | null>(null)
  const [bestStarsMap, setBestStarsMap] = useState<StarsMap>(() => loadBestStars())

  // Mutable, non-reactive bookkeeping. These deliberately live outside
  // React state: the queue's contents don't need to trigger re-renders
  // (only `activeMove`/`affectedIds` do, and only when a NEW move starts),
  // and cubiesRef exists so the queue-draining logic below always reads
  // the just-committed cubies rather than a possibly-stale render closure.
  const queueRef = useRef(new AnimationQueue())
  const cubiesRef = useRef(cubies)
  cubiesRef.current = cubies
  // Tracks the in-flight move outside React state so onAnimationComplete
  // can read it via a plain ref rather than a setState updater callback —
  // updater functions can be invoked twice by React in StrictMode (by
  // design, to catch impurities), so side effects like committing
  // applyMove must never live inside one.
  const activeMoveRef = useRef<Move | null>(null)

  // Phase 5 refs — same reasoning: onAnimationComplete needs fresh reads
  // of solution-playback state without depending on (and thus recreating
  // itself around) every one of these state variables.
  const solverRef = useRef<SolverHandle | null>(null)
  if (!solverRef.current) solverRef.current = createSolver()
  const moveHistoryRef = useRef<string[]>([])
  const solutionMovesRef = useRef<string[] | null>(null)
  solutionMovesRef.current = solutionMoves
  const solutionIndexRef = useRef(0)
  solutionIndexRef.current = solutionIndex
  const isSolutionPausedRef = useRef(true)
  isSolutionPausedRef.current = isSolutionPaused
  const solutionSnapshotRef = useRef<CubieDefinition[] | null>(null)
  const solutionSnapshotHistoryLengthRef = useRef(0)

  // --- Phase 6 state -------------------------------------------------------
  const [gestureMode, setGestureMode] = useState(false)

  // Ref to the <video> element shared with GestureController (detection)
  // and WebcamPreview (canvas rendering). Created once here so both
  // consumers always point at the same DOM node.
  const videoRef = useRef<HTMLVideoElement | null>(null)

  // Ref-backed shadow of selectedFace — lets handleGesture (below) read
  // the freshest selected face without that callback needing selectedFace
  // in its dependency array (which would cause useGesture to restart on
  // every face click).
  const selectedFaceRef = useRef<FaceName | null>(null)
  selectedFaceRef.current = selectedFace

  // Ref-backed animation-lock — mirrors activeMoveRef so useGesture can
  // gate swipe firing without needing access to React state directly.
  const isAnimatingRef = useRef(false)
  isAnimatingRef.current = activeMoveRef.current !== null
  useEffect(() => {
    let cancelled = false
    solverRef.current!
      .initialize()
      .then(() => {
        if (!cancelled) setSolverReady(true)
      })
      .catch((err) => {
        if (!cancelled) setSolverError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [])

  const startMove = useCallback((move: Move) => {
    const ids = getAffectedCubieIds(cubiesRef.current, move)
    queueRef.current.markAnimationStarted()
    activeMoveRef.current = move
    setAffectedIds(ids)
    setActiveMove(move)
  }, [])

  const executeMove = useCallback(
    (notation: string) => {
      // No active level (still on the level-select screen) means there's
      // nothing meaningful to turn — ignore rather than silently mutating
      // a cube state the player can't currently see the HUD for.
      if (screen !== 'playing') return
      // While solution playback owns the cube, player input is ignored —
      // otherwise an interleaved keypress would corrupt moveHistory/
      // solutionIndex bookkeeping.
      if (solutionMoves !== null) return
      const move = parseMove(notation)
      if (queueRef.current.isAnimating) {
        queueRef.current.enqueue(move)
        return
      }
      startMove(move)
    },
    [screen, solutionMoves, startMove],
  )

  // Called by AnimationManager once the pivot has finished rotating and
  // cubies have been re-parented + snapped back into the main group.
  const onAnimationComplete = useCallback(() => {
    const finishedMove = activeMoveRef.current
    activeMoveRef.current = null
    setActiveMove(null)
    setAffectedIds([])
    queueRef.current.markAnimationFinished()

    if (finishedMove) {
      const newCubies = applyMove(cubiesRef.current, finishedMove)
      cubiesRef.current = newCubies
      setCubies(newCubies)
      moveHistoryRef.current = [...moveHistoryRef.current, moveToNotation(finishedMove)]
      // Any previously-revealed hint was specific to the state before this
      // move — it's stale now regardless of who made the move.
      setHintStage(0)
      setHintMove(null)
      // Phase 7: count player moves (not solution playback moves).
      if (!solutionMovesRef.current) {
        setPlayerMoveCount((c) => c + 1)
      }
    }

    // Solution auto-play: if a solution is showing and not paused, chain
    // straight into the next solution move rather than draining the
    // normal player-input queue (executeMove already refuses new player
    // input while a solution is active, so the two queues never compete).
    const moves = solutionMovesRef.current
    if (moves && !isSolutionPausedRef.current) {
      const idx = solutionIndexRef.current
      if (idx < moves.length) {
        solutionIndexRef.current = idx + 1
        setSolutionIndex(idx + 1)
        startMove(parseMove(moves[idx]))
        return
      }
    }

    const next = queueRef.current.dequeue()
    if (next) startMove(next)
  }, [startMove])

  const selectFace = useCallback((face: FaceName | null) => {
    setSelectedFace((prev) => (prev === face ? null : face))
  }, [])

  const rotateSelectedFace = useCallback(
    (direction: RotationDirection) => {
      // Reads `selectedFace` directly from the render closure rather than
      // via a setSelectedFace updater callback — the move needs to fire
      // exactly once, and updater functions are not a safe place for that
      // (React may invoke them twice in StrictMode to catch impurities).
      if (selectedFace) {
        executeMove(moveToNotation({ face: selectedFace, modifier: direction }))
      }
    },
    [selectedFace, executeMove],
  )

  const toggleGestureMode = useCallback(() => setGestureMode((m) => !m), [])

  // --- Phase 6: gesture → executeMove bridge --------------------------------
  //
  // Mapping: swipe direction → notation suffix applied to the selected face.
  //
  // LEFT/RIGHT follow natural horizontal-drag intuition: swiping LEFT
  // drags the top of the face to the right → clockwise (CW). UP/DOWN are
  // provisional — feel may differ by face orientation; flip the constant
  // to swap without touching any other code.
  const GESTURE_TO_SUFFIX: Record<SwipeDirection, string> = {
    LEFT: '',    // CW  (e.g. 'R')
    RIGHT: "'",  // CCW (e.g. "R'")
    UP: "'",     // CCW — provisional, easy to flip
    DOWN: '',    // CW  — provisional, easy to flip
  }

  // Callback passed to useGesture. Reads selectedFaceRef.current (not
  // selectedFace state) so the callback identity is stable and useGesture
  // never restarts because the player changed the selected face.
  const handleGesture = useCallback(
    (direction: SwipeDirection) => {
      const face = selectedFaceRef.current
      if (!face) return // no face selected — ignore gesture silently
      const suffix = GESTURE_TO_SUFFIX[direction]
      executeMove(`${face}${suffix}`)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // executeMove is stable (useCallback with stable deps).
    // GESTURE_TO_SUFFIX is a constant object literal — extracting it
    // outside the component would be cleaner but would move the mapping
    // away from the comment explaining it; acceptable here.
    [executeMove],
  )

  const { webcamReady, webcamError, latestLandmarksRef } = useGesture({
    enabled: gestureMode,
    isAnimatingRef,
    onGesture: handleGesture,
    videoRef,
  })

  // --- Phase 5: solver-backed hint + solution requests --------------------

  /** Asks the solver for the remaining solution from the CURRENT state
   * (via moveHistoryRef, not a facelet conversion — see SolverWorker.ts),
   * then — since this is a third-party library we can't fully test
   * ourselves — simulates the result on our own cubies via our own,
   * extensively-verified applyMove before trusting it. A solver bug or
   * integration mismatch surfaces as a thrown error here, never as a
   * silently wrong "solution" reaching the player.
   *
   * Logs its input/output to the console (mirroring SolverWorker.ts's own
   * logging) so a failure can be diagnosed from the browser console alone
   * — see both files' comments for why that matters here specifically. */
  const requestSolverSolution = useCallback(async (): Promise<string[]> => {
    console.log('[CubeQuest] requesting solution — moveHistory:', moveHistoryRef.current)
    const solution = await solverRef.current!.solve(moveHistoryRef.current)
    console.log('[CubeQuest] solver returned:', solution)

    let check = cubiesRef.current
    for (const notation of solution) {
      check = applyMove(check, parseMove(notation))
    }
    if (!isSolved(check)) {
      // Log exactly which cubies are still out of place, so a recurrence
      // is diagnosable without needing to reproduce it for Claude again.
      const misplaced = check
        .filter((c) => JSON.stringify(c.gridPosition) !== JSON.stringify(c.homePosition))
        .map((c) => c.id)
      console.error('[CubeQuest] verification FAILED — cubies still out of place:', misplaced)
      throw new Error('Solver returned a solution that does not solve the cube')
    }
    return solution
  }, [])

  const requestHint = useCallback(async () => {
    if (screen !== 'playing') return
    if (solutionMoves !== null) return // solution panel takes precedence
    if (queueRef.current.isAnimating) return
    if (hintStage >= 3) return

    if (hintStage === 0) {
      setIsSolvingHint(true)
      try {
        const solution = await requestSolverSolution()
        if (solution.length === 0) return // already solved — nothing to hint
        const move = parseMove(solution[0])
        setHintMove(move)
        setHintStage(1)
        setSelectedFace(move.face)
        setHintsUsedThisLevel((n) => n + 1)
      } catch (err) {
        setSolverError(err instanceof Error ? err.message : String(err))
      } finally {
        setIsSolvingHint(false)
      }
    } else {
      setHintStage((s) => Math.min(s + 1, 3) as HintStage)
      setHintsUsedThisLevel((n) => n + 1)
    }
  }, [screen, solutionMoves, hintStage, requestSolverSolution])

  const hintContent = useMemo(() => (hintMove ? describeHint(hintMove, hintStage) : null), [hintMove, hintStage])

  const showSolution = useCallback(async () => {
    if (screen !== 'playing') return
    if (queueRef.current.isAnimating) return

    setIsSolvingSolution(true)
    try {
      const solution = await requestSolverSolution()
      if (solution.length === 0) return // already solved

      solutionSnapshotRef.current = cubiesRef.current
      solutionSnapshotHistoryLengthRef.current = moveHistoryRef.current.length
      solutionMovesRef.current = solution
      setSolutionMoves(solution)
      setHintStage(0)
      setHintMove(null)
      setIsSolutionPaused(false)
      isSolutionPausedRef.current = false

      solutionIndexRef.current = 1
      setSolutionIndex(1)
      startMove(parseMove(solution[0]))
    } catch (err) {
      setSolverError(err instanceof Error ? err.message : String(err))
    } finally {
      setIsSolvingSolution(false)
    }
  }, [screen, startMove, requestSolverSolution])

  const pauseSolution = useCallback(() => setIsSolutionPaused(true), [])

  const resumeSolution = useCallback(() => {
    setIsSolutionPaused(false)
    if (!queueRef.current.isAnimating) {
      const moves = solutionMovesRef.current
      const idx = solutionIndexRef.current
      if (moves && idx < moves.length) {
        solutionIndexRef.current = idx + 1
        setSolutionIndex(idx + 1)
        startMove(parseMove(moves[idx]))
      }
    }
  }, [startMove])

  const stepSolutionForward = useCallback(() => {
    if (queueRef.current.isAnimating) return
    const moves = solutionMovesRef.current
    const idx = solutionIndexRef.current
    if (!moves || idx >= moves.length) return
    setIsSolutionPaused(true)
    solutionIndexRef.current = idx + 1
    setSolutionIndex(idx + 1)
    startMove(parseMove(moves[idx]))
  }, [startMove])

  const stepSolutionBackward = useCallback(() => {
    if (queueRef.current.isAnimating) return
    const moves = solutionMovesRef.current
    const idx = solutionIndexRef.current
    if (!moves || idx <= 0) return
    setIsSolutionPaused(true)
    const lastPlayedMove = parseMove(moves[idx - 1])
    solutionIndexRef.current = idx - 1
    setSolutionIndex(idx - 1)
    startMove(invertMove(lastPlayedMove))
  }, [startMove])

  const restartSolution = useCallback(() => {
    const snapshot = solutionSnapshotRef.current
    if (!snapshot) return
    // Targeted reset (NOT resetInteractionState — that clears
    // solutionMoves too, which restart must NOT do, since it keeps
    // showing the same solution from the beginning).
    queueRef.current = new AnimationQueue()
    activeMoveRef.current = null
    setActiveMove(null)
    setAffectedIds([])

    cubiesRef.current = snapshot
    setCubies(snapshot)
    solutionIndexRef.current = 0
    setSolutionIndex(0)
    setIsSolutionPaused(true)
    moveHistoryRef.current = moveHistoryRef.current.slice(0, solutionSnapshotHistoryLengthRef.current)
  }, [])

  const closeSolution = useCallback(() => {
    solutionMovesRef.current = null
    solutionIndexRef.current = 0
    solutionSnapshotRef.current = null
    setSolutionMoves(null)
    setSolutionIndex(0)
    setIsSolutionPaused(true)
  }, [])

  // --- Levels --------------------------------------------------------------

  /** Cancels any in-flight/queued animation, clears face selection, and
   * closes any open hint/solution UI — shared by loadLevel and
   * goToLevelSelect, both of which are hard resets of interaction state,
   * not queued player moves. */
  const resetInteractionState = useCallback(() => {
    queueRef.current = new AnimationQueue()
    activeMoveRef.current = null
    setActiveMove(null)
    setAffectedIds([])
    setSelectedFace(null)

    setHintStage(0)
    setHintMove(null)

    solutionMovesRef.current = null
    solutionIndexRef.current = 0
    solutionSnapshotRef.current = null
    setSolutionMoves(null)
    setSolutionIndex(0)
    setIsSolutionPaused(true)
  }, [])

  const loadLevel = useCallback(
    (id: LevelId) => {
      const level = getLevelById(id)
      if (!level) return
      if (!isLevelUnlocked(level, completedLevels)) return // defensive — UI shouldn't offer locked levels as clickable anyway

      resetInteractionState()
      setHintsUsedThisLevel(0)
      // Phase 7: reset timer and move counter on every level load.
      setElapsedSeconds(0)
      setPlayerMoveCount(0)
      setSolveStars(null)

      // Scramble application is internal setup, not a player move: applied
      // instantly via the same pure applyMove the animated path uses, just
      // in a tight loop with no animation and no queue involvement. The
      // player never sees level.scrambleMoves — only the resulting state.
      let scrambled = generateSolvedCubies().filter(isVisibleCubie)
      for (const notation of level.scrambleMoves) {
        scrambled = applyMove(scrambled, parseMove(notation))
      }
      cubiesRef.current = scrambled
      setCubies(scrambled)
      // The scramble IS the move history from solved to this state — the
      // solver replays exactly this (plus whatever the player does next)
      // to know what state it's solving from.
      moveHistoryRef.current = [...level.scrambleMoves]
      console.log(`[CubeQuest] loaded ${id} — scramble applied:`, level.scrambleMoves)
      setCurrentLevelId(id)
      setScreen('playing')
    },
    [completedLevels, resetInteractionState],
  )

  const goToLevelSelect = useCallback(() => {
    resetInteractionState()
    setCurrentLevelId(null)
    setScreen('levelSelect')
  }, [resetInteractionState])

  // Derived, not imperative: true exactly when a level is active AND the
  // cube is currently in its solved state. No separate "did we just solve
  // it" flag to keep in sync — the moment the player makes another move,
  // this naturally becomes false again on its own.
  const cubeIsSolved = useMemo(() => currentLevelId !== null && isSolved(cubies), [currentLevelId, cubies])

  // Phase 7: run the stopwatch while a level is active and not yet solved.
  // Uses setInterval (1-second granularity is fine for display). Clears
  // the interval automatically when the cube is solved or the player exits.
  useEffect(() => {
    if (screen !== 'playing' || cubeIsSolved) return
    const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [screen, cubeIsSolved])

  // Phase 7: award stars + persist best-stars exactly once per solve.
  useEffect(() => {
    if (!cubeIsSolved || !currentLevelId) return
    const level = getLevelById(currentLevelId)
    if (!level) return
    // Only award when we haven't already awarded stars for this solve session
    if (solveStars !== null) return
    const stars = calcStars(playerMoveCount, level.parMoves)
    setSolveStars(stars)
    // Persist if this is a new best.
    setBestStarsMap((prev) => {
      if (stars <= prev[currentLevelId]) return prev
      const updated = { ...prev, [currentLevelId]: stars } as StarsMap
      saveBestStars(updated)
      return updated
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // playerMoveCount is intentionally not a dep — we want to capture the
  // count at the moment solve is first detected (cubeIsSolved flips true)
  // not re-run every time a move finishes.
  }, [cubeIsSolved, currentLevelId])

  // Persists completion exactly once per level, the first time it's solved.
  // Safe to re-run (StrictMode may invoke effects twice in dev): the
  // `completedLevels[currentLevelId]` guard makes a repeat invocation a
  // no-op, and even without the guard, writing the same value twice to
  // localStorage is harmless — unlike double-applying a move, this has no
  // destructive effect if it ever ran more than once.
  useEffect(() => {
    if (!cubeIsSolved || !currentLevelId) return
    if (completedLevels[currentLevelId]) return
    const updated = { ...completedLevels, [currentLevelId]: true }
    setCompletedLevels(updated)
    saveProgress(updated)
  }, [cubeIsSolved, currentLevelId, completedLevels])

  const levels = useMemo<LevelSummary[]>(
    () =>
      LEVELS.map((level) => ({
        ...level,
        unlocked: isLevelUnlocked(level, completedLevels),
        completed: completedLevels[level.id] === true,
        bestStars: (bestStarsMap[level.id] ?? 0) as 0 | 1 | 2 | 3,
      })),
    [completedLevels, bestStarsMap],
  )

  const value = useMemo(
    () => ({
      cubies,
      selectedFace,
      selectFace,
      rotateSelectedFace,
      executeMove,
      activeMove,
      affectedIds,
      onAnimationComplete,
      screen,
      levels,
      currentLevelId,
      loadLevel,
      goToLevelSelect,
      justSolvedLevelId: cubeIsSolved ? currentLevelId : null,
      solverReady,
      solverError,
      hintStage,
      hintContent,
      hintsUsedThisLevel,
      requestHint,
      isSolvingHint,
      solutionMoves,
      solutionIndex,
      isSolutionPaused,
      isSolvingSolution,
      showSolution,
      pauseSolution,
      resumeSolution,
      stepSolutionForward,
      stepSolutionBackward,
      restartSolution,
      closeSolution,
      // --- Phase 6 ---
      gestureMode,
      toggleGestureMode,
      webcamReady,
      webcamError,
      videoRef,
      latestLandmarksRef,
      // --- Phase 7 ---
      elapsedSeconds,
      playerMoveCount,
      solveStars,
      bestStarsMap,
    }),
    [
      cubies,
      selectedFace,
      selectFace,
      rotateSelectedFace,
      executeMove,
      activeMove,
      affectedIds,
      onAnimationComplete,
      screen,
      levels,
      currentLevelId,
      loadLevel,
      goToLevelSelect,
      cubeIsSolved,
      solverReady,
      solverError,
      hintStage,
      hintContent,
      hintsUsedThisLevel,
      requestHint,
      isSolvingHint,
      solutionMoves,
      solutionIndex,
      isSolutionPaused,
      isSolvingSolution,
      showSolution,
      pauseSolution,
      resumeSolution,
      stepSolutionForward,
      stepSolutionBackward,
      restartSolution,
      closeSolution,
      gestureMode,
      toggleGestureMode,
      webcamReady,
      webcamError,
      videoRef,
      latestLandmarksRef,
      elapsedSeconds,
      playerMoveCount,
      solveStars,
      bestStarsMap,
    ],
  )

  return <CubeContext.Provider value={value}>{children}</CubeContext.Provider>
}
