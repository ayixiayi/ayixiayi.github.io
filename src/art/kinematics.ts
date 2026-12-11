// Illustrative dimensions shared by the renderer and the joint plots.
// These are independent of the machine's URDF and HG-RLT training data.
export const linkA = 1.56,
  linkB = 1.45,
  shoulderY = 0.64;
export const baseX = 2.13,
  baseZ = -0.46;
const wristDrop = 0.83;
const smooth = (x: number) => {
  const v = Math.min(1, Math.max(0, x));
  return v * v * (3 - 2 * v);
};

// Forward and return traversals follow the same pick, lift and place path.
export function pathAt(t: number, side: -1 | 1): [number, number, number] {
  const s = smooth(t);
  return [
    side * (1.23 - 0.83 * s),
    0.19 + 0.8 * Math.sin(Math.PI * s),
    0.94 - 1.09 * s + 0.13 * Math.sin(Math.PI * s),
  ];
}

/** One cycle spans u = 0…1. The right arm leads. Angles are local radians. */
export function poseAt(u: number, side: -1 | 1) {
  const time = side === 1 ? (u + 0.083) % 1 : u;
  const phase = 1 - Math.abs(2 * time - 1);
  const [x, y, z] = pathAt((phase - 0.18) / 0.64, side);
  // Open the jaws and raise the wrist while the object stays on the table.
  const dwell = Math.min(phase, 1 - phase);
  const open = smooth((0.17 - dwell) / 0.1);
  const lift = 0.27 * smooth((0.11 - dwell) / 0.11);

  // Rotate into the shoulder's vertical plane and solve the two-link triangle.
  const dx = baseX - side * x,
    dz = z - baseZ;
  const d = Math.hypot(dx, dz),
    rise = y + wristDrop + lift - shoulderY;
  const cosine =
    (d * d + rise * rise - linkA * linkA - linkB * linkB) / (2 * linkA * linkB);
  const elbow = -Math.acos(Math.min(1, Math.max(-1, cosine)));
  const shoulder =
    Math.atan2(rise, d) -
    Math.atan2(linkB * Math.sin(elbow), linkA + linkB * Math.cos(elbow));
  return { x, y, z, open, yaw: -Math.atan2(dz, dx), shoulder, elbow };
}

/** Match the static SVG and the live overlay in the same 160 × 53 view box. */
export function elbowSample(u: number, side: -1 | 1) {
  const degrees = (poseAt(u, side).elbow * 180) / Math.PI;
  return { degrees, x: 160 * u, y: 5 + (-95 - degrees) * 2.2 };
}
