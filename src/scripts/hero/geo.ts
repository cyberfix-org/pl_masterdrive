import { ShapeUtils, Vector2 } from 'three';
import data from './europa.json';
import type { MapaAukcji } from '../../lib/mapa';

export type { MapaAukcji, Trasa } from '../../lib/mapa';

/**
 * Mapa Europy dla hero: dekodowanie konturów z europa.json (scripts/mapa-europy.mjs), projekcja
 * współrzędnych geograficznych do układu sceny, losowanie pyłu na lądzie i kraj pod kursorem.
 * Układ sceny: x na wschód, z na południe (kamera patrzy z południa na północ), y w górę.
 */

export interface Kraj {
  /** kod ISO 3166-1 alfa-2; pusty dla przygaszonych lądów spoza Europy */
  k: string;
  n: string;
  europa: boolean;
  /** pierścienie jako płaskie [x0, z0, x1, z1, …] (otwarte – ostatni punkt łączy się z pierwszym) */
  rings: Float32Array[];
  bbox: [number, number, number, number];
}

export interface Mapa {
  kraje: Kraj[];
  brzeg: Float32Array[];
  granice: Float32Array[];
  siatka: Float32Array[];
  /** prostokąt Europy (12°W–42°E, 34°N–71,5°N) w układzie sceny: [x0, z0, x1, z1] */
  ramka: [number, number, number, number];
}

const RAD = Math.PI / 180;

/** Azymutalna równopolowa Lamberta ze środkiem w data.srodek – ta sama co d3 w generatorze. */
export function projekcja(lon: number, lat: number): [number, number] {
  const [lon0, lat0] = data.srodek;
  const l = (lon - lon0) * RAD;
  const p = lat * RAD;
  const p0 = lat0 * RAD;
  const cosC = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l);
  const k = Math.sqrt(2 / (1 + cosC)) * data.k;
  return [k * Math.cos(p) * Math.sin(l), -k * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l))];
}

export const WARSZAWA = projekcja(21.0122, 52.2297);

function decodeLine(enc: number[]): Float32Array {
  const out = new Float32Array(enc.length);
  let x = 0;
  let z = 0;
  for (let i = 0; i < enc.length; i += 2) {
    x += enc[i];
    z += enc[i + 1];
    out[i] = x / data.q;
    out[i + 1] = z / data.q;
  }
  return out;
}

let cache: Mapa | null = null;
export function mapa(): Mapa {
  if (cache) return cache;
  const kraje = data.kraje.map((c): Kraj => {
    const rings = c.r.map(decodeLine);
    const bbox: Kraj['bbox'] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const r of rings) {
      for (let i = 0; i < r.length; i += 2) {
        bbox[0] = Math.min(bbox[0], r[i]);
        bbox[1] = Math.min(bbox[1], r[i + 1]);
        bbox[2] = Math.max(bbox[2], r[i]);
        bbox[3] = Math.max(bbox[3], r[i + 1]);
      }
    }
    return { k: c.k, n: c.n, europa: c.e === 1, rings, bbox };
  });
  const [x0, z0, x1, z1] = data.ramka.map((v) => v / data.q);
  cache = {
    kraje,
    brzeg: data.brzeg.map(decodeLine),
    granice: data.granice.map(decodeLine),
    siatka: data.siatka.map(decodeLine),
    ramka: [x0, z0, x1, z1],
  };
  return cache;
}

/** Czy punkt leży w pierścieniach (reguła parzystości – dziury, np. San Marino we Włoszech, działają). */
export function wPierscieniach(x: number, z: number, rings: Float32Array[]): boolean {
  let inside = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const xi = r[i];
      const zi = r[i + 1];
      const xj = r[j];
      const zj = r[j + 1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** Odległość punktu od brzegu pierścieni (kwadrat). */
function odlegloscDoBrzegu2(x: number, z: number, rings: Float32Array[]): number {
  let best = Infinity;
  for (const r of rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const ax = r[j];
      const az = r[j + 1];
      const dx = r[i] - ax;
      const dz = r[i + 1] - az;
      const len = dx * dx + dz * dz;
      const t = len > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len)) : 0;
      const ex = ax + t * dx - x;
      const ez = az + t * dz - z;
      best = Math.min(best, ex * ex + ez * ez);
    }
  }
  return best;
}

/**
 * Indeks europejskiego kraju pod punktem albo -1. Obrys lądu jest uproszczony, więc punkt w morzu
 * bliżej niż `tol` od brzegu (domyślnie ~15 km – miasta portowe jak Kopenhaga) też trafia w kraj.
 */
export function krajW(x: number, z: number, m = mapa(), tol = 0.03): number {
  let near = -1;
  let nearD = tol * tol;
  for (let i = 0; i < m.kraje.length; i++) {
    const c = m.kraje[i];
    if (!c.europa) continue;
    const [x0, z0, x1, z1] = c.bbox;
    if (x < x0 - tol || x > x1 + tol || z < z0 - tol || z > z1 + tol) continue;
    if (wPierscieniach(x, z, c.rings)) return i;
    const d = odlegloscDoBrzegu2(x, z, c.rings);
    if (d < nearD) {
      nearD = d;
      near = i;
    }
  }
  return near;
}

/** Deterministyczny generator liczb losowych – pył wygląda tak samo przy każdym wejściu. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Pyl {
  /** [x, z] na punkt */
  xz: Float32Array;
  /** indeks kraju w mapa().kraje */
  kraj: Uint16Array;
  count: number;
}

/**
 * Losuje `count` punktów na lądzie, równomiernie względem powierzchni, z wagą gęstości:
 * Polska gęściej, lądy spoza Europy rzadziej. Pierścienie są triangulowane (earcut z three).
 */
export function pyl(count: number, seed = 7, m = mapa()): Pyl {
  const tris: number[] = []; // x0,z0,x1,z1,x2,z2 na trójkąt
  const owner: number[] = [];
  const cdf: number[] = [];
  let total = 0;
  m.kraje.forEach((c, ci) => {
    const waga = c.k === 'PL' ? 1.7 : c.europa ? 1 : 0.4;
    for (const r of c.rings) {
      const contour: Vector2[] = [];
      for (let i = 0; i < r.length; i += 2) contour.push(new Vector2(r[i], r[i + 1]));
      if (contour.length < 3) continue;
      for (const [a, b, d] of ShapeUtils.triangulateShape(contour, [])) {
        const A = contour[a];
        const B = contour[b];
        const D = contour[d];
        const area = Math.abs((B.x - A.x) * (D.y - A.y) - (D.x - A.x) * (B.y - A.y)) / 2;
        if (area <= 0) continue;
        tris.push(A.x, A.y, B.x, B.y, D.x, D.y);
        owner.push(ci);
        total += area * waga;
        cdf.push(total);
      }
    }
  });
  const rnd = mulberry32(seed);
  const xz = new Float32Array(count * 2);
  const kraj = new Uint16Array(count);
  for (let n = 0; n < count; n++) {
    const pick = rnd() * total;
    let lo = 0;
    let hi = cdf.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < pick) lo = mid + 1;
      else hi = mid;
    }
    let u = rnd();
    let v = rnd();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const t = lo * 6;
    xz[n * 2] = tris[t] + u * (tris[t + 2] - tris[t]) + v * (tris[t + 4] - tris[t]);
    xz[n * 2 + 1] = tris[t + 1] + u * (tris[t + 3] - tris[t + 1]) + v * (tris[t + 5] - tris[t + 1]);
    kraj[n] = owner[lo];
  }
  return { xz, kraj, count };
}

// ------------------------------------------------------------------ trasy aukcji (z serwera)

export function parseMapaAukcji(text: string | undefined): MapaAukcji {
  try {
    const m = JSON.parse(text || '') as MapaAukcji;
    if (m && Array.isArray(m.trasy)) return m;
  } catch {
    /* brak danych – sama mapa */
  }
  return { tryb: 'brak', trasy: [] };
}
