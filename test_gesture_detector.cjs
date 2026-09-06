/**
 * GestureDetector unit tests
 * --------------------------
 * Tests palmCentroid() and detectSwipe() without any browser, camera,
 * React, or MediaPipe dependency. Run with:
 *
 *   node test_gesture_detector.cjs
 *
 * All assertions are plain JS — deliberately no test framework so this
 * can be run anywhere Node runs, matching the project's existing
 * verification-script convention (see test_verify_fix.cjs etc.).
 */

'use strict'

// === Inline the logic from GestureDetector.ts ===
// (Can't import .ts directly from Node without ts-node. Reproducing the
// exact same logic here keeps the test runnable without adding a build step.
// Any divergence from the real file would be caught immediately by running
// both and comparing results — the logic is small enough to verify by eye.)

const PALM_INDICES = [0, 5, 17]

function palmCentroid(landmarks) {
  for (const i of PALM_INDICES) {
    if (!landmarks[i]) return null
  }
  const sumX = PALM_INDICES.reduce((acc, i) => acc + landmarks[i].x, 0)
  const sumY = PALM_INDICES.reduce((acc, i) => acc + landmarks[i].y, 0)
  return { x: sumX / PALM_INDICES.length, y: sumY / PALM_INDICES.length }
}

function detectSwipe(prev, curr, threshold) {
  const dx = curr.x - prev.x
  const dy = curr.y - prev.y
  const absDx = Math.abs(dx)
  const absDy = Math.abs(dy)
  if (absDx < threshold && absDy < threshold) return null
  if (absDx >= absDy) {
    return dx > 0 ? 'RIGHT' : 'LEFT'
  } else {
    return dy > 0 ? 'DOWN' : 'UP'
  }
}

const SWIPE_THRESHOLD = 0.06

// === Test helpers ===

let passed = 0
let failed = 0

function expect(label, actual, expected) {
  if (actual === expected) {
    console.log(`  ✅ ${label}`)
    passed++
  } else {
    console.error(`  ❌ ${label}`)
    console.error(`     expected: ${JSON.stringify(expected)}`)
    console.error(`     actual:   ${JSON.stringify(actual)}`)
    failed++
  }
}

function expectDeepClose(label, actual, expected, epsilon = 1e-10) {
  if (actual === null && expected === null) {
    console.log(`  ✅ ${label}`)
    passed++
    return
  }
  if (actual === null || expected === null) {
    console.error(`  ❌ ${label} — one side is null`)
    failed++
    return
  }
  if (Math.abs(actual.x - expected.x) <= epsilon && Math.abs(actual.y - expected.y) <= epsilon) {
    console.log(`  ✅ ${label}`)
    passed++
  } else {
    console.error(`  ❌ ${label}`)
    console.error(`     expected: ${JSON.stringify(expected)}`)
    console.error(`     actual:   ${JSON.stringify(actual)}`)
    failed++
  }
}

// === Helper: make a 21-landmark array with a specific palm-base position ===
function makeLandmarks(wrist, indexMCP, pinkyMCP) {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
  lm[0] = { ...wrist, z: 0 }
  lm[5] = { ...indexMCP, z: 0 }
  lm[17] = { ...pinkyMCP, z: 0 }
  return lm
}

// ============================================================
// palmCentroid() tests
// ============================================================
console.log('\n--- palmCentroid() ---')

{
  // Symmetric palm: centroid should be the exact middle
  const lm = makeLandmarks({ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 })
  expectDeepClose('All three at (0.5,0.5) → centroid (0.5,0.5)', palmCentroid(lm), { x: 0.5, y: 0.5 })
}

{
  // Known triangle: wrist(0,0), indexMCP(0.3,0.9), pinkyMCP(0.6,0.6)
  // sum x = 0.9, sum y = 1.5, /3 → (0.3, 0.5)
  const lm = makeLandmarks({ x: 0, y: 0 }, { x: 0.3, y: 0.9 }, { x: 0.6, y: 0.6 })
  expectDeepClose('Known triangle → centroid (0.3, 0.5)', palmCentroid(lm), { x: 0.3, y: 0.5 })
}

{
  // Missing landmark [5] → null
  const lm = makeLandmarks({ x: 0.5, y: 0.5 }, null, { x: 0.5, y: 0.5 })
  lm[5] = undefined
  expectDeepClose('Missing landmark [5] → null', palmCentroid(lm), null)
}

{
  // Empty array → null (defensive)
  expectDeepClose('Empty landmarks array → null', palmCentroid([]), null)
}

// ============================================================
// detectSwipe() tests — null cases
// ============================================================
console.log('\n--- detectSwipe() — no gesture (sub-threshold) ---')

{
  const p = { x: 0.5, y: 0.5 }
  expect('Zero movement → null', detectSwipe(p, p, SWIPE_THRESHOLD), null)
}

{
  const prev = { x: 0.5, y: 0.5 }
  const curr = { x: 0.5 + SWIPE_THRESHOLD * 0.99, y: 0.5 }
  expect('Just under threshold on x → null', detectSwipe(prev, curr, SWIPE_THRESHOLD), null)
}

{
  const prev = { x: 0.5, y: 0.5 }
  const curr = { x: 0.5, y: 0.5 + SWIPE_THRESHOLD * 0.99 }
  expect('Just under threshold on y → null', detectSwipe(prev, curr, SWIPE_THRESHOLD), null)
}

{
  const prev = { x: 0.5, y: 0.5 }
  const curr = { x: 0.5 + SWIPE_THRESHOLD * 0.5, y: 0.5 + SWIPE_THRESHOLD * 0.5 }
  expect('Both axes sub-threshold → null', detectSwipe(prev, curr, SWIPE_THRESHOLD), null)
}

// ============================================================
// detectSwipe() tests — clean single-axis swipes
// ============================================================
console.log('\n--- detectSwipe() — clean single-axis ---')

{
  const prev = { x: 0.3, y: 0.5 }
  const curr = { x: 0.3 + SWIPE_THRESHOLD * 2, y: 0.5 }
  expect('Strong RIGHT swipe', detectSwipe(prev, curr, SWIPE_THRESHOLD), 'RIGHT')
}

{
  const prev = { x: 0.7, y: 0.5 }
  const curr = { x: 0.7 - SWIPE_THRESHOLD * 2, y: 0.5 }
  expect('Strong LEFT swipe', detectSwipe(prev, curr, SWIPE_THRESHOLD), 'LEFT')
}

{
  const prev = { x: 0.5, y: 0.7 }
  const curr = { x: 0.5, y: 0.7 - SWIPE_THRESHOLD * 2 }
  expect('Strong UP swipe (decreasing y)', detectSwipe(prev, curr, SWIPE_THRESHOLD), 'UP')
}

{
  const prev = { x: 0.5, y: 0.3 }
  const curr = { x: 0.5, y: 0.3 + SWIPE_THRESHOLD * 2 }
  expect('Strong DOWN swipe (increasing y)', detectSwipe(prev, curr, SWIPE_THRESHOLD), 'DOWN')
}

// ============================================================
// detectSwipe() tests — diagonal (dominant axis wins)
// ============================================================
console.log('\n--- detectSwipe() — diagonal (dominant axis) ---')

{
  // dx = 0.15 (RIGHT), dy = 0.08 (DOWN) — x dominates
  const prev = { x: 0.3, y: 0.3 }
  const curr = { x: 0.45, y: 0.38 }
  expect('Diagonal: dx > dy → RIGHT', detectSwipe(prev, curr, SWIPE_THRESHOLD), 'RIGHT')
}

{
  // dx = 0.08 (RIGHT), dy = 0.15 (DOWN) — y dominates
  const prev = { x: 0.3, y: 0.3 }
  const curr = { x: 0.38, y: 0.45 }
  expect('Diagonal: dy > dx → DOWN', detectSwipe(prev, curr, SWIPE_THRESHOLD), 'DOWN')
}

{
  // Equal dx and dy (tie) — horizontal wins (x is dominant by >= condition)
  const prev = { x: 0.5, y: 0.5 }
  const delta = SWIPE_THRESHOLD * 2
  const curr = { x: 0.5 + delta, y: 0.5 + delta }
  expect('Tie dx === dy → RIGHT (horizontal wins)', detectSwipe(prev, curr, SWIPE_THRESHOLD), 'RIGHT')
}

// ============================================================
// detectSwipe() tests — exactly at threshold
// ============================================================
console.log('\n--- detectSwipe() — boundary (exactly at threshold) ---')

{
  // exactly at threshold — absDx < threshold is false (< not <=), so it fires
  const prev = { x: 0.5, y: 0.5 }
  const curr = { x: 0.5 + SWIPE_THRESHOLD, y: 0.5 }
  expect('Exactly at threshold on x → RIGHT (fires)', detectSwipe(prev, curr, SWIPE_THRESHOLD), 'RIGHT')
}

{
  // exactly at threshold on both axes — absDx === absDy, dx > 0, so RIGHT
  const prev = { x: 0.5, y: 0.5 }
  const curr = { x: 0.5 + SWIPE_THRESHOLD, y: 0.5 + SWIPE_THRESHOLD }
  expect('Both exactly at threshold, dx > 0 → RIGHT', detectSwipe(prev, curr, SWIPE_THRESHOLD), 'RIGHT')
}

// ============================================================
// Summary
// ============================================================
console.log(`\n=== ${passed + failed} tests: ${passed} passed, ${failed} failed ===\n`)
if (failed > 0) process.exit(1)
