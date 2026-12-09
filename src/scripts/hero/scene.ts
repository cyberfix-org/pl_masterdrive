import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  LineSegments,
  Mesh,
  OneFactor,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Points,
  QuadraticBezierCurve3,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import { forma, zaIle } from '../../lib/format';
import { krajW, mapa, projekcja, pyl, WARSZAWA, type MapaAukcji, type Trasa } from './geo';

/**
 * Hero: Europa ze złotego pyłu. Mapa składa się od Warszawy na zewnątrz, z regionów, w których trwają
 * aukcje, wylatują świetliste łuki z kometami do Warszawy (czerwone – aukcje kończące się w ciągu doby).
 * Kursor podnosi i podświetla kraj, podpowiedź pokazuje liczbę aut; przewijanie wjeżdża kamerą nad Polskę.
 */

// ------------------------------------------------------------------ shadery

// Wspólne: światło jako piksel premultiplied (alfa = najjaśniejszy kanał, więc rgb <= alfa – inaczej
// Safari nie rysuje nic), winieta w układzie mapy i wygaszanie przy przewijaniu.
const COMMON = /* glsl */ `
uniform vec2 uWarsaw;
uniform vec4 uVig;
uniform float uFade;
vec4 glow(vec3 c) { return vec4(c, max(c.r, max(c.g, c.b))); }
float vignette(vec2 p) {
  vec2 q = (p - uVig.xy) / uVig.zw;
  return 1.0 - smoothstep(0.55, 1.0, length(q));
}`;

const DUST_VERT = /* glsl */ `
${COMMON}
attribute vec3 aRand;
attribute float aKraj;
attribute float aRodzaj;
uniform float uTime;
uniform float uIntro;
uniform float uPixelRatio;
uniform float uSize;
uniform vec2 uHover;      // indeks kraju, siła
uniform vec2 uHoverPrev;  // poprzedni kraj (gaśnie)
uniform vec3 uMouse;      // x, z, siła
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec3 p = position;
  float dW = distance(p.xz, uWarsaw);
  float delay = dW * 0.16 + aRand.x * 0.35;
  float e = clamp((uIntro - delay) / 1.1, 0.0, 1.0);
  e = 1.0 - pow(1.0 - e, 3.0);
  vec3 from = p + vec3((aRand.y - 0.5) * 0.7, 0.5 + aRand.z * 1.9, (aRand.x - 0.5) * 0.7);
  p = mix(from, p, e);

  float hov = (abs(aKraj - uHover.x) < 0.5 ? uHover.y : 0.0) + (abs(aKraj - uHoverPrev.x) < 0.5 ? uHoverPrev.y : 0.0);
  float md = distance(position.xz, uMouse.xy);
  float lamp = exp(-md * md * 2.6) * uMouse.z;
  p.y += hov * (0.035 + 0.05 * aRand.z) + lamp * 0.03 * aRand.y;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  vec3 gold = vec3(0.79, 0.66, 0.43);
  vec3 champ = vec3(0.93, 0.83, 0.63);
  float pl = step(0.5, aRodzaj) * (1.0 - step(1.5, aRodzaj));
  float other = step(1.5, aRodzaj);
  vec3 col = mix(mix(gold, champ, aRand.y * 0.55), champ * 1.2, pl);
  col = mix(col, vec3(0.5, 0.48, 0.45), other);
  float tw = 0.7 + 0.3 * sin(uTime * (0.5 + aRand.z * 1.5) + aRand.x * 6.283);
  float a = mix(mix(0.68, 1.0, pl), 0.24, other) * tw;
  a *= 1.0 + hov * 1.5 + lamp * 1.1;
  a *= e * vignette(position.xz) * uFade;
  vColor = col;
  vAlpha = a;
  float size = uSize * (0.55 + aRand.z * 0.8) * (1.0 + pl * 0.25 + hov * 0.3);
  gl_PointSize = size * uPixelRatio / -mv.z;
}`;

const DUST_FRAG = /* glsl */ `
${COMMON}
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a = a * a * vAlpha;
  if (a < 0.003) discard;
  gl_FragColor = glow(vColor * a);
}`;

const LINE_VERT = /* glsl */ `
${COMMON}
attribute float aKind;   // 0 brzeg, 1 granica, 2 siatka
uniform float uReveal;
varying vec3 vColor;
void main() {
  float dW = distance(position.xz, uWarsaw);
  float rev = smoothstep(uReveal, uReveal - 1.2, dW);
  float near = 1.0 + 0.9 * exp(-dW * dW * 0.9);
  float a = aKind < 0.5 ? 0.26 : (aKind < 1.5 ? 0.13 : 0.05);
  a *= rev * vignette(position.xz) * uFade * (aKind < 1.5 ? near : 1.0);
  vColor = (aKind < 1.5 ? vec3(0.95, 0.85, 0.66) : vec3(0.72, 0.74, 0.78)) * a;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const LINE_FRAG = /* glsl */ `
${COMMON}
varying vec3 vColor;
void main() { gl_FragColor = glow(vColor); }`;

const GROUND_VERT = /* glsl */ `
varying vec3 vPos;
void main() {
  vPos = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}`;

const GROUND_FRAG = /* glsl */ `
${COMMON}
uniform float uIntro;
varying vec3 vPos;
void main() {
  float d = distance(vPos.xz, uWarsaw);
  float pool = exp(-d * d * 0.32) * 0.075 + exp(-d * d * 3.0) * 0.05;
  float on = smoothstep(0.0, 2.0, uIntro);
  gl_FragColor = glow(vec3(0.9, 0.76, 0.52) * pool * on * uFade);
}`;

// Łuki jako wstęgi o stałej szerokości w pikselach (linie WebGL mają zawsze 1 px).
const ARC_VERT = /* glsl */ `
${COMMON}
attribute vec3 aPrev;
attribute vec3 aNext;
attribute float aSide;
attribute float aT;
attribute vec4 aArc;    // faza, prędkość, „gorąco” (0–1), opóźnienie startu [s]
attribute vec3 aMeta;   // szerokość, liczba komet, rodzaj (0 łuk, 1 promień nad Warszawą)
uniform vec2 uRes;
uniform float uLine;
uniform float uIntro;
varying float vT;
varying float vSide;
varying float vDraw;
varying vec4 vArc;
varying vec3 vMeta;
void main() {
  mat4 pmv = projectionMatrix * modelViewMatrix;
  vec4 c = pmv * vec4(position, 1.0);
  vec4 p = pmv * vec4(aPrev, 1.0);
  vec4 n = pmv * vec4(aNext, 1.0);
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  vec2 dir = (n.xy / n.w - p.xy / p.w) * asp;
  float len = length(dir);
  dir = len > 1e-6 ? dir / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x) / asp;
  c.xy += nrm * aSide * (uLine * aMeta.x / uRes.y) * c.w;
  gl_Position = c;
  vT = aT;
  vSide = aSide;
  vArc = aArc;
  vMeta = aMeta;
  float k = clamp((uIntro - aArc.w) / 1.3, 0.0, 1.0);
  vDraw = 1.0 - pow(1.0 - k, 3.0);
}`;

const ARC_FRAG = /* glsl */ `
${COMMON}
uniform float uTime;
uniform float uDim;
varying float vT;
varying float vSide;
varying float vDraw;
varying vec4 vArc;
varying vec3 vMeta;
void main() {
  if (vDraw <= 0.0 || vT > vDraw) discard;
  float halo = exp(-vSide * vSide * 3.2);
  float core = exp(-vSide * vSide * 26.0);
  float comets = max(vMeta.y, 1.0);
  float h = fract(uTime * vArc.y + vArc.x);
  float d = fract((h - vT) * comets) / comets;     // odległość za głową komety
  float tail = exp(-d * 8.0 * comets);
  float head = exp(-d * 70.0);
  float tip = vDraw < 1.0 ? exp(-(vDraw - vT) * 28.0) : 0.0;
  float flow = vDraw >= 1.0 ? 1.0 : 0.0;
  vec3 col = mix(vec3(0.96, 0.81, 0.55), vec3(1.0, 0.4, 0.29), vArc.z);
  float b = (0.13 + 0.05 * vArc.z) * halo + (tail * 0.75 + head * 1.6) * core * flow * uDim + tip * 1.5 * core;
  if (vMeta.z > 0.5) {
    b *= pow(1.0 - vT, 1.6);                         // promień gaśnie ku górze
  } else {
    b *= smoothstep(0.0, 0.03, vT);                  // łuk wyrasta z ziemi
  }
  gl_FragColor = glow(col * b * uFade);
}`;

// Pulsujące kręgi na ziemi: regiony aukcji i Warszawa.
const RING_VERT = /* glsl */ `
${COMMON}
attribute vec3 aCenter;
attribute vec2 aCorner;
attribute vec4 aParam;  // rozmiar, prędkość, gorąco, rodzaj (1 = Warszawa)
attribute float aDelay;
uniform float uIntro;
varying vec2 vCorner;
varying vec4 vParam;
varying float vOn;
void main() {
  vCorner = aCorner;
  vParam = aParam;
  vOn = smoothstep(aDelay, aDelay + 0.8, uIntro);
  vec3 p = aCenter + vec3(aCorner.x, 0.0, aCorner.y) * aParam.x * (0.6 + 0.4 * vOn);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const RING_FRAG = /* glsl */ `
${COMMON}
uniform float uTime;
varying vec2 vCorner;
varying vec4 vParam;
varying float vOn;
void main() {
  float r = length(vCorner);
  if (r > 1.0 || vOn <= 0.0) discard;
  float rings = 0.0;
  for (int k = 0; k < 3; k++) {
    float ph = fract(uTime * vParam.y + float(k) / 3.0);
    rings += exp(-pow((r - ph) * 15.0, 2.0)) * pow(1.0 - ph, 1.6);
  }
  float dotc = exp(-r * r * 90.0) * mix(1.5, 0.9, step(0.5, vParam.w)) + exp(-r * r * 14.0) * 0.16;
  vec3 col = mix(vec3(0.96, 0.81, 0.55), vec3(1.0, 0.4, 0.29), vParam.z);
  col = mix(col, vec3(1.0, 0.9, 0.72), step(0.5, vParam.w));
  gl_FragColor = glow(col * (rings * 0.5 + dotc) * vOn * uFade);
}`;

// ------------------------------------------------------------------ geometrie

const glowBlend = {
  transparent: true,
  side: DoubleSide, // wstęgi i kręgi mają trójkąty w obu orientacjach
  depthWrite: false,
  depthTest: false,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneFactor,
  blendSrcAlpha: OneFactor,
  blendDstAlpha: OneFactor,
} as const;

function linesGeometry(groups: { lines: Float32Array[]; kind: number }[]): BufferGeometry {
  let segs = 0;
  for (const g of groups) for (const l of g.lines) segs += l.length / 2 - 1;
  const pos = new Float32Array(segs * 6);
  const kind = new Float32Array(segs * 2);
  let o = 0;
  for (const g of groups) {
    for (const l of g.lines) {
      for (let i = 0; i + 3 < l.length; i += 2) {
        pos.set([l[i], 0, l[i + 1], l[i + 2], 0, l[i + 3]], o * 6);
        kind[o * 2] = g.kind;
        kind[o * 2 + 1] = g.kind;
        o++;
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('aKind', new BufferAttribute(kind, 1));
  return geo;
}

interface Wstega {
  pts: Vector3[];
  arc: [number, number, number, number];
  meta: [number, number, number];
}

function ribbonGeometry(items: Wstega[]): BufferGeometry {
  const pos: number[] = [];
  const prev: number[] = [];
  const next: number[] = [];
  const side: number[] = [];
  const tt: number[] = [];
  const arc: number[] = [];
  const meta: number[] = [];
  const index: number[] = [];
  let base = 0;
  for (const it of items) {
    const n = it.pts.length;
    for (let i = 0; i < n; i++) {
      const p = it.pts[i];
      const pp = it.pts[Math.max(0, i - 1)];
      const nn = it.pts[Math.min(n - 1, i + 1)];
      for (const s of [-1, 1]) {
        pos.push(p.x, p.y, p.z);
        prev.push(pp.x, pp.y, pp.z);
        next.push(nn.x, nn.y, nn.z);
        side.push(s);
        tt.push(i / (n - 1));
        arc.push(...it.arc);
        meta.push(...it.meta);
      }
      if (i < n - 1) {
        const a = base + i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    base += n * 2;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('aPrev', new BufferAttribute(new Float32Array(prev), 3));
  geo.setAttribute('aNext', new BufferAttribute(new Float32Array(next), 3));
  geo.setAttribute('aSide', new BufferAttribute(new Float32Array(side), 1));
  geo.setAttribute('aT', new BufferAttribute(new Float32Array(tt), 1));
  geo.setAttribute('aArc', new BufferAttribute(new Float32Array(arc), 4));
  geo.setAttribute('aMeta', new BufferAttribute(new Float32Array(meta), 3));
  geo.setIndex(index);
  return geo;
}

interface Krag {
  x: number;
  z: number;
  size: number;
  speed: number;
  heat: number;
  home: boolean;
  delay: number;
}

function ringsGeometry(items: Krag[]): BufferGeometry {
  const center: number[] = [];
  const corner: number[] = [];
  const param: number[] = [];
  const delay: number[] = [];
  const index: number[] = [];
  items.forEach((it, i) => {
    for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      center.push(it.x, 0.002, it.z);
      corner.push(cx, cz);
      param.push(it.size, it.speed, it.heat, it.home ? 1 : 0);
      delay.push(it.delay);
    }
    const b = i * 4;
    index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const geo = new BufferGeometry();
  // position jest wymagane przez three (liczba wierzchołków) – właściwą pozycję liczy shader
  geo.setAttribute('position', new BufferAttribute(new Float32Array(center), 3));
  geo.setAttribute('aCenter', new BufferAttribute(new Float32Array(center), 3));
  geo.setAttribute('aCorner', new BufferAttribute(new Float32Array(corner), 2));
  geo.setAttribute('aParam', new BufferAttribute(new Float32Array(param), 4));
  geo.setAttribute('aDelay', new BufferAttribute(new Float32Array(delay), 1));
  geo.setIndex(index);
  return geo;
}

// ------------------------------------------------------------------ dane o krajach

interface PoKraju {
  k: string;
  a: number;
  e: string | null;
  regiony: { r: string; a: number }[];
  /** trasa z największą liczbą aut – tam stoi podpis */
  glowna: Trasa;
}

function grupujPoKraju(trasy: Trasa[]): Map<string, PoKraju> {
  const out = new Map<string, PoKraju>();
  for (const t of trasy) {
    const g = out.get(t.k) ?? { k: t.k, a: 0, e: null, regiony: [], glowna: t };
    g.a += t.a;
    if (t.e && (!g.e || t.e < g.e)) g.e = t.e;
    if (t.r) g.regiony.push({ r: t.r, a: t.a });
    if (t.a > g.glowna.a) g.glowna = t;
    out.set(t.k, g);
  }
  for (const g of out.values()) g.regiony.sort((x, y) => y.a - x.a);
  return out;
}

const aut = (n: number) => `${n} ${forma(n, 'auto', 'auta', 'aut')}`;

// ------------------------------------------------------------------ scena

export interface HeroHandle {
  dispose(): void;
}

export async function startHero(host: HTMLElement, dane: MapaAukcji): Promise<HeroHandle> {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const m = mapa();
  const [wx, wz] = WARSZAWA;

  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 200);

  const [fx0, fz0, fx1, fz1] = m.ramka;
  const common = {
    uWarsaw: { value: new Vector2(wx, wz) },
    uVig: { value: new Vector4((fx0 + fx1) / 2 + 0.4, (fz0 + fz1) / 2 + 0.2, (fx1 - fx0) * 0.62, (fz1 - fz0) * 0.66) },
    uFade: { value: 1 },
  };
  const uTime = { value: 0 };
  const uIntro = { value: reduced ? 99 : 0 };

  // ---- pył lądów
  const dust = pyl(small ? 24000 : 56000);
  const dustPos = new Float32Array(dust.count * 3);
  const dustRand = new Float32Array(dust.count * 3);
  const dustKraj = new Float32Array(dust.count);
  const dustRodzaj = new Float32Array(dust.count);
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < dust.count; i++) {
    dustPos[i * 3] = dust.xz[i * 2];
    dustPos[i * 3 + 2] = dust.xz[i * 2 + 1];
    dustRand.set([rnd(), rnd(), rnd()], i * 3);
    const c = m.kraje[dust.kraj[i]];
    dustKraj[i] = dust.kraj[i];
    dustRodzaj[i] = c.k === 'PL' ? 1 : c.europa ? 0 : 2;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute('position', new BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aRand', new BufferAttribute(dustRand, 3));
  dustGeo.setAttribute('aKraj', new BufferAttribute(dustKraj, 1));
  dustGeo.setAttribute('aRodzaj', new BufferAttribute(dustRodzaj, 1));
  const dustUniforms = {
    ...common,
    uTime,
    uIntro,
    uPixelRatio: { value: dpr },
    uSize: { value: small ? 28 : 25 },
    uHover: { value: new Vector2(-1, 0) },
    uHoverPrev: { value: new Vector2(-1, 0) },
    uMouse: { value: new Vector3(99, 99, 0) },
  };
  const dustMat = new ShaderMaterial({ uniforms: dustUniforms, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, ...glowBlend });
  const dustPts = new Points(dustGeo, dustMat);
  dustPts.frustumCulled = false;
  dustPts.renderOrder = 2;

  // ---- linie: brzegi, granice, siatka
  const lineGeo = linesGeometry([
    { lines: m.siatka, kind: 2 },
    { lines: m.granice, kind: 1 },
    { lines: m.brzeg, kind: 0 },
  ]);
  const lineUniforms = { ...common, uReveal: { value: reduced ? 99 : 0 } };
  const lineMat = new ShaderMaterial({ uniforms: lineUniforms, vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, ...glowBlend });
  const lines = new LineSegments(lineGeo, lineMat);
  lines.frustumCulled = false;
  lines.renderOrder = 1;

  // ---- poświata wokół Polski
  const ground = new Mesh(
    new PlaneGeometry(30, 30),
    new ShaderMaterial({ uniforms: { ...common, uIntro }, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, ...glowBlend }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.renderOrder = 0;

  // ---- trasy aukcji
  const teraz = dane.tryb === 'teraz';
  const now = Date.now();
  const heatOf = (t: Trasa) => {
    if (!t.e) return 0;
    const h = (Date.parse(t.e) - now) / 3.6e6;
    return h <= 24 ? 1 : h <= 72 ? 0.35 : 0;
  };
  const wstegi: Wstega[] = [];
  const kregi: Krag[] = [{ x: wx, z: wz, size: 0.62, speed: 0.33, heat: 0, home: true, delay: 0.25 }];
  const W = new Vector3(wx, 0, wz);
  dane.trasy.forEach((t, i) => {
    const [ox, oz] = projekcja(t.ll[0], t.ll[1]);
    const O = new Vector3(ox, 0, oz);
    const dist = O.distanceTo(W);
    if (dist < 0.08) return; // aukcja w okolicy Warszawy – bez łuku
    const mid = O.clone().add(W).multiplyScalar(0.5);
    mid.y = (0.14 + dist * 0.4) * 2; // wierzchołek krzywej kwadratowej = połowa punktu kontrolnego
    const pts = new QuadraticBezierCurve3(O, mid, W).getPoints(72);
    const heat = heatOf(t);
    const delay = 1.35 + i * 0.13;
    const speed = (teraz ? 1 / (3.6 + dist * 0.35) : 1 / 6.5) * (1 + heat * 0.6);
    const width = 1 + Math.min(1, Math.log10(Math.max(1, t.a)) / 1.6);
    wstegi.push({ pts, arc: [((i * 0.37) % 1), speed, heat, delay], meta: [width, t.a >= 12 ? 2 : 1, 0] });
    kregi.push({ x: ox, z: oz, size: 0.11 + 0.035 * Math.log2(t.a + 1), speed: 0.45 + heat * 0.4, heat, home: false, delay: delay - 0.2 });
  });
  // promień nad Warszawą
  wstegi.push({
    pts: Array.from({ length: 24 }, (_, i) => new Vector3(wx, (i / 23) * 1.15, wz)),
    arc: [0, 0.22, 0, 0.6],
    meta: [1.5, 1, 1],
  });
  const arcUniforms = {
    ...common,
    uTime,
    uIntro,
    uRes: { value: new Vector2(1, 1) },
    uLine: { value: 7 * dpr },
    uDim: { value: teraz ? 1 : 0.55 },
  };
  const arcMat = new ShaderMaterial({ uniforms: arcUniforms, vertexShader: ARC_VERT, fragmentShader: ARC_FRAG, ...glowBlend });
  const arcs = new Mesh(ribbonGeometry(wstegi), arcMat);
  arcs.frustumCulled = false;
  arcs.renderOrder = 3;

  const ringMat = new ShaderMaterial({ uniforms: { ...common, uTime, uIntro }, vertexShader: RING_VERT, fragmentShader: RING_FRAG, ...glowBlend });
  const rings = new Mesh(ringsGeometry(kregi), ringMat);
  rings.frustumCulled = false;
  rings.renderOrder = 4;

  scene.add(ground, lines, dustPts, arcs, rings);

  // ---- podpisy krajów i podpowiedź (HTML nad płótnem)
  const poKraju = grupujPoKraju(dane.trasy);
  const overlay = document.createElement('div');
  overlay.className = 'map-ui';
  host.appendChild(overlay);
  const label = (cls: string, name: string, extra: string, x: number, z: number, delay: number) => {
    const el = document.createElement('div');
    // kraje na zachód od Warszawy podpisujemy z lewej – łuki biegną na wschód, więc tam jest pusto
    el.className = `map-label ${cls}${x < wx - 0.25 ? ' map-label--l' : ''}`;
    const inner = document.createElement('span');
    inner.className = 'map-label__in';
    const n = document.createElement('span');
    n.className = 'map-label__n';
    n.textContent = name;
    inner.append(n);
    if (extra) {
      const a = document.createElement('span');
      a.className = 'map-label__a';
      a.textContent = extra;
      inner.append(a);
    }
    el.append(inner);
    overlay.append(el);
    const left = x < wx - 0.25;
    return { el, inner, left, width: 0, pos: new Vector3(x, 0.02, z), delay, shown: false };
  };
  const labels = [label('map-label--home', 'Warszawa', 'odbiór', wx, wz, 0.9)];
  [...poKraju.values()]
    .sort((a, b) => b.a - a.a)
    .slice(0, small ? 3 : 6)
    .forEach((g) => {
      const c = m.kraje.find((k) => k.k === g.k);
      if (!c || g.k === 'PL') return;
      const [x, z] = projekcja(g.glowna.ll[0], g.glowna.ll[1]);
      const i = dane.trasy.indexOf(g.glowna);
      // liczba przy podpisie tylko dla trwających aukcji (inaczej myliłaby się z „0 aut na aukcjach”)
      labels.push(label('', c.n, teraz ? String(g.a) : '', x, z, 2.4 + i * 0.13));
    });

  const tip = document.createElement('div');
  tip.className = 'map-tip';
  const tipTitle = document.createElement('strong');
  const tipLine = document.createElement('span');
  const tipMore = document.createElement('small');
  tip.append(tipTitle, tipLine, tipMore);
  overlay.append(tip);
  const opisz = (i: number) => {
    const c = m.kraje[i];
    const g = poKraju.get(c.k);
    tipTitle.textContent = c.n;
    if (c.k === 'PL') tipLine.textContent = g ? `Tu odbierasz kluczyki · ${aut(g.a)} na aukcjach` : 'Tu odbierasz kluczyki';
    else if (g && teraz) tipLine.textContent = `${aut(g.a)} na aukcjach${g.e ? ` · koniec ${zaIle(new Date(g.e))}` : ''}`;
    else if (g) tipLine.textContent = `${aut(g.a)} w ostatnich 30 dniach`;
    else tipLine.textContent = teraz ? 'Teraz bez aukcji' : 'Licytujemy na zlecenie';
    tipMore.textContent = g ? g.regiony.slice(0, 3).map((r) => `${r.r} ${r.a}`).join(' · ') : '';
    tip.classList.toggle('is-hot', !!g && teraz);
  };

  // ---- kadr
  const view = { w: 1, h: 1, wide: true, radius: 12, target: new Vector3() };
  const baseTarget = new Vector3(0.6, 0, -0.4);
  function resize() {
    const w = host.clientWidth || innerWidth;
    const h = host.clientHeight || innerHeight;
    view.w = w;
    view.h = h;
    view.wide = w >= 900;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const hfov = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    // na szerokim ekranie Europa zajmuje prawą część kadru (tekst po lewej), na wąskim – dół
    view.radius = view.wide ? Math.max(8.5, 5.0 / Math.tan(hfov / 2)) : Math.max(9, 3.3 / Math.tan(hfov / 2));
    const sx = view.wide ? w * 0.19 : 0;
    const sy = view.wide ? -h * 0.03 : -h * 0.17;
    camera.setViewOffset(w, h, -sx, -sy, w, h);
    camera.updateProjectionMatrix();
    renderer.getDrawingBufferSize(arcUniforms.uRes.value);
  }
  resize();
  const ro = new ResizeObserver(() => {
    resize();
    if (reduced) frame();
  });
  ro.observe(host);

  const clock = (() => {
    const start = performance.now();
    let last = start;
    return {
      delta() {
        const t = performance.now();
        const d = (t - last) / 1000;
        last = t;
        return d;
      },
      elapsed: () => (performance.now() - start) / 1000,
    };
  })();

  // ---- kursor
  const pointer = new Vector2(0, 0);
  const smooth = new Vector2(0, 0);
  const pointerPx = { x: 0, y: 0, inside: false, moved: false };
  let lastMove = -10;
  const onPointer = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    pointerPx.x = e.clientX - r.left;
    pointerPx.y = e.clientY - r.top;
    const target = e.target as Element | null;
    pointerPx.inside =
      fine &&
      e.pointerType !== 'touch' &&
      pointerPx.y >= 0 &&
      pointerPx.y <= r.height &&
      !target?.closest('a, button, h1, p, dl, header, input, select, label, .hero__cta');
    pointerPx.moved = true;
    lastMove = clock.elapsed();
    if (reduced) frame();
  };
  addEventListener('pointermove', onPointer, { passive: true });

  // ---- przewijanie
  let scroll = 0;
  const onScroll = () => {
    const r = host.getBoundingClientRect();
    scroll = Math.min(1, Math.max(0, -r.top / (r.height * 0.9)));
    pointerPx.inside = false; // kursor stoi, a strona jedzie – podpowiedź byłaby nieaktualna
  };
  if (!reduced) {
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ---- pętla
  let visible = true;
  let running = !document.hidden;
  const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting), { threshold: 0 });
  io.observe(host);
  const onVis = () => {
    running = !document.hidden;
    if (running) clock.delta();
  };
  document.addEventListener('visibilitychange', onVis);

  const raycaster = new Raycaster();
  const groundPlane = new Plane(new Vector3(0, 1, 0), 0);
  const hit = new Vector3();
  const tmp = new Vector3();
  let hovered = -1;
  let scrollS = 0;
  let frames = 0;
  let fpsT = 0;
  let downgraded = false;
  const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function frame() {
    const dt = Math.min(clock.delta(), 0.1);
    const t = clock.elapsed();
    if (!reduced) {
      uIntro.value += dt;
      uTime.value = t;
      lineUniforms.uReveal.value = Math.max(0, (uIntro.value - 0.15) * 4.2);
    }
    const intro = reduced ? 1 : easeOut(uIntro.value / 3.6);

    // przewijanie: kamera zjeżdża nad Warszawę, potem wszystko gaśnie
    scrollS += (scroll - scrollS) * (reduced ? 1 : 0.1);
    const s = easeInOut(scrollS);
    common.uFade.value = 1 - Math.min(1, Math.max(0, (scrollS - 0.5) / 0.45));

    // kamera
    smooth.lerp(pointer, reduced ? 1 : 0.04);
    const az = -0.17 + smooth.x * 0.05 + (reduced ? 0 : Math.sin(t * 0.06) * 0.03) + (1 - intro) * -0.12 + s * 0.12;
    const el = 0.74 + smooth.y * 0.025 + (1 - intro) * 0.16 + s * 0.32;
    const r = view.radius * (1 + (1 - intro) * 0.22) * (1 - s * 0.5);
    view.target.copy(baseTarget).lerp(W, s);
    camera.position.set(
      view.target.x + Math.sin(az) * Math.cos(el) * r,
      Math.sin(el) * r,
      view.target.z + Math.cos(az) * Math.cos(el) * r,
    );
    camera.lookAt(view.target);
    camera.updateMatrixWorld();

    // kursor nad mapą: latarka i kraj pod kursorem
    const active = pointerPx.inside && t - lastMove < 4 && scrollS < 0.35;
    let over = -1;
    if (active) {
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(groundPlane, hit)) {
        dustUniforms.uMouse.value.x = hit.x;
        dustUniforms.uMouse.value.y = hit.z;
        over = krajW(hit.x, hit.z, m);
      }
    }
    const mz = dustUniforms.uMouse.value;
    mz.z += ((active ? 1 : 0) * intro - mz.z) * (reduced ? 1 : 0.08);
    if (over !== hovered) {
      dustUniforms.uHoverPrev.value.set(hovered, dustUniforms.uHover.value.y);
      dustUniforms.uHover.value.set(over, 0);
      hovered = over;
      if (over >= 0) opisz(over);
      tip.classList.toggle('is-on', over >= 0);
    }
    const hv = dustUniforms.uHover.value;
    hv.y += ((over >= 0 ? 1 : 0) - hv.y) * (reduced ? 1 : 0.14);
    const hp = dustUniforms.uHoverPrev.value;
    hp.y += (0 - hp.y) * (reduced ? 1 : 0.14);
    if (over >= 0 && pointerPx.moved) {
      const x = Math.min(pointerPx.x + 18, view.w - tip.offsetWidth - 12);
      const y = Math.min(pointerPx.y + 18, view.h - tip.offsetHeight - 12);
      tip.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      pointerPx.moved = false;
    }

    renderer.render(scene, camera);

    // podpisy: pozycja ekranowa, chowane pod tekstem i statystykami
    overlay.style.opacity = String(common.uFade.value);
    // kolejność = ważność (Warszawa, potem kraje wg liczby aut); podpis nachodzący na wcześniejszy chowamy
    const placed: [number, number, number][] = [];
    for (const l of labels) {
      tmp.copy(l.pos).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * view.w;
      const y = (-tmp.y * 0.5 + 0.5) * view.h;
      // szerokość podpisu mierzymy raz (offsetWidth działa także przy opacity 0)
      l.width ||= l.inner.offsetWidth + 30;
      const fitsL = x - l.width > 8;
      const fitsR = x + l.width < view.w - 8;
      if ((l.left && !fitsL && fitsR) || (!l.left && !fitsR && fitsL)) {
        l.left = !l.left; // brak miejsca po tej stronie – podpis przeskakuje na drugą
        l.el.classList.toggle('map-label--l', l.left);
      }
      const fits = l.left ? fitsL : fitsR;
      const x0 = l.left ? x - l.width : x;
      const clash = placed.some(([px, pw, py]) => Math.abs(py - y) < 22 && x0 < px + pw && x0 + l.width > px);
      const free = fits && !clash && (view.wide ? x > view.w * 0.47 && y < view.h - 150 && y > 90 : y > 84 && y < view.h * 0.42);
      const show = free && uIntro.value > l.delay && scrollS < 0.4;
      if (free) placed.push([x0, l.width, y]);
      if (show !== l.shown) {
        l.el.classList.toggle('is-on', show);
        l.shown = show;
      }
      if (show) l.el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
    }

    // słabszy sprzęt: po 90 klatkach ewentualnie mniej pikseli i pyłu
    if (!downgraded && !reduced) {
      frames++;
      fpsT += dt;
      if (frames === 90) {
        if (frames / fpsT < 42) {
          dpr = 1;
          renderer.setPixelRatio(dpr);
          dustUniforms.uPixelRatio.value = dpr;
          arcUniforms.uLine.value = 7 * dpr;
          dustGeo.setDrawRange(0, Math.floor(dust.count * 0.6));
          resize();
        }
        downgraded = true;
      }
    }
  }

  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!running || !visible) return;
    frame();
  };
  if (reduced) frame();
  else loop();
  requestAnimationFrame(() => host.classList.add('is-ready'));

  return {
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      removeEventListener('pointermove', onPointer);
      removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVis);
      for (const o of [dustPts, lines, ground, arcs, rings]) {
        o.geometry.dispose();
        (o.material as ShaderMaterial).dispose();
      }
      renderer.dispose();
      renderer.domElement.remove();
      overlay.remove();
    },
  };
}
