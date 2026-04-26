// Half-extent of the world viewport in meters. The smaller of the canvas
// width/height always spans 2 × VIEWPORT_HALF_M; the larger spans more.
// 10 nm gives room for several charges at typical microscopic spacing.
export const VIEWPORT_HALF_M = 10e-9;

// Charge sphere base radius in meters (scaled by |q| relative to e).
export const SPHERE_BASE_R = 0.4e-9;

// Adaptive force-arrow scaling: in any given frame, the longest arrow has
// length ≈ ARROW_TARGET_LENGTH. Smaller forces shrink proportionally.
export const ARROW_TARGET_LENGTH = 3e-9;
