import { useEffect } from 'react'
import { useCube } from '@/hooks/useCube'

const KEY_TO_FACE: Record<string, string> = {
  u: 'U',
  d: 'D',
  l: 'L',
  r: 'R',
  f: 'F',
  b: 'B',
}

/**
 * KeyboardController.tsx
 * -----------------------
 * A headless (no visual output) component: it just wires window keydown
 * events to GameManager's executeMove. It contains no cube logic of its
 * own — purely a translator from "keys pressed" to "notation string",
 * exactly mirroring how the on-screen buttons and (later) webcam gestures
 * each independently produce a notation string and call the same function.
 *
 * Phase 3 mapping:
 *   u/d/l/r/f/b     -> quarter turn clockwise        ("R")
 *   + Shift         -> quarter turn counter-clockwise ("R'")
 *   + Alt           -> half turn                      ("R2")
 */
export default function KeyboardController() {
  const { executeMove } = useCube()

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return

      const face = KEY_TO_FACE[event.key.toLowerCase()]
      if (!face) return

      event.preventDefault()
      const suffix = event.altKey ? '2' : event.shiftKey ? "'" : ''
      executeMove(`${face}${suffix}`)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [executeMove])

  return null
}
