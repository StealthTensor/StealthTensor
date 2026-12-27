// The contribution calendar as land. x is the week, y the weekday (Sunday
// nearest), z the count. Peaks stand on the real days at the real heights;
// only the rock texture on their slopes is made up.
const DAY = 86_400_000;
const SHOWN_WEEKS = 78;
const MARGIN = 1.5; // flat land around the data, in weeks
const DAY_DEPTH = 3.8; // one weekday, in weeks, so the land has some depth
const PEAK = 13; // height of the busiest day, in weeks
const POWER = 0.62; // below 1 keeps quiet days visible
const SPREAD = { week: 1.25, day: 0.85 };
const ROUGHNESS = 0.14;
const DETAIL = 4; // height samples per week

const hash = (x, y) => {
  const mixed = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  const spread = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
  return ((spread ^ (spread >>> 16)) >>> 0) / 4294967295;
};
const mix = (a, b, t) => a + (b - a) * t;

/** Smooth noise in 0..1, the same on every build. */
function noise(x, y) {
  const [xi, yi] = [Math.floor(x), Math.floor(y)];
  const [tx, ty] = [x - xi, y - yi].map(t => t * t * (3 - 2 * t));
  return mix(mix(hash(xi, yi), hash(xi + 1, yi), tx), mix(hash(xi, yi + 1), hash(xi + 1, yi + 1), tx), ty);
}

/** Creased noise: sharp ridges, like eroded rock. */
const crags = (x, y) =>
  [0, 1, 2, 3].reduce((sum, i) => sum + 0.5 ** (i + 1) * (1 - Math.abs(2 * noise(x * 2.1 ** i + i * 17, y * 2.1 ** i + i * 9) - 1)), 0);

/** Busy days as { x, y, count, date }, for the latest weeks. */
function placeDays(days) {
  const lead = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const weeks = Math.ceil((lead + days.length) / 7);
  const hidden = Math.max(0, weeks - SHOWN_WEEKS);
  const placed = days
    .map((day, i) => ({ ...day, week: Math.floor((i + lead) / 7) - hidden, weekday: (i + lead) % 7 }))
    .filter(day => day.week >= 0)
    .map(({ date, count, week, weekday }) => ({ date, count, x: week + MARGIN, y: weekday * DAY_DEPTH + MARGIN }));
  return { placed, weeks: weeks - hidden };
}

/** The land: its size, its height anywhere, its highest day and where each month starts. */
export function relief(days) {
  const { placed, weeks } = placeDays(days);
  const busy = placed.filter(day => day.count > 0);
  const most = Math.max(1, ...busy.map(day => day.count));
  const width = weeks - 1 + 2 * MARGIN;
  const depth = 6 * DAY_DEPTH + 2 * MARGIN;
  const across = Math.round(width * DETAIL) + 1;
  const back = Math.round(depth * DETAIL) + 1;
  const grid = new Float32Array(across * back);
  const reach = 4 * SPREAD.week;

  for (let i = 0; i < across; i += 1) {
    const x = i / DETAIL;
    const near = busy.filter(day => Math.abs(day.x - x) < reach);
    for (let j = 0; j < back; j += 1) {
      const y = j / DETAIL;
      // A soft maximum: each day keeps its own height, and neighbours merge into a ridge.
      const sum = near.reduce((total, day) => {
        const far = ((x - day.x) / SPREAD.week) ** 2 + ((y - day.y) / (SPREAD.day * DAY_DEPTH)) ** 2;
        return total + ((day.count / most) ** POWER * Math.exp(-0.9 * far ** 0.75)) ** 4;
      }, 0);
      const rock = 1 - ROUGHNESS + 1.5 * ROUGHNESS * crags(x * 0.42, y * 0.42);
      grid[j * across + i] = Math.min(1.05, sum ** 0.25 * rock) * PEAK + 0.35 * noise(x * 0.7, y * 0.7);
    }
  }

  const heightAt = (x, y) => {
    const u = Math.min(across - 1.001, Math.max(0, x * DETAIL));
    const v = Math.min(back - 1.001, Math.max(0, y * DETAIL));
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const at = j * across + i;
    return mix(mix(grid[at], grid[at + 1], u - i), mix(grid[at + across], grid[at + across + 1], u - i), v - j);
  };
  const busiest = busy.find(day => day.count === most);
  const months = placed.filter(day => day.date.endsWith('-01')).map(day => ({ date: day.date, x: day.x }));
  return { width, depth, top: PEAK * 1.1, heightAt, busiest: busiest && { ...busiest, z: heightAt(busiest.x, busiest.y) }, months };
}
