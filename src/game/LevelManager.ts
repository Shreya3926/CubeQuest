import { LEVELS } from '@/levels/LevelData'
import type { LevelDefinition, LevelId } from '@/levels/LevelData'
import type { Stars } from '@/game/Scoring'

/**
 * LevelManager.ts
 * ---------------
 * Pure level-domain logic: has this level been completed, is it currently
 * unlocked, and persisting/restoring that across page reloads. Deliberately
 * has no React import — GameManager owns the actual React state and calls
 * into these functions, the same separation of concerns as cube/CubeMove.ts
 * being pure math that GameManager applies.
 *
 * localStorage is the right tool here — unlike a claude.ai Artifact
 * (which can't use browser storage), this is a real, standalone app running
 * in the player's own browser, so persisting progress across sessions is
 * exactly what a player expects from a game.
 */

export type CompletedMap = Record<LevelId, boolean>
/** Per-level best star rating earned across all attempts. 0 = never completed. */
export type StarsMap = Record<LevelId, Stars | 0>

const STORAGE_KEY = 'cubequest.levelProgress.v1'
const STARS_STORAGE_KEY = 'cubequest.levelStars.v1'

function emptyProgress(): CompletedMap {
  const map = {} as CompletedMap
  for (const level of LEVELS) map[level.id] = false
  return map
}

/** Reads persisted progress, tolerating missing/corrupt/absent storage —
 * a fresh player (or one in private browsing, or with storage disabled)
 * should just see everything locked except Level 1, never an error. */
export function loadProgress(): CompletedMap {
  if (typeof window === 'undefined') return emptyProgress()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyProgress()
    const parsed = JSON.parse(raw) as Partial<CompletedMap>
    const merged = emptyProgress()
    for (const level of LEVELS) {
      if (parsed[level.id] === true) merged[level.id] = true
    }
    return merged
  } catch {
    return emptyProgress()
  }
}

export function saveProgress(progress: CompletedMap): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch {
    // Storage can fail (quota, private browsing) — progress just won't
    // persist across reloads. Not worth surfacing as an error to the player.
  }
}

/** Loads persisted best-star ratings. Returns 0 for any level never completed. */
export function loadBestStars(): StarsMap {
  const map = {} as StarsMap
  for (const level of LEVELS) map[level.id] = 0
  if (typeof window === 'undefined') return map
  try {
    const raw = window.localStorage.getItem(STARS_STORAGE_KEY)
    if (!raw) return map
    const parsed = JSON.parse(raw) as Partial<StarsMap>
    for (const level of LEVELS) {
      const v = parsed[level.id]
      if (v === 1 || v === 2 || v === 3) map[level.id] = v
    }
  } catch { /* ignore */ }
  return map
}

export function saveBestStars(stars: StarsMap): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STARS_STORAGE_KEY, JSON.stringify(stars))
  } catch { /* ignore */ }
}

/** Level 1 is always unlocked. Every other level unlocks once the level
 * immediately before it (by `order`) has been completed at least once —
 * a simple sequential gate, matching "completing a level unlocks the next." */
export function isLevelUnlocked(level: LevelDefinition, completed: CompletedMap): boolean {
  if (level.order === 1) return true
  const previous = LEVELS.find((candidate) => candidate.order === level.order - 1)
  return previous ? completed[previous.id] === true : true
}
