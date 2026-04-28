// Physical constants in SI base units (m, kg, s, C, N).
// Microscopic-scale work uses these directly — no internal unit scaling.

// Coulomb's constant k = 1 / (4π·ε₀)
export const COULOMB_CONSTANT = 8.9875517873681764e9; // N·m²/C²

// Elementary charge — exact since the 2019 SI redefinition.
export const ELEMENTARY_CHARGE = 1.602176634e-19; // C

export const VACUUM_PERMITTIVITY = 8.8541878128e-12; // F/m

// Bohr radius — useful as a microscopic length scale (hydrogen ground state).
export const BOHR_RADIUS = 5.29177210903e-11; // m

// Particle masses — used as defaults for newly-spawned charges and as the
// natural display unit ("mass in electron masses").
export const ELECTRON_MASS = 9.1093837015e-31; // kg
export const PROTON_MASS = 1.67262192369e-27;  // kg
