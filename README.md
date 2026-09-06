# CubeQuest — Phase 5: Solver, Hints & Solution Playback (fixed)

Phase 4 delivered levels with lock/unlock progression. Phase 5 adds the
solver: a 3-stage hint system and full animated solution playback
(Play/Pause/Next/Previous/Restart), backed by `cubejs` (a JS port of
Kociemba's two-phase algorithm) running in a Web Worker.

## Bug found and fixed after your first test

You hit exactly the failure mode the self-verification safety net exists
for: "Solver returned a solution that does not solve the cube." The net
did its job — it refused to hand you a broken solution — but the
underlying cause needed fixing.

**Root cause:** `cubejs`'s `move()` method accepts "a string, array of
moves, or a single move," and I initially passed our move history
directly as an array of notation strings (`["R", "U'", "F2"]`). Digging
into cubejs's actual README (via web search/fetch, since I still can't
run `npm install` myself in the sandbox I build this in), the **array
form specifically means an array of numeric move codes (0-17)** — e.g.
`Cube.inverse([1, 8, 12])` — never an array of notation strings. Every
single example in cubejs's own docs applies moves via one
space-separated **string**: `cube.move("U F R2 B' D2 L'")`. Passing our
string array was silently misinterpreted rather than throwing, which is
why it surfaced as "wrong solution" rather than a crash.

**Fix:** `solver/SolverWorker.ts` now joins `moveHistory` into a single
string (`payload.moveHistory.join(' ')`) before calling `cube.move()` —
the exact, unambiguous format shown in every cubejs example. I also
tightened `types/cubejs.d.ts` to document this distinction directly on
the type signature, so the mistake can't quietly recur.

This is a one-line fix, but I want to be honest about how it was found:
I still cannot install or run `cubejs` in this sandbox, so I could not
re-verify this fix by actually executing it. I confirmed it against
cubejs's real published documentation (fetched live) rather than my own
paraphrased summary, and `tsc --strict` type-checks cleanly against the
tightened type declaration — but **the checklist below still needs a
real run from you**, same as before.

## What to check

Same checklist as before — this is a targeted fix, not a redesign:

**Solver plumbing:**
- [ ] `npm install` still succeeds
- [ ] Load Level 1, press "Hint" — no "Solver error" this time; a face lights up
- [ ] Press "Show Solution" — the move list appears and the cube animates through it to solved, no error

**Hints:**
- [ ] Hint stage 1 → 2 → 3 progressively reveals face → direction → notation
- [ ] Making a move clears the hint; requesting again reflects the new state

**Solution playback:**
- [ ] Auto-plays smoothly on "Show Solution"; Pause/Play, Previous/Next, Restart all work
- [ ] Ends with the cube solved and the normal Level Complete banner

**General:**
- [ ] No console errors throughout

If you still see a solver error after this fix, please share the exact
error text again — that would mean there's a second, different issue
(e.g. a genuine notation mismatch, or the CJS/ESM interop guess in
`SolverWorker.ts` guessing wrong), and I'd want to dig into cubejs's
actual source further rather than its README.

## Folder structure so far

```
src/
  animation/      (unchanged this phase)
  app/            App.tsx (+ Hint/Solution panels), global.css (+ hint/solution/error styles)
  cube/           (unchanged this phase)
  game/           GameManager.tsx (+ moveHistory, hints, solution playback), LevelManager.ts
  graphics/       (unchanged this phase)
  hooks/          useCube.ts (+ solver/hint/solution fields)
  input/          (unchanged this phase)
  levels/         (unchanged this phase)
  solver/         Solver.ts (NEW), SolverWorker.ts (NEW), HintSystem.ts (NEW), SolutionPlayer.ts (NEW)
  types/          cubejs.d.ts (NEW — hand-written ambient types for the untyped cubejs package)
  ui/             + HintPanel.tsx (NEW), SolutionPanel.tsx (NEW)
  utils/          (unchanged this phase)
  main.tsx
```

The other folders (`webcam/`, `audio/`) are still empty, waiting for their
respective phases.

## Final phase roadmap (8 phases total)

| # | Phase | Purpose | Status |
|---|---|---|---|
| 1 | Foundation | Project setup, 3D cube rendering, materials, lighting, camera | ✅ Done |
| 2 | Interaction | Raycasting, face selection/highlight, keyboard/mouse move input | ✅ Done |
| 3 | Animation & Core State | Hierarchical pivot-group rotation, easing, queue/lock, cubie-identity/orientation architecture | ✅ Done (bug-fixed and confirmed) |
| 4 | Levels & Challenges | 3 predefined manual scrambles, level select/lock/unlock, solved-state detection | ✅ Done |
| 5 | Solver, Hints & Solution Playback | Solver integration, 3-stage hints, animated solution playback | 🔄 This update — pending your in-browser confirmation, including a real `npm install` |
| 6 | Webcam Gesture Control | MediaPipe hand tracking, swipe gestures → face moves | ⬜ Next |
| 7 | Game Systems, UI & Audio | HUD, timer, scoring, stars, results screen, main menu, music/SFX | ⬜ |
| 8 | Polish & Presentation | Visual/animation polish, performance, final testing, presentation prep | ⬜ |

Phase 6 doesn't start until you've confirmed the checklist above — especially the solver plumbing, since it's the one piece here I couldn't verify myself.
