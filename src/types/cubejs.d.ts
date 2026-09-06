/**
 * cubejs.d.ts
 * -----------
 * `cubejs` (npm) ships no official TypeScript types — this is a minimal,
 * hand-written declaration covering only the surface this project actually
 * uses (see solver/SolverWorker.ts). If the real package's shape differs
 * in some way this file doesn't anticipate, TypeScript will complain
 * loudly at the call site rather than silently miscompiling, which is the
 * safer failure mode for an untyped dependency we can't fully verify here.
 */
declare module 'cubejs' {
  export default class Cube {
    constructor(state?: unknown)

    static initSolver(): void
    static fromString(str: string): Cube
    static random(): Cube
    /** `algorithm` as a notation STRING (e.g. "F B' R") or a NUMERIC move
     * code / array of numeric codes (0-17 — see the table in cubejs's
     * README). It is NOT an array of notation strings like ["R", "U'"] —
     * that was a real integration bug this project hit once already. */
    static inverse(algorithm: string | number | number[]): string | number | number[]

    /** Applies an algorithm to this cube. `algorithm` must be a single
     * space-separated notation STRING (e.g. "U F R2 B' D2 L'") or a
     * numeric move code / array of numeric codes (0-17) — NOT an array of
     * notation strings. Always join a string[] of individual moves with
     * spaces before calling this (see solver/SolverWorker.ts). */
    move(algorithm: string | number | number[]): void
    /** Returns a solving algorithm as a space-separated notation string,
     * e.g. "D2 B' R' B L' ...". maxDepth defaults to 22. */
    solve(maxDepth?: number): string
    isSolved(): boolean
    asString(): string
    clone(): Cube
    randomize(): void
    identity(): void
    toJSON(): { cp: number[]; co: number[]; ep: number[]; eo: number[] }
  }
}
