// Looks at the land from above and one side, without perspective, and reports
// what each cell of the picture sees.
export const COLS = 423;
export const ROWS = 188;
const SIDE = 10; // empty cells left and right
const BELOW = 14; // empty cells under the nearest corner, for the month names
export const BASE = 3; // thickness of the slab the land stands on
const SUN = [-0.72, -0.34, 0.72]; // from the left, a little from the front
const STEP = 0.12;
const SHADOW_REACH = 26;

const FINAL = { yaw: -0.2, pitch: 0.6 };
const FROM_ABOVE = { yaw: 0, pitch: 1.45 };

/** The view `progress` of the way (0..1) from a flat map to the finished relief. */
export function viewAt(land, progress) {
  const yaw = FROM_ABOVE.yaw + (FINAL.yaw - FROM_ABOVE.yaw) * progress;
  const pitch = FROM_ABOVE.pitch + (FINAL.pitch - FROM_ABOVE.pitch) * progress;
  const lift = 0.12 + 0.88 * progress;
  const [cosYaw, sinYaw, cosPitch, sinPitch] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const right = [cosYaw, sinYaw, 0];
  const up = [-sinYaw * sinPitch, cosYaw * sinPitch, cosPitch];
  const forward = [-sinYaw * cosPitch, cosYaw * cosPitch, -sinPitch];
  const scale = Math.min((COLS - 2 * SIDE) / (land.width * cosYaw + land.depth * Math.abs(sinYaw)), 5.6);
  const middle = [land.width / 2, land.depth / 2, 0];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nearest = dot([-land.width / 2, -land.depth / 2, -BASE], up);
  const originRow = ROWS / 2 + (ROWS - BELOW + nearest * scale - ROWS / 2) * progress;
  /** Where a point of the land lands in the picture, as [col, row]. */
  const project = (x, y, z) => {
    const offset = [x - middle[0], y - middle[1], z];
    return [COLS / 2 + dot(offset, right) * scale, originRow - dot(offset, up) * scale];
  };
  const rayFrom = (col, row) => {
    const [u, v] = [(col + 0.5 - COLS / 2) / scale, (originRow - row - 0.5) / scale];
    return middle.map((value, k) => value + right[k] * u + up[k] * v - forward[k] * 80);
  };
  return { forward, project, rayFrom, heightAt: (x, y) => land.heightAt(x, y) * lift, lift };
}

/** Where the ray is inside the box around the land: { near, far, side } or null. */
function crossBox(start, forward, land) {
  let [near, far, side] = [0, Infinity, -1];
  for (const [axis, low, high] of [[0, 0, land.width], [1, 0, land.depth], [2, -BASE, land.top]]) {
    if (Math.abs(forward[axis]) < 1e-9) {
      if (start[axis] < low || start[axis] > high) return null;
      continue;
    }
    const hits = [(low - start[axis]) / forward[axis], (high - start[axis]) / forward[axis]];
    if (Math.min(...hits) > near) [near, side] = [Math.min(...hits), axis];
    far = Math.min(far, Math.max(...hits));
  }
  return near < far ? { near, far, side } : null;
}

function isShaded(x, y, z, heightAt, land) {
  for (let far = 0.6; far < SHADOW_REACH; far += 0.35) {
    const [px, py, pz] = [x + SUN[0] * far, y + SUN[1] * far, z + 0.15 + SUN[2] * far];
    if (px < 0 || px > land.width || py < 0 || py > land.depth || pz > land.top) return false;
    if (heightAt(px, py) > pz) return true;
  }
  return false;
}

const SUN_LENGTH = Math.hypot(...SUN);

/** Sunlight on the slope at a point, 0 in shadow, and how level the ground is there. */
function lightAt(x, y, z, heightAt, land) {
  const e = 0.3;
  const slope = [heightAt(x - e, y) - heightAt(x + e, y), heightAt(x, y - e) - heightAt(x, y + e), 2 * e];
  const length = Math.hypot(...slope);
  const facing = (slope[0] * SUN[0] + slope[1] * SUN[1] + slope[2] * SUN[2]) / (length * SUN_LENGTH);
  return { sun: facing > 0 && !isShaded(x, y, z, heightAt, land) ? facing : 0, level: slope[2] / length };
}

function look(col, row, land, view) {
  const { forward, heightAt } = view;
  const start = view.rayFrom(col, row);
  const box = crossBox(start, forward, land);
  if (!box) return null;
  const at = t => [start[0] + forward[0] * t, start[1] + forward[1] * t, start[2] + forward[2] * t];
  const [x0, y0, z0] = at(box.near);
  if (box.side !== 2 && z0 <= heightAt(x0, y0)) {
    return { kind: box.side === 1 ? 'front' : 'side', z: z0, below: heightAt(x0, y0) - z0 };
  }
  for (let t = box.near; t < box.far; t += STEP) {
    const [x, y, z] = at(t);
    if (z > heightAt(x, y)) continue;
    const ground = heightAt(x, y);
    return { kind: 'land', x, y, z: ground, distance: t, ...lightAt(x, y, ground, heightAt, land) };
  }
  return null;
}

/** What every cell sees, row by row. */
export const picture = (land, view) =>
  Array.from({ length: ROWS * COLS }, (_, i) => look(i % COLS, Math.floor(i / COLS), land, view));
