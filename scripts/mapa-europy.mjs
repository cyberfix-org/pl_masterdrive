#!/usr/bin/env node
// Generuje src/scripts/hero/europa.json – kontury Europy dla hero (npm run mapa).
//
// Źródło: Natural Earth 1:50m (domena publiczna) z paczki world-atlas. Projekcja: azymutalna
// równopolowa Lamberta ze środkiem 10°E 52°N (jak EPSG:3035, mapy Eurostatu). Wynik jest w
// jednostkach sceny: x na wschód, z na południe, środek projekcji w (0, 0), szerokość Europy ≈ 10.
// Liczby są skwantowane (×Q) i kodowane różnicowo, żeby plik był mały – dekoduje je geo.ts.

import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { geoAzimuthalEqualArea, geoGraticule, geoArea } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import { presimplify, simplify, sphericalTriangleArea } from 'topojson-simplify';

const require = createRequire(import.meta.url);
const OUT = fileURLToPath(new URL('../src/scripts/hero/europa.json', import.meta.url));
const Q = 250;
const WIDTH = 10; // szerokość prostokąta 12°W–42°E w jednostkach sceny
const CENTER = [10, 52];

// Kraje europejskie (numer ISO 3166-1 → kod, polska nazwa). Pozostałe lądy w kadrze (Afryka,
// Bliski Wschód, Kaukaz) też są na mapie, ale przygaszone i bez podpowiedzi po najechaniu.
const EUROPA = {
  8: ['AL', 'Albania'], 20: ['AD', 'Andora'], 40: ['AT', 'Austria'], 56: ['BE', 'Belgia'],
  70: ['BA', 'Bośnia i Hercegowina'], 100: ['BG', 'Bułgaria'], 112: ['BY', 'Białoruś'],
  191: ['HR', 'Chorwacja'], 196: ['CY', 'Cypr'], 203: ['CZ', 'Czechy'], 208: ['DK', 'Dania'],
  233: ['EE', 'Estonia'], 234: ['FO', 'Wyspy Owcze'], 246: ['FI', 'Finlandia'], 248: ['AX', 'Wyspy Alandzkie'],
  250: ['FR', 'Francja'], 276: ['DE', 'Niemcy'], 292: ['GI', 'Gibraltar'], 300: ['GR', 'Grecja'],
  336: ['VA', 'Watykan'], 348: ['HU', 'Węgry'], 352: ['IS', 'Islandia'], 372: ['IE', 'Irlandia'],
  380: ['IT', 'Włochy'], 428: ['LV', 'Łotwa'], 438: ['LI', 'Liechtenstein'], 440: ['LT', 'Litwa'],
  442: ['LU', 'Luksemburg'], 470: ['MT', 'Malta'], 492: ['MC', 'Monako'], 498: ['MD', 'Mołdawia'],
  499: ['ME', 'Czarnogóra'], 528: ['NL', 'Holandia'], 578: ['NO', 'Norwegia'], 616: ['PL', 'Polska'],
  620: ['PT', 'Portugalia'], 642: ['RO', 'Rumunia'], 643: ['RU', 'Rosja'], 674: ['SM', 'San Marino'],
  688: ['RS', 'Serbia'], 703: ['SK', 'Słowacja'], 705: ['SI', 'Słowenia'], 724: ['ES', 'Hiszpania'],
  752: ['SE', 'Szwecja'], 756: ['CH', 'Szwajcaria'], 792: ['TR', 'Turcja'], 804: ['UA', 'Ukraina'],
  807: ['MK', 'Macedonia Północna'], 826: ['GB', 'Wielka Brytania'], 831: ['GG', 'Guernsey'],
  832: ['JE', 'Jersey'], 833: ['IM', 'Wyspa Man'],
};
const PO_NAZWIE = { Kosovo: ['XK', 'Kosowo'], 'N. Cyprus': ['CY', 'Cypr'] };

const topo = JSON.parse(await readFile(require.resolve('world-atlas/countries-50m.json'), 'utf8'));
// Upraszczanie z zachowaniem topologii (wspólne granice upraszczają się raz, bez szczelin):
// linie brzegów i granic dokładniej, ląd (pył i trafianie kursorem) dużo grubiej.
const pre = presimplify(topo, sphericalTriangleArea);
const W_LINIE = Number(process.env.W_LINIE || 3e-7);
const W_LAD = Number(process.env.W_LAD || 1.5e-6);
const simple = simplify(pre, W_LINIE);
const coarse = simplify(pre, W_LAD);

// Prostokąt Europy dopasowany do szerokości WIDTH, potem przesunięty tak, by środek projekcji był w (0, 0).
const projection = geoAzimuthalEqualArea().rotate([-CENTER[0], -CENTER[1]]).clipAngle(100);
const frame = {
  type: 'MultiPoint',
  coordinates: [-12, -5, 5, 15, 25, 35, 42].flatMap((lon) => [[lon, 34], [lon, 71.5]]).concat([[-12, 52], [42, 52]]),
};
projection.fitWidth(WIDTH, frame);
const [cx, cy] = projection(CENTER);
projection.translate([projection.translate()[0] - cx, projection.translate()[1] - cy]);
// [x0,y0,x1,y1] prostokąta Europy w jednostkach sceny – zapas wokół, bo kamera patrzy pod kątem
const [[fx0, fy0], [fx1, fy1]] = (() => {
  const pts = frame.coordinates.map((p) => projection(p));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
})();
const fw = fx1 - fx0;
const fh = fy1 - fy0;
const clip = [[fx0 - fw * 0.32, fy0 - fh * 0.3], [fx1 + fw * 0.32, fy1 + fh * 0.32]];
projection.clipExtent(clip);

/** Rzutuje geometrię GeoJSON i zbiera pierścienie (wielokąty) albo linie (łamane). */
function project(geometry) {
  const out = [];
  let cur = null;
  const sink = {
    point(x, y) { cur.push(x, y); },
    lineStart() { cur = []; },
    lineEnd() { if (cur.length >= 4) out.push(cur); cur = null; },
    polygonStart() {},
    polygonEnd() {},
    sphere() {},
  };
  const stream = projection.stream(sink);
  const g = geometry.type === 'Feature' ? geometry.geometry : geometry;
  const feed = (geom) => {
    // d3-geo przyjmuje obiekty GeoJSON przez geoStream – użyj go przez proste opakowanie
    geoStreamLite(geom, stream);
  };
  feed(g);
  return out;
}

// Minimalny geoStream (bez zależności od wewnętrznych modułów d3): wielokąty i linie.
function geoStreamLite(g, stream) {
  const line = (coords, closed) => {
    const n = coords.length - (closed ? 1 : 0);
    stream.lineStart();
    for (let i = 0; i < n; i++) stream.point(coords[i][0], coords[i][1]);
    stream.lineEnd();
  };
  const polygon = (rings) => {
    stream.polygonStart();
    for (const r of rings) line(r, true);
    stream.polygonEnd();
  };
  switch (g.type) {
    case 'Polygon': polygon(g.coordinates); break;
    case 'MultiPolygon': for (const p of g.coordinates) polygon(p); break;
    case 'LineString': line(g.coordinates, false); break;
    case 'MultiLineString': for (const l of g.coordinates) line(l, false); break;
    case 'GeometryCollection': for (const x of g.geometries) geoStreamLite(x, stream); break;
    default: break;
  }
}

const ringArea = (r) => {
  let a = 0;
  for (let i = 0, n = r.length; i < n; i += 2) {
    const j = (i + 2) % n;
    a += r[i] * r[j + 1] - r[j] * r[i + 1];
  }
  return a / 2;
};

/** Kwantyzacja + kodowanie różnicowe: [x0, y0, dx1, dy1, …] w całkowitych jednostkach 1/Q. */
function encode(flat) {
  const out = [];
  let px = 0, py = 0;
  for (let i = 0; i < flat.length; i += 2) {
    const x = Math.round(flat[i] * Q);
    const y = Math.round(flat[i + 1] * Q);
    if (i > 0 && x === px && y === py) continue;
    out.push(x - px, y - py);
    px = x;
    py = y;
  }
  return out;
}

const MIN_RING = 0.0009; // pomijamy wysepki mniejsze niż ~0.03×0.03 j. (≈ 130 km²)
const countries = feature(coarse, coarse.objects.countries).features;
const byCode = new Map();
const other = { k: '', n: '', e: 0, r: [] };
for (const f of countries) {
  const id = Number.parseInt(f.id, 10);
  const meta = EUROPA[id] ?? PO_NAZWIE[f.properties?.name];
  const rings = project(f).filter((r) => Math.abs(ringArea(r)) >= MIN_RING);
  if (!rings.length) continue;
  if (!meta) {
    other.r.push(...rings);
    continue;
  }
  const [k, n] = meta;
  const entry = byCode.get(k) ?? { k, n, e: 1, r: [] };
  entry.r.push(...rings);
  byCode.set(k, entry);
}

const kraje = [...byCode.values()].sort((a, b) => a.k.localeCompare(b.k));
if (other.r.length) kraje.push(other);

// pętle brzegu mniejsze niż MIN_LOOP (wysepki, szkiery) pomijamy – na tej skali to szum
const MIN_LOOP = Number(process.env.MIN_LOOP || 0.05);
const extent = (l) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < l.length; i += 2) {
    x0 = Math.min(x0, l[i]); x1 = Math.max(x1, l[i]);
    y0 = Math.min(y0, l[i + 1]); y1 = Math.max(y1, l[i + 1]);
  }
  return Math.max(x1 - x0, y1 - y0);
};
const lines = (geom) => project(geom).filter((l) => extent(l) >= MIN_LOOP).map(encode).filter((l) => l.length >= 4);
const brzeg = lines(mesh(simple, simple.objects.countries, (a, b) => a === b));
const granice = lines(mesh(simple, simple.objects.countries, (a, b) => a !== b));
const siatka = lines(geoGraticule().step([5, 5]).extentMajor([[-60, 20], [80, 85]])());

const data = {
  zrodlo: 'Natural Earth 1:50m (domena publiczna) przez world-atlas 2.0.2; npm run mapa',
  q: Q,
  k: projection.scale(),
  srodek: CENTER,
  ramka: [fx0, fy0, fx1, fy1].map((v) => Math.round(v * Q)),
  kraje: kraje.map((c) => ({ k: c.k, n: c.n, e: c.e, r: c.r.map(encode) })),
  brzeg,
  granice,
  siatka,
};

await writeFile(OUT, JSON.stringify(data));
const size = JSON.stringify(data).length;
const pts = (arr) => arr.reduce((s, l) => s + l.length / 2, 0);
console.log(
  `europa.json: ${(size / 1024).toFixed(0)} KB · ${kraje.length} grup lądu · ` +
    `${kraje.reduce((s, c) => s + pts(c.r.map(encode)), 0)} pkt lądu · brzeg ${pts(brzeg)} · granice ${pts(granice)} · siatka ${pts(siatka)}`,
);

// kontrola: Warszawa musi trafić do wnętrza Polski, a obszar Polski ~312 tys. km²
const pl = countries.find((f) => Number.parseInt(f.id, 10) === 616);
console.log(`Polska: ${Math.round((geoArea(pl) * 6371 ** 2) / 1000)} tys. km² (powinno być ~312)`);
console.log('Warszawa →', projection([21.0122, 52.2297]).map((v) => v.toFixed(3)).join(', '), '· skala k =', projection.scale().toFixed(4));
