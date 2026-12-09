/**
 * Proceduralna chmura punktów sylwetki auta GT (bez modelu 3D i bez cudzych znaków towarowych).
 * Nadwozie to „loft” przekrojów (superelipsa dolnej bryły + kabina z pochylonymi szybami) wzdłuż
 * osi auta, do tego linie charakteru, światła, lusterka i koła ze szprychami.
 *
 * Układ: x wzdłuż auta (przód = +x), y w górę, z w poprzek. Jednostki ≈ metry, długość 4,76 m.
 */

export const KIND = { body: 0, line: 1, glass: 2, headlight: 3, taillight: 4, wheel: 5, tire: 6, dark: 7 } as const;

export interface CarCloud {
  count: number;
  position: Float32Array; // docelowe położenie (auto)
  scatter: Float32Array; // położenie startowe (pył)
  normal: Float32Array;
  color: Float32Array;
  size: Float32Array;
  rand: Float32Array; // 4 liczby losowe na punkt
  kind: Float32Array;
  wheel: Float32Array; // środek koła xyz + 1 (koło) / 0
}

// ------------------------------------------------------------------ pomocnicze

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Monotoniczna interpolacja Hermite'a (Fritsch–Carlson) po punktach [x, y] rosnących w x. */
function curve(pts: [number, number][]): (x: number) => number {
  const n = pts.length;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const d: number[] = [];
  const m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

const slope = (f: (x: number) => number, x: number) => (f(x + 0.01) - f(x - 0.01)) / 0.02;

// ------------------------------------------------------------------ sylwetka

const X0 = -2.38;
const X1 = 2.38;

// linia dachu / maski / bagażnika (bok auta z profilu)
const top = curve([
  [-2.38, 0.72], [-2.31, 0.85], [-2.18, 0.915], [-1.95, 0.935], [-1.68, 0.955], [-1.35, 1.035], [-0.92, 1.165],
  [-0.48, 1.262], [-0.06, 1.296], [0.3, 1.268], [0.6, 1.14], [0.98, 0.905], [1.3, 0.85], [1.72, 0.79],
  [2.06, 0.715], [2.27, 0.62], [2.38, 0.5],
]);
// linia szyb bocznych (górna krawędź dolnej bryły w strefie kabiny)
const belt = curve([[-1.75, 0.955], [-1.2, 0.935], [0, 0.905], [1.0, 0.885]]);
// dolna krawędź
const bottom = curve([
  [-2.38, 0.42], [-2.3, 0.31], [-2.14, 0.225], [-1.9, 0.175], [-1.0, 0.155], [1.2, 0.155], [1.95, 0.175],
  [2.2, 0.225], [2.38, 0.31],
]);
// połowa szerokości w rzucie z góry
const half = curve([
  [-2.38, 0.7], [-2.3, 0.82], [-2.1, 0.9], [-1.8, 0.94], [-1.38, 0.962], [-0.9, 0.95], [0, 0.93], [1.0, 0.93],
  [1.45, 0.942], [1.85, 0.92], [2.15, 0.845], [2.32, 0.73], [2.38, 0.63],
]);

const AXLE_F = 1.47;
const AXLE_R = -1.38;
const WHEEL_R = 0.355;
const ARCH_R = 0.43;
const TRACK = 0.8; // połowa rozstawu kół
const N = 4.2; // wykładnik superelipsy (zaokrąglenie przekroju)

const CABIN_START = -1.66;
const CABIN_END = 0.98;
const inCabin = (x: number) => x > CABIN_START && x < CABIN_END && top(x) > belt(x) + 0.004;

/** Góra dolnej bryły: w strefie kabiny linia szyb, poza nią maska/bagażnik. */
const bodyTop = (x: number) => (inCabin(x) ? Math.min(top(x), belt(x)) : top(x));

const sgnPow = (v: number, p: number) => Math.sign(v) * Math.pow(Math.abs(v), p);

interface SectionPt {
  z: number;
  y: number;
  nz: number;
  ny: number;
  region: 'side' | 'top' | 'gside' | 'groof';
}

/** Prawa połówka przekroju w punkcie x: od progu (pomijając podwozie) do osi auta na dachu. */
function section(x: number): SectionPt[] {
  const yb = bottom(x);
  const yt = bodyTop(x);
  const hw = half(x);
  const yc = (yb + yt) / 2;
  const b = (yt - yb) / 2;
  const pts: SectionPt[] = [];
  const cabin = inCabin(x);
  const gb = hw - 0.135; // szerokość u dołu kabiny (półka nad ramieniem)
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const th = -1.05 + (Math.PI / 2 + 1.05) * (i / steps);
    const c = Math.cos(th);
    const s = Math.sin(th);
    const z = hw * Math.pow(Math.abs(c), 2 / N);
    const y = yc + b * sgnPow(s, 2 / N);
    if (cabin && z < gb && i > 0) break;
    // normalna superelipsy: gradient |z/a|^N + |(y-yc)/b|^N
    const gz = Math.pow(Math.abs(z / hw), N - 1) / hw;
    const gy = sgnPow((y - yc) / b, N - 1) / b;
    const l = Math.hypot(gz, gy) || 1;
    pts.push({ z, y, nz: gz / l, ny: gy / l, region: s > 0.82 ? 'top' : 'side' });
  }
  if (cabin) {
    // górna część drzwi zawija się od ramienia do podstawy szyb
    const last = pts[pts.length - 1];
    const tz = gb - last.z;
    const ty = yt - last.y;
    const tl = Math.hypot(tz, ty) || 1;
    for (let i = 1; i <= 4; i++) {
      const t = i / 4;
      pts.push({ z: last.z + tz * t, y: last.y + ty * t, nz: ty / tl, ny: -tz / tl, region: 'side' });
    }
    const yr = top(x);
    const h = yr - yt;
    const gt = gb - Math.min(0.22, h * 0.62);
    const rr = Math.min(0.1, h * 0.45);
    // bok kabiny (szyba / słupek)
    const sx = gt - gb;
    const sy = h - rr;
    const sl = Math.hypot(sx, sy) || 1;
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push({ z: gb + sx * t, y: yt + sy * t, nz: sy / sl, ny: -sx / sl, region: 'gside' });
    }
    // zaokrąglenie przy dachu
    for (let i = 1; i <= 6; i++) {
      const a = (i / 6) * (Math.PI / 2);
      pts.push({ z: gt - rr + rr * Math.cos(a), y: yr - rr + rr * Math.sin(a), nz: Math.cos(a), ny: Math.sin(a), region: 'groof' });
    }
    // dach do osi
    const roofW = gt - rr;
    for (let i = 1; i <= 8; i++) pts.push({ z: roofW * (1 - i / 8), y: yr, nz: 0, ny: 1, region: 'groof' });
  }
  return pts;
}

function sectionLength(pts: SectionPt[]): number {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].z - pts[i - 1].z, pts[i].y - pts[i - 1].y);
  return l;
}

/** Szerokość nadwozia na wysokości y (do linii na boku). */
function widthAt(x: number, y: number): number {
  const yb = bottom(x);
  const yt = bodyTop(x);
  const yc = (yb + yt) / 2;
  const b = (yt - yb) / 2;
  const v = Math.min(1, Math.abs((y - yc) / b));
  return half(x) * Math.pow(1 - Math.pow(v, N), 1 / N);
}

const inArch = (x: number, y: number, extra = 0) =>
  (x - AXLE_F) ** 2 + (y - WHEEL_R) ** 2 < (ARCH_R + extra) ** 2 || (x - AXLE_R) ** 2 + (y - WHEEL_R) ** 2 < (ARCH_R + extra) ** 2;

// ------------------------------------------------------------------ budowa

export function buildCar(count: number, seed = 11): CarCloud {
  const rnd = mulberry32(seed);
  const out: CarCloud = {
    count,
    position: new Float32Array(count * 3),
    scatter: new Float32Array(count * 3),
    normal: new Float32Array(count * 3),
    color: new Float32Array(count * 3),
    size: new Float32Array(count),
    rand: new Float32Array(count * 4),
    kind: new Float32Array(count),
    wheel: new Float32Array(count * 4),
  };
  let i = 0;

  const BODY: [number, number, number] = [0.95, 0.9, 0.82];
  const GOLD: [number, number, number] = [0.92, 0.76, 0.5];
  const LINE: [number, number, number] = [1.0, 0.95, 0.86];
  const GLASS: [number, number, number] = [0.5, 0.6, 0.78];
  const HEAD: [number, number, number] = [0.86, 0.93, 1.0];
  const TAIL: [number, number, number] = [1.0, 0.16, 0.1];
  const RIM: [number, number, number] = [0.9, 0.9, 0.92];
  const TIRE: [number, number, number] = [0.42, 0.42, 0.45];
  const DARK: [number, number, number] = [0.55, 0.5, 0.44];

  function push(x: number, y: number, z: number, nx: number, ny: number, nz: number, col: [number, number, number], size: number, kind: number, wheel?: [number, number, number]) {
    if (i >= count) return false;
    const j = i * 3;
    out.position[j] = x;
    out.position[j + 1] = y;
    out.position[j + 2] = z;
    const nl = Math.hypot(nx, ny, nz) || 1;
    out.normal[j] = nx / nl;
    out.normal[j + 1] = ny / nl;
    out.normal[j + 2] = nz / nl;
    const v = 0.86 + rnd() * 0.28;
    out.color[j] = col[0] * v;
    out.color[j + 1] = col[1] * v;
    out.color[j + 2] = col[2] * v;
    out.size[i] = size * (0.7 + rnd() * 0.6);
    out.kind[i] = kind;
    const r = i * 4;
    out.rand[r] = rnd();
    out.rand[r + 1] = rnd();
    out.rand[r + 2] = rnd();
    out.rand[r + 3] = rnd();
    if (wheel) {
      out.wheel[r] = wheel[0];
      out.wheel[r + 1] = wheel[1];
      out.wheel[r + 2] = wheel[2];
      out.wheel[r + 3] = 1;
    }
    // pył startowy: szeroki, powoli wirujący pierścień wokół auta
    const a = rnd() * Math.PI * 2;
    const rad = 3.2 + Math.pow(rnd(), 0.7) * 7.5;
    out.scatter[j] = Math.cos(a) * rad;
    out.scatter[j + 1] = -0.6 + rnd() * 4.6;
    out.scatter[j + 2] = Math.sin(a) * rad * 0.8;
    i++;
    return true;
  }

  const jitter = (s: number) => (rnd() - 0.5) * s;

  // --- budżet punktów
  const nBody = Math.floor(count * 0.55);
  const nCaps = Math.floor(count * 0.035);
  const nLines = Math.floor(count * 0.15);
  const nLights = Math.floor(count * 0.045);
  const nMirrors = Math.floor(count * 0.01);
  // reszta: koła

  // --- powierzchnia nadwozia: x losowane proporcjonalnie do obwodu przekroju (równa gęstość)
  const BINS = 220;
  const sections: SectionPt[][] = [];
  const cum: number[] = [];
  let acc = 0;
  for (let b = 0; b < BINS; b++) {
    const x = X0 + ((b + 0.5) / BINS) * (X1 - X0);
    const s = section(x);
    sections.push(s);
    acc += sectionLength(s);
    cum.push(acc);
  }
  const lens = sections.map((s) => {
    const l = [0];
    for (let k = 1; k < s.length; k++) l.push(l[k - 1] + Math.hypot(s[k].z - s[k - 1].z, s[k].y - s[k - 1].y));
    return l;
  });

  let placed = 0;
  let guard = 0;
  while (placed < nBody && guard++ < nBody * 8) {
    const r = rnd() * acc;
    let b = 0;
    while (cum[b] < r) b++;
    const x = X0 + ((b + rnd()) / BINS) * (X1 - X0);
    const s = sections[b];
    const l = lens[b];
    const t = rnd() * l[l.length - 1];
    let k = 1;
    while (k < l.length - 1 && l[k] < t) k++;
    const f = (t - l[k - 1]) / (l[k] - l[k - 1] || 1);
    const p0 = s[k - 1];
    const p1 = s[k];
    const z = p0.z + (p1.z - p0.z) * f;
    const y = p0.y + (p1.y - p0.y) * f;
    const nz0 = p0.nz + (p1.nz - p0.nz) * f;
    const ny0 = p0.ny + (p1.ny - p0.ny) * f;
    const region = p1.region;
    if ((region === 'side' || region === 'top') && z > half(x) * 0.6 && inArch(x, y)) continue;
    // nachylenie powierzchni wzdłuż auta -> składowa x normalnej
    const nx = region === 'top' || region === 'groof' ? -slope(top, x) * Math.abs(ny0) : -slope(half, x) * Math.abs(nz0) * 0.8;
    let kind: number = KIND.body;
    let col = rnd() < 0.3 ? GOLD : BODY;
    let size = 1;
    const glassSide = region === 'gside' && x > -1.02 && x < 0.62 && Math.abs(x + 0.22) > 0.045;
    const glassFront = region === 'groof' && x > 0.4 && z < half(x) - 0.3;
    const glassRear = region === 'groof' && x < -0.72 && x > -1.6 && z < half(x) - 0.3;
    if (glassSide || glassFront || glassRear) {
      if (rnd() > 0.42) continue;
      kind = KIND.glass;
      col = GLASS;
      size = 0.85;
    }
    const side = rnd() < 0.5 ? -1 : 1;
    if (push(x + jitter(0.006), y + jitter(0.006), side * z, nx, ny0, side * nz0, col, size, kind)) placed++;
  }

  // --- czoło i tył (zaślepki przekroju)
  for (let c = 0; c < nCaps; c++) {
    const front = c < nCaps * 0.5;
    const x = front ? X1 - 0.004 : X0 + 0.004;
    const yb = bottom(x);
    const yt = bodyTop(x);
    const yc = (yb + yt) / 2;
    const b = (yt - yb) / 2;
    const hw = half(x);
    // punkt wewnątrz superelipsy (próbkowanie odrzucające)
    let zz = 0;
    let yy = 0;
    for (let tries = 0; tries < 20; tries++) {
      zz = (rnd() * 2 - 1) * hw;
      yy = yc + (rnd() * 2 - 1) * b;
      if (Math.pow(Math.abs(zz / hw), N) + Math.pow(Math.abs((yy - yc) / b), N) <= 1) break;
    }
    push(x, yy, zz, front ? 1 : -1, 0, 0, DARK, 0.9, KIND.dark);
  }

  // --- linie charakteru
  const lineAlong = (n: number, x0: number, x1: number, fn: (x: number) => [number, number] | null, col = LINE, size = 1.25) => {
    for (let c = 0; c < n; c++) {
      const x = x0 + rnd() * (x1 - x0);
      const p = fn(x);
      if (!p) continue;
      const side = rnd() < 0.5 ? -1 : 1;
      push(x + jitter(0.004), p[1] + jitter(0.004), side * p[0], 0, 0.3, side, col, size, KIND.line);
    }
  };
  const L = nLines;
  // ramię (najszerszy punkt boku, lekko wznoszący się ku tyłowi)
  lineAlong(L * 0.16, -2.3, 2.3, (x) => {
    const y = 0.64 + (0.06 * (1.6 - x)) / 3.9;
    if (y > bodyTop(x) - 0.04 || inArch(x, y, 0.03)) return null;
    return [widthAt(x, y) + 0.003, y];
  });
  // linia szyb / półka nad ramieniem
  lineAlong(L * 0.13, CABIN_START + 0.04, CABIN_END - 0.02, (x) => (inCabin(x) ? [half(x) - 0.135, bodyTop(x) + 0.003] : null));
  // obrys kabiny (słupek A, dach, słupek C)
  lineAlong(L * 0.17, CABIN_START + 0.02, CABIN_END - 0.01, (x) => {
    if (!inCabin(x)) return null;
    const h = top(x) - bodyTop(x);
    const gb = half(x) - 0.135;
    const gt = gb - Math.min(0.22, h * 0.62);
    const rr = Math.min(0.1, h * 0.45);
    return [gt - rr * 0.29, top(x) - rr * 0.29];
  });
  // górna krawędź szyb bocznych
  lineAlong(L * 0.08, -1.0, 0.6, (x) => {
    const h = top(x) - bodyTop(x);
    const gb = half(x) - 0.135;
    const gt = gb - Math.min(0.22, h * 0.62);
    const rr = Math.min(0.1, h * 0.45);
    const t = (h - rr - 0.035) / (h - rr || 1);
    return [gb + (gt - gb) * t, bodyTop(x) + (h - rr - 0.035)];
  });
  // próg
  lineAlong(L * 0.09, -1.85, 1.95, (x) => {
    const y = bottom(x) + 0.07;
    return inArch(x, y, 0.02) ? null : [widthAt(x, y) + 0.002, y];
  });
  // nadkola
  for (const ax of [AXLE_F, AXLE_R]) {
    for (let c = 0; c < L * 0.06; c++) {
      const a = 0.12 + rnd() * (Math.PI - 0.24);
      const x = ax + Math.cos(a) * ARCH_R;
      const y = WHEEL_R + Math.sin(a) * ARCH_R;
      const side = rnd() < 0.5 ? -1 : 1;
      push(x, y, side * (widthAt(x, y) + 0.004), Math.cos(a) * 0.3, Math.sin(a) * 0.3, side, LINE, 1.2, KIND.line);
    }
  }
  // przetłoczenia maski
  lineAlong(L * 0.07, 1.02, 2.22, (x) => [0.36 + (x - 1.0) * 0.05, top(x) + 0.004], LINE, 1.0);
  // linie drzwi
  for (const dx of [0.96, -0.5]) {
    for (let c = 0; c < L * 0.025; c++) {
      const y = bottom(dx) + 0.08 + rnd() * (bodyTop(dx) - bottom(dx) - 0.12);
      const x = dx - (y - 0.2) * 0.06;
      const side = rnd() < 0.5 ? -1 : 1;
      push(x, y, side * (widthAt(x, y) + 0.002), 0, 0, side, LINE, 0.8, KIND.line);
    }
  }
  // dyfuzor i dolny wlot
  for (let c = 0; c < L * 0.05; c++) {
    const front = c % 2 === 0;
    const x = front ? X1 + 0.002 : X0 - 0.002;
    const zz = (rnd() * 2 - 1) * (front ? 0.45 : 0.58);
    const yy = front ? 0.36 + (rnd() < 0.5 ? 0 : 0.08) : 0.47;
    push(x, yy, zz, front ? 1 : -1, 0, 0, LINE, 0.9, KIND.line);
  }

  // --- światła
  for (let c = 0; c < nLights * 0.48; c++) {
    // reflektory: wąskie pasy LED zawijające się na narożniki
    const s = rnd();
    const x = 2.33 - 0.26 * Math.pow(s, 1.6);
    const y = 0.5 + 0.06 * s + jitter(0.008);
    const zz = 0.3 + 0.42 * s;
    const side = rnd() < 0.5 ? -1 : 1;
    push(x, y, side * Math.min(zz, widthAt(x, y) + 0.004), 1, 0.2, side * 0.6, HEAD, 1.7, KIND.headlight);
  }
  for (let c = 0; c < nLights * 0.52; c++) {
    // tylna listwa świetlna przez całą szerokość, z zawinięciem na boki
    const s = rnd();
    let x: number;
    let zz: number;
    if (s < 0.78) {
      zz = (s / 0.78) * 2 - 1;
      zz *= 0.66;
      x = X0 + 0.02 + Math.abs(zz) * 0.03;
    } else {
      const t = (s - 0.78) / 0.22;
      x = X0 + 0.05 + t * 0.2;
      zz = (rnd() < 0.5 ? -1 : 1) * (widthAt(x, 0.71) + 0.004);
    }
    push(x, 0.7 + jitter(0.012), zz, -1, 0.1, Math.sign(zz) * 0.4, TAIL, 1.6, KIND.taillight);
  }

  // --- lusterka
  for (let c = 0; c < nMirrors; c++) {
    const side = rnd() < 0.5 ? -1 : 1;
    const u = rnd() * Math.PI * 2;
    const v = Math.acos(rnd() * 2 - 1);
    const nx = Math.sin(v) * Math.cos(u);
    const ny = Math.cos(v);
    const nz = Math.sin(v) * Math.sin(u);
    push(0.78 + nx * 0.09, 1.0 + ny * 0.05, side * (0.98 + nz * 0.08), nx, ny, side * nz, BODY, 0.9, KIND.body);
  }

  // --- koła
  const wheels: [number, number, number][] = [
    [AXLE_F, WHEEL_R, TRACK],
    [AXLE_F, WHEEL_R, -TRACK],
    [AXLE_R, WHEEL_R, TRACK],
    [AXLE_R, WHEEL_R, -TRACK],
  ];
  const left = count - i;
  for (let c = 0; c < left; c++) {
    const w = wheels[c % 4];
    const out_ = Math.sign(w[2]);
    const face = w[2] + out_ * 0.12; // zewnętrzna strona koła
    const kindRoll = rnd();
    const a = rnd() * Math.PI * 2;
    if (kindRoll < 0.34) {
      // opona: bok
      const r = 0.27 + rnd() * 0.085;
      push(w[0] + Math.cos(a) * r, w[1] + Math.sin(a) * r, face - out_ * rnd() * 0.02, Math.cos(a) * 0.4, Math.sin(a) * 0.4, out_, TIRE, 0.9, KIND.tire, w);
    } else if (kindRoll < 0.46) {
      // opona: bieżnik
      const zz = w[2] + (rnd() - 0.5) * 0.24;
      push(w[0] + Math.cos(a) * WHEEL_R, w[1] + Math.sin(a) * WHEEL_R, zz, Math.cos(a), Math.sin(a), 0, TIRE, 0.9, KIND.tire, w);
    } else if (kindRoll < 0.6) {
      // rant felgi
      const r = 0.262 + jitter(0.01);
      push(w[0] + Math.cos(a) * r, w[1] + Math.sin(a) * r, face - out_ * 0.012, 0, 0, out_, RIM, 1.25, KIND.wheel, w);
    } else if (kindRoll < 0.92) {
      // 5 podwójnych szprych, lekko wklęsłych
      const spoke = Math.floor(rnd() * 10);
      const base = (Math.floor(spoke / 2) / 5) * Math.PI * 2 + (spoke % 2 ? 0.11 : -0.11);
      const r = 0.06 + rnd() * 0.2;
      const ang = base + (spoke % 2 ? -1 : 1) * (r - 0.06) * 0.25 + jitter(0.03);
      const dz = 0.035 * (1 - r / 0.27);
      push(w[0] + Math.cos(ang) * r, w[1] + Math.sin(ang) * r, face - out_ * (0.02 + dz), 0, 0, out_, RIM, 1.05, KIND.wheel, w);
    } else {
      // tarcza hamulcowa i piasta
      const r = rnd() < 0.3 ? rnd() * 0.05 : 0.12 + rnd() * 0.08;
      push(w[0] + Math.cos(a) * r, w[1] + Math.sin(a) * r, face - out_ * 0.07, 0, 0, out_, r < 0.06 ? RIM : DARK, 0.8, r < 0.06 ? KIND.wheel : KIND.tire, w);
    }
  }
  out.count = i;
  return out;
}
