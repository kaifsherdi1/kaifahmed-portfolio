// Shared measurements. One unit is roughly a metre: the stage is 8 wide, letters stand 0.7 tall on its rim.
export const R = 4.0            // stage radius
export const THICK = 0.27       // stage thickness
export const RING = 3.28        // where the letters stand
export const CAP = 0.7          // letter height
export const STEP = 1.95        // how far the stage turns between two stops (radians)
export const ROOM = { x: 5, y0: -1.15, y1: 4.2, z0: -13, z1: 13 }
export const CAM = { y: 1.95, z: 11.1, look: 1.02, fov: 32 }

/** Which room each stop is in. */
export const LIGHT: Record<string, boolean> = { college: true, developer: true, india: true, malaysia: true }

export interface View { w: number; h: number; focal: number; dist: number }
export const clamp = (t: number, a = 0, b = 1) => Math.min(b, Math.max(a, t))
export const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
export const rnd = (j: number, k = 0) => { const s = Math.sin(j * 127.1 + k * 311.7 + 9.1) * 43758.5453; return s - Math.floor(s) }
