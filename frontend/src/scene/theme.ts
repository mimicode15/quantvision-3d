/** Design tokens for the Three.js scene. (The matching CSS tokens live in index.css.)
 *
 * Editorial Lab Notebook palette (Day 2): archival cream canvas, charcoal drafting ink for the
 * sphere wireframe and axes, scientific teal for the equatorial phase dial, and pale purple for
 * the Bloch state vector. Opacities live with each material in SphereMesh / StateVector /
 * GhostVector; these constants only carry the ink colours.
 */
export const COLORS = {
  cream: "#f7f4ec",
  creamMuted: "#efece2",
  tealDeep: "#181816",
  tealPale: "#93918c",
  violet: "#7c63d8",
  violetDeep: "#6d54c8",
  violetSoft: "#3a827d",
  parchment: "#3a827d",
  espresso: "#181816",
} as const;

export const FONTS = { mono: '"Times New Roman", Times, serif' } as const;
