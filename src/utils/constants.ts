/**
 * Central place for magic numbers / shared tokens so graphics, cube, and
 * animation modules never hardcode duplicated values.
 */

// Scene / rendering
export const SCENE_BACKGROUND = '#0a0e16'
export const CUBIE_SIZE = 0.95 // slightly less than 1 to create visible gaps between cubies
export const CUBIE_GAP = 1.05 // spacing between cubie centers (creates the gap effect)

// Standard Rubik's Cube sticker colors (Western color scheme)
export const STICKER_COLORS = {
  U: '#f6f6f6', // white
  D: '#f4c40f', // yellow
  L: '#ff7f11', // orange
  R: '#d7263d', // red
  F: '#1b998b', // green
  B: '#2e6fdb', // blue
} as const

export const CUBIE_BODY_COLOR = '#111318' // dark internal plastic

// Sticker geometry — sized/offset relative to CUBIE_SIZE so they inset
// neatly into each cubie face with a thin dark border showing through.
export const STICKER_SIZE_RATIO = 0.82 // sticker width/height as a fraction of the cubie face
export const STICKER_DEPTH = 0.05 // thickness of the raised sticker slab
export const STICKER_SURFACE_GAP = 0.01 // tiny offset to avoid z-fighting with the cubie body
export const STICKER_CORNER_RADIUS = 0.05

// Face-selection highlight (matches the --cq-accent CSS token)
export const HIGHLIGHT_COLOR = '#6c5cff'
export const HIGHLIGHT_EMISSIVE_INTENSITY = 0.55

// Camera
export const CAMERA_FOV = 40
export const CAMERA_START_POSITION: [number, number, number] = [4.5, 4, 5.5]

// Animation (used from Phase 4 onward)
export const FACE_ROTATION_DURATION_MS = 260
