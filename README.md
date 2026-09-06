# 🎮 CubeQuest — Gamified Interactive 3D Rubik's Cube

CubeQuest is an interactive, browser-based 3D Rubik's Cube game built as a Computer Graphics project.

The project combines real-time 3D graphics, hierarchical transformations, animation, mouse and keyboard interaction, webcam-based hand gestures, a cube solver, hints, solution playback, multiple difficulty levels, scoring, and game-style UI.

The main goal is to demonstrate Computer Graphics concepts through an interactive application rather than a simple static 3D model.

---

## ✨ Features

### 🧊 Interactive 3D Rubik's Cube

- Fully rendered 3×3×3 Rubik's Cube
- 26 visible cubies
- Individual cube pieces with permanent sticker identities
- Glossy colored stickers
- Precise gaps between cubies
- Perspective camera
- Lighting and shadows
- Smooth 3D face rotations

### 🎮 Cube Controls

Cube faces can be selected and rotated using:

- Mouse interaction
- Keyboard controls
- Webcam hand gestures

All input methods use the same cube-move execution pipeline, keeping the logical cube state and 3D representation synchronized.

### 🖐️ Webcam Gesture Control

CubeQuest supports webcam-based hand gestures using MediaPipe.

The player:

1. Selects a cube face.
2. Enables gesture mode.
3. Shows their hand to the webcam.
4. Swipes in a direction.
5. The selected face rotates according to the gesture.

Supported gestures:

| Gesture | Action |
|---|---|
| Swipe Left | Clockwise |
| Swipe Right | Counter-clockwise |
| Swipe Up | Counter-clockwise |
| Swipe Down | Clockwise |

Gesture detection uses:

- MediaPipe Hand Landmarker
- 21 hand landmarks
- Palm centroid tracking
- Dominant-axis swipe detection
- Confidence thresholding
- Gesture cooldown
- Animation locking

The MediaPipe model and WASM files are hosted locally so the gesture feature can work without depending on internet access during a demonstration.

### 🧩 Levels

CubeQuest contains three progressively difficult challenge levels.

| Level | Difficulty | Challenge |
|---|---|---|
| Level 1 | Easy | Basic cube manipulation |
| Level 2 | Intermediate | More complex scramble |
| Level 3 | Expert | Longer multi-face scramble |

The challenges use predefined scrambles rather than randomly generated player-facing scrambles.

Levels are progressively unlocked as the player completes previous challenges.

### 💡 Hint System

The game provides three levels of hints:

**Stage 1**
- Highlights the face that should be rotated.

**Stage 2**
- Shows the required rotation direction.

**Stage 3**
- Provides the exact cube notation.

Hints are integrated into the gameplay rather than directly changing the cube state.

### 🤖 Cube Solver

CubeQuest includes a two-phase Rubik's Cube solver based on `cubejs`.

The solver:

- Runs inside a Web Worker
- Prevents expensive solving work from blocking the UI
- Generates a solution for the current cube state
- Verifies the solution through the application's own cube-move system
- Supports animated solution playback

### ▶️ Solution Playback

The generated solution can be played directly inside the 3D scene.

Controls include:

- Play
- Pause
- Step
- Restart
- Close

Every solution move passes through the same animation and cube-state pipeline used during normal gameplay.

### ⭐ Gamification

Phase 7 introduces game-oriented scoring systems including:

- Timer
- Move counter
- Par moves
- Par time
- Star rating
- Best-star persistence
- Level completion results
- Level-selection star display

The scoring system considers player performance relative to the expected number of moves and completion time.

### 🔊 Audio

Audio support is being integrated using Howler.js.

Planned audio includes:

- Background game music
- Button sounds
- Cube move sounds
- Hint feedback
- Level completion sounds
- Volume controls
- Mute support

---

## 🖥️ Technology Stack

### Frontend

- React
- TypeScript
- Vite

### Computer Graphics

- Three.js
- React Three Fiber
- @react-three/drei

### Computer Vision

- MediaPipe Tasks Vision
- Hand Landmarker

### Cube Solving

- cubejs
- Kociemba two-phase solving approach

### Audio

- Howler.js

---

## 🎨 Computer Graphics Concepts Used

CubeQuest focuses heavily on Computer Graphics concepts.

### 3D Modeling

The Rubik's Cube is constructed from individual 3D cubies rather than a single static mesh.

The cube consists of:

- 8 corner cubies
- 12 edge cubies
- 6 center cubies
- 1 invisible logical core

This creates the 27-position structure of a 3×3×3 cube.

### Hierarchical Transformations

When a face is rotated:

1. The nine affected cubies are identified.
2. They are temporarily attached to a common pivot group.
3. The pivot is rotated by 90° or 180°.
4. The cubies are detached.
5. Their world transforms are preserved.
6. Their logical positions and orientations are updated.
7. Values are snapped to the exact cube grid to prevent numerical drift.

This demonstrates hierarchical transformations in a practical 3D application.

### Transformations

The project uses:

- Translation
- Rotation
- Quaternion orientation
- Local and world coordinate systems
- Parent-child transformations

### Camera

A perspective camera is used to provide a 3D view of the cube.

Camera controls allow the player to inspect the cube from different angles.

### Lighting and Materials

The scene uses 3D lighting, shadows, glossy materials, and separate sticker geometry to give the cube a physical appearance.

### Raycasting

Mouse raycasting is used to determine which cube face/sticker the player selects.

### Animation

Face rotations are animated rather than instantly changing the cube.

An animation queue ensures moves are executed sequentially and prevents conflicting transformations.

### Interaction

The application combines multiple input systems:

- Mouse
- Keyboard
- Webcam hand gestures

The different input methods ultimately use the same cube-move execution system.

---
