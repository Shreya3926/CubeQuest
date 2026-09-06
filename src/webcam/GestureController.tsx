/**
 * GestureController.tsx
 * ---------------------
 * Headless component — returns null. The gesture-input analogue of
 * KeyboardController.tsx: it connects the webcam/gesture pipeline to the
 * existing `executeMove` funnel without owning any cube logic of its own.
 *
 * Architecture notes:
 *
 *   - `gestureMode` (on/off), `webcamReady`, `webcamError`, and `videoRef`
 *     all live in GameManager (the single context provider). GestureController
 *     reads them via `useCube()`. The single source of truth for whether
 *     gesture mode is enabled is `gestureMode` in GameManager.
 *
 *   - `useGesture` is called in GameManager (not here) so that `videoRef`
 *     can be created once and shared with both the detection loop and the
 *     WebcamPreview canvas without passing it through props. GestureController
 *     doesn't need to call `useGesture` directly — it just needs to be mounted
 *     in the tree so that App.tsx has a clear, named "gesture input device"
 *     parallel to <KeyboardController />.
 *
 *   - The actual swipe → notation mapping (LEFT → CW, RIGHT → CCW, etc.) and
 *     the `handleGesture` callback live in GameManager, where `executeMove`
 *     is defined, keeping the call-site identical to how keyboard input works:
 *
 *       keyboard: key pressed → notation string → executeMove()
 *       gesture:  swipe detected → direction → GESTURE_TO_SUFFIX → executeMove()
 *
 *   - This component's job is documentation and mounting boundary: it
 *     signals in App.tsx's tree that there IS a gesture input device and
 *     makes it easy to add gesture-specific side-effects here later (e.g.
 *     an auto-disable on level-complete) without touching GameManager.
 *
 * The <video> element that `videoRef` points to is rendered by WebcamPreview
 * (Step 6.4), not here. GestureController has no DOM output.
 */
export default function GestureController() {
  // Nothing to render — all wiring is done in GameManager via useGesture.
  // This component exists so App.tsx's input-device list is readable:
  //
  //   <GameManager>
  //     <AppShell />
  //     <KeyboardController />   ← keyboard input device
  //     <GestureController />    ← webcam gesture input device
  //   </GameManager>
  return null
}
