import { useCube } from '@/hooks/useCube'
import CubeScene from '@/graphics/CubeScene'
import GameManager from '@/game/GameManager'
import KeyboardController from '@/input/KeyboardController'
import GestureController from '@/webcam/GestureController'
import WebcamPreview from '@/webcam/WebcamPreview'
import FaceControlPanel from '@/ui/FaceControlPanel'
import LevelSelect from '@/ui/LevelSelect'
import LevelHUD from '@/ui/LevelHUD'
import LevelCompleteBanner from '@/ui/LevelCompleteBanner'
import HintPanel from '@/ui/HintPanel'
import SolutionPanel from '@/ui/SolutionPanel'

/**
 * AppShell is the actual layout — split out from App so it can call
 * useCube() (which requires being inside <GameManager>, the provider App
 * itself mounts). It does NOT know anything about Three.js internals — it
 * only renders two sibling layers:
 *
 *  1. #cq-canvas-layer — mounts the R3F <Canvas>. Everything inside is
 *     owned and animated by the graphics layer (see graphics/CubeScene.tsx).
 *     Always mounted regardless of screen, so the cube is visible behind
 *     the level-select menu too.
 *  2. #cq-hud-layer    — ordinary React DOM, split into three fixed
 *     regions (top / center / bottom) so screen content swaps cleanly
 *     without disturbing layout.
 *
 * Phase 5: while a level is active, the center region shows EITHER
 * (HintPanel + FaceControlPanel) OR SolutionPanel once a solution has been
 * requested — the two assist mechanisms are mutually exclusive so their
 * controls never compete for the same cube state.
 */
function AppShell() {
  const { screen, solutionMoves, gestureMode, toggleGestureMode } = useCube()

  return (
    <div id="cq-app-root">
      <div id="cq-canvas-layer">
        <CubeScene />
      </div>

      <div id="cq-hud-layer">
        <div className="cq-hud-top-group">
          <div className="cq-hud-topbar">
            <div className="cq-hud-title">
              Computer Graphics Project
              <strong>CubeQuest</strong>
            </div>
            <div className="cq-hud-badge">PHASE 6 — GESTURE CONTROL</div>
          </div>

          {screen === 'playing' && <LevelHUD />}
        </div>

        <div className="cq-hud-center-group">
          {screen === 'levelSelect' ? (
            <LevelSelect />
          ) : (
            <div className="cq-play-controls">
              {solutionMoves ? (
                <SolutionPanel />
              ) : (
                <>
                  <HintPanel />
                  <FaceControlPanel />
                  <SolutionPanel />
                </>
              )}
            </div>
          )}
        </div>

        {screen === 'playing' && !solutionMoves && (
          <div className="cq-hud-footer">
            <span>Click a sticker · u/d/l/r/f/b = CW · +Shift = CCW · +Alt = 180°</span>
            <button
              className={`cq-gesture-toggle ${gestureMode ? 'cq-gesture-toggle--active' : ''}`}
              onClick={toggleGestureMode}
              title={gestureMode ? 'Disable gesture control' : 'Enable gesture control (webcam)'}
            >
              {gestureMode ? '🎥 Gesture ON' : '🎥 Gesture'}
            </button>
          </div>
        )}

        <LevelCompleteBanner />
      </div>

      {/* Floating webcam preview — self-hides when gestureMode is off */}
      <WebcamPreview />
    </div>
  )
}

/**
 * App wraps AppShell in GameManager (the CubeContext provider) and mounts
 * input controllers as headless siblings — all need to be inside the
 * provider to call useCube(), so they live here rather than in AppShell.
 */
function App() {
  return (
    <GameManager>
      <AppShell />
      <KeyboardController />
      <GestureController />
    </GameManager>
  )
}

export default App
