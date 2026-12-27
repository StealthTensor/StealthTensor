// One drawing per featured project, each a sample(col, row) for ditherGrid on
// a 141 x 54 grid. Ember marks the single thing the project is about.
import { clamp, insidePolygon, mix, roundedBox, smoothstep } from './shapes.mjs';

export const ART_COLS = 141;
export const ART_ROWS = 54;

const dot = (light, tone) => ({ light, tone });

/** Vertex: a week of classes as blocks. Taller is busier; the accent is the class on now. */
function timetable() {
  const NOW = { hour: 4, day: 1 };
  // 0 = free. A sample week, not anyone's real one.
  const WEEK = [
    [2, 0, 3, 0, 1, 2],
    [0, 3, 0, 1, 8, 0],
    [4, 0, 5, 0, 0, 3],
    [0, 5, 3, 0, 4, 0],
  ];
  const [WIDE, DEEP, SKEW, GAP, STEP] = [15, 8, 9, 3, 2.4];
  const origin = { x: 11, y: 48 };
  const cells = new Map();
  const put = (x, y, value) => cells.set(Math.round(y) * ART_COLS + Math.round(x), value);

  function block(x0, y0, tall, isNow, isFree) {
    const wide = WIDE - GAP;
    const deep = DEEP - GAP;
    const shift = k => Math.round((k * SKEW) / DEEP);
    // A one-dot dark outline keeps neighbours apart where they overlap.
    for (let h = -1; h <= tall + 1; h += 1) for (let x = -1; x <= wide; x += 1) put(x0 + x, y0 - h, null);
    for (let k = 0; k <= deep; k += 1) {
      for (let x = -1; x <= wide + 1; x += 1) put(x0 + x + shift(k), y0 - tall - k, null);
      for (let h = 0; h <= tall; h += 1) put(x0 + wide + 1 + shift(k), y0 - h - k, null);
    }
    const tone = isNow ? 'accent' : 'mid';
    for (let h = 0; h < tall; h += 1) {
      for (let x = 0; x < wide; x += 1) put(x0 + x, y0 - h, dot(isNow ? 0.62 : 0.5, tone));
      for (let k = 1; k < deep; k += 1) put(x0 + wide - 1 + shift(k), y0 - h - k, dot(0.18, tone));
    }
    for (let k = 0; k < deep; k += 1) {
      for (let x = 0; x < wide; x += 1) {
        put(x0 + x + shift(k), y0 - tall - k, dot(isFree ? 0.22 : 1, isNow ? 'accent' : isFree ? 'mid' : 'ink'));
      }
    }
  }

  // Back to front, so nearer blocks paint over farther ones.
  for (let day = WEEK.length - 1; day >= 0; day -= 1) {
    WEEK[day].forEach((load, hour) => {
      const isNow = hour === NOW.hour && day === NOW.day;
      block(origin.x + hour * WIDE + day * SKEW, origin.y - day * DEEP, Math.round(load * STEP), isNow, load === 0);
    });
  }
  return (col, row) => cells.get(row * ART_COLS + col) ?? null;
}

/** legal-ai: a line in the draft, traced to the same line in the judgment. */
function citation() {
  const draft = { cx: 36, cy: 32, w: 46, h: 54, r: 1 };
  const judgment = { cx: 105, cy: 36, w: 46, h: 54, r: 1 };
  const DRAFT_LINES = [0.55, 0, 0.95, 0.9, 0.98, 0.6, 0, 0.94, 0.88, 0.97, 0.4, 0];
  const JUDGMENT_LINES = [0.7, 0.4, 0, 0.96, 0.9, 0.98, 0.93, 0.95, 0.5, 0, 0.9, 0.97];
  const CITED = 4;
  const FOUND = 5;
  const lineY = (page, index) => page.cy - page.h / 2 + 6 + index * 4;
  const from = { x: draft.cx + 19, y: lineY(draft, CITED) };
  const to = { x: judgment.cx - 19, y: lineY(judgment, FOUND) };

  function page(col, row, sheet, lines, marked) {
    const distance = roundedBox(col, row, sheet);
    if (distance > 0) return null;
    if (distance > -1) return dot(1, 'mid');
    const left = sheet.cx - 18;
    const index = Math.round((row - (sheet.cy - sheet.h / 2 + 6)) / 4);
    const onLine = index >= 0 && index < lines.length && Math.abs(row - lineY(sheet, index)) < 1;
    const reaches = col >= left && col < left + 36 * (lines[index] ?? 0);
    if (index === marked && Math.abs(row - lineY(sheet, index)) < 1.5 && col >= left - 1 && col <= left + 36) {
      return dot(1, 'accent');
    }
    if (onLine && reaches) return dot(1, index < 2 ? 'ink' : 'dim');
    return dot(0, 'dim');
  }

  return (col, row) => {
    if (col > from.x && col < to.x) {
      const t = (col - from.x) / (to.x - from.x);
      const wire = mix(from.y, to.y, smoothstep(0.25, 0.75, t));
      if (Math.abs(row - wire) < 0.6) return dot(1, 'accent');
      if (Math.abs(row - wire) < 1.7) return null;
    }
    const inDraft = page(col, row, draft, DRAFT_LINES, CITED);
    if (inDraft) return inDraft;
    const inJudgment = page(col, row, judgment, JUDGMENT_LINES, FOUND);
    if (inJudgment) return inJudgment;
    for (const sheet of [draft, judgment]) {
      const shadow = roundedBox(col, row, { ...sheet, cx: sheet.cx + 3, cy: sheet.cy + 3 });
      if (shadow < 0) return dot(0.55, 'dim');
    }
    return null;
  };
}

/** glimpse: a head lit from one side, five landmarks, and the scan crossing it. */
function face({ isLight }) {
  const cx = 70;
  const cy = 29;
  const bump = (x, y, bx, by, sx, sy) => Math.exp(-(((x - bx) / sx) ** 2) - ((y - by) / sy) ** 2);
  const inHead = (x, y) => {
    const jaw = y > 0 ? 1 - 0.3 * (y / 25) ** 2 : 1;
    return (x / (17.5 * jaw)) ** 2 + (y / 25) ** 2;
  };
  function depth(x, y) {
    const inside = 1 - inHead(x, y);
    if (inside <= 0) return 0;
    return (
      15 * Math.sqrt(inside) +
      4.2 * bump(x, y, 0, 4.5, 3, 3.6) + 1.7 * bump(x, y, 0, -2, 2.6, 6) +
      1.8 * bump(x, y, 0, -8.5, 12, 2.4) -
      3.6 * bump(x, y, -6.6, -4, 4, 2.6) - 3.6 * bump(x, y, 6.6, -4, 4, 2.6) +
      1.7 * bump(x, y, 0, 12, 5, 1.4) - 1.6 * bump(x, y, 0, 13.6, 5.4, 0.8) + 1.5 * bump(x, y, 0, 15.6, 4.4, 1.4) -
      1.2 * bump(x, y, -10, 7, 3.5, 5) - 1.2 * bump(x, y, 10, 7, 3.5, 5)
    );
  }
  const LIGHT = [-0.5, -0.38, 0.78];
  const isHair = (x, y) => y < -12.5 - 0.022 * (x - 5) ** 2 + 0.2 * Math.abs(x) || (Math.abs(x) > 15.2 && y < -3);
  const LANDMARKS = [[-6.5, -4], [6.5, -4], [0, 6], [-5, 13], [5, 13]];
  const SCAN = 3;
  const frame = { left: cx - 27, right: cx + 27, top: 3, bottom: 51, arm: 7 };

  return (col, row) => {
    const x = col - cx;
    const y = row - cy;
    const onSide = Math.abs(col - frame.left) < 0.6 || Math.abs(col - frame.right) < 0.6;
    const onEnd = Math.abs(row - frame.top) < 0.6 || Math.abs(row - frame.bottom) < 0.6;
    const inColumn = col >= frame.left && col <= frame.right;
    const inRow = row >= frame.top && row <= frame.bottom;
    const nearCorner =
      Math.min(col - frame.left, frame.right - col) < frame.arm && Math.min(row - frame.top, frame.bottom - row) < frame.arm;
    if (nearCorner && ((onSide && inRow) || (onEnd && inColumn))) return dot(1, 'ink');
    if (row === cy + SCAN && inColumn) return dot(1, 'accent');
    if (inHead(x, y) >= 1) {
      const isEar = Math.abs(Math.abs(x) - 18) < 1.6 && Math.abs(y + 1) < 4.5;
      if (isEar) return dot(x < 0 !== isLight ? 0.6 : 0.3, 'mid');
      const neck = Math.abs(x) < 8 + Math.max(0, y - 22) * 2.4 && y > 17;
      return neck ? dot(isLight ? 0.3 + 0.015 * x : 0.24 - 0.012 * (x + 8), 'mid') : null;
    }
    if (LANDMARKS.some(([lx, ly]) => Math.abs(x - lx) < 1 && Math.abs(y - ly) < 1)) return dot(1, 'accent');
    const nx = -(depth(x + 0.7, y) - depth(x - 0.7, y)) / 1.4;
    const ny = -(depth(x, y + 0.7) - depth(x, y - 0.7)) / 1.4;
    const size = Math.hypot(nx, ny, 1);
    const lambert = clamp((nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) / size);
    const rim = 0.3 * clamp(nx / size) ** 2;
    const skin = 0.1 + 0.8 * lambert ** 1.7 + rim;
    const strands = 0.07 + 0.3 * lambert ** 3 * (0.6 + 0.4 * Math.sin(x * 1.1 + y * 0.35));
    const lit = clamp(isHair(x, y) ? strands : skin);
    if (!isLight) return dot(lit, lit > 0.4 ? 'ink' : 'mid');
    // On white, shadow is what gets drawn, so the face stays a positive.
    const shade = clamp(1.02 - lit * 1.05);
    return dot(shade, shade > 0.5 ? 'ink' : 'mid');
  };
}

/** Vitals: the notch, hanging from the top edge, turned into a battery. */
function battery() {
  const LEVEL = 0.72;
  const body = { cx: 70, cy: 5, w: 112, h: 78, r: 14 };
  const well = { cx: 70, cy: 20, w: 98, h: 34, r: 9 };
  const BOLT = [[56, 7], [43, 22], [51, 22], [47, 34], [62, 17], [54, 17]];
  const wellLeft = well.cx - well.w / 2;

  return (col, row) => {
    const shell = roundedBox(col, row, body);
    if (shell > 0) {
      const glow = Math.exp(-shell / 5) * 0.4;
      return dot(glow, 'dim');
    }
    if (shell > -1) return dot(1, 'mid');
    const inWell = roundedBox(col, row, well);
    if (inWell > 0) return null;
    if (insidePolygon(col, row, BOLT)) return dot(1, 'accent');
    const nearBolt = [[-2, 0], [2, 0], [0, -2], [0, 2]].some(([dx, dy]) => insidePolygon(col + dx, row + dy, BOLT));
    if (nearBolt) return null;
    const surface = wellLeft + well.w * LEVEL + 1.8 * Math.sin(row / 4.2);
    if (col > surface) return dot(0.08, 'mid');
    const along = (col - wellLeft) / (surface - wellLeft);
    const sheen = 0.18 * Math.exp(-(((row - 11) / 3) ** 2));
    return dot(0.2 + 0.8 * along ** 1.5 + sheen, along > 0.55 ? 'ink' : 'mid');
  };
}

export const ART = { timetable, citation, face, battery };
