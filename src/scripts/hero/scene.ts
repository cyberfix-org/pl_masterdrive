import {
  AddEquation,
  CustomBlending,
  OneFactor,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { buildCar, KIND } from './car-points';

/**
 * Hero: auto ze światła. Cząsteczki zlatują się z wirującego pyłu w sylwetkę GT, po karoserii
 * przesuwa się studyjne światło, podłoga odbija auto, kursor rozpycha pył, a przewijanie
 * „wystrzeliwuje” auto w prawo, zostawiając smugi.
 */

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const VERT = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform float uPixelRatio;
uniform float uSize;
uniform float uSweep;
uniform float uDisperse;
uniform float uSpin;
uniform vec3 uMouse;
uniform float uMouseStrength;
uniform float uMirror;
attribute vec3 aScatter;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute float aSize;
attribute vec4 aRand;
attribute float aKind;
attribute vec4 aWheel;
varying vec3 vColor;
varying float vAlpha;
${NOISE}

void main() {
  vec3 target = position;
  vec3 nrm = aNormal;
  if (aWheel.w > 0.5) {
    vec2 d = target.xy - aWheel.xy;
    float c = cos(uSpin), s = sin(uSpin);
    target.xy = aWheel.xy + vec2(c * d.x + s * d.y, -s * d.x + c * d.y);
  }

  // złożenie: od przodu auta do tyłu, z losowym opóźnieniem
  float delay = (1.0 - (position.x + 2.4) / 4.8) * 0.42 + aRand.x * 0.38;
  float t = clamp(uProgress * 1.8 - delay, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - t, 3.0);
  vec3 ctrl = mix(aScatter, target, 0.45) + vec3(0.0, 0.8 + aRand.y * 1.6, 0.0);
  vec3 p = mix(mix(aScatter, ctrl, e), mix(ctrl, target, e), e);

  // pył przed złożeniem wiruje, po złożeniu ledwie drga
  float swirl = (1.0 - e) * (0.25 + 0.15 * aRand.z) * uTime;
  float cs = cos(swirl), sn = sin(swirl);
  p.xz = mix(vec2(cs * p.x - sn * p.z, sn * p.x + cs * p.z), p.xz, e);
  bool isLine = aKind > 0.5 && aKind < 1.5;
  float amp = mix(0.16, isLine ? 0.0025 : 0.0055, e);
  vec3 q = p * 1.6 + uTime * 0.22;
  p += amp * vec3(snoise(q), snoise(q + 17.0), snoise(q + 31.0));

  // kursor rozpycha cząsteczki
  vec3 dm = p - uMouse;
  float dist = length(dm);
  p += normalize(dm + 1e-4) * uMouseStrength * smoothstep(0.75, 0.0, dist) * 0.32 * (0.6 + aRand.w);

  // przewijanie: auto wystrzeliwuje do przodu, wolniejsze cząsteczki zostają jako smugi
  float go = uDisperse * uDisperse;
  float lag = aRand.w;
  p.x += go * (11.0 - 9.0 * lag);
  p.y += go * (aRand.y - 0.45) * 1.4 * lag;
  p.z += go * (aRand.z - 0.5) * 1.6 * lag;

  if (uMirror > 0.5) {
    p.y = -p.y;
    nrm.y = -nrm.y;
  }

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  // oświetlenie studyjne: światło kluczowe z góry z przodu + kontra (rim)
  vec3 n = normalize(normalMatrix * nrm);
  vec3 L = normalize((viewMatrix * vec4(0.45, 0.9, 0.35, 0.0)).xyz);
  vec3 V = normalize(-mv.xyz);
  float diff = max(dot(n, L), 0.0);
  float rim = pow(1.0 - abs(dot(n, V)), 2.4);
  float sweep = exp(-pow((position.x - uSweep) / 0.24, 2.0)) * e;

  float shade;
  float sz = aSize;
  if (aKind < 0.5 || (aKind > 6.5)) {          // karoseria, ciemne panele
    shade = 0.3 + 0.8 * diff + 0.7 * rim + sweep * 1.5;
    sz *= 1.0 + sweep * 0.7;
  } else if (isLine) {                          // linie charakteru
    shade = 0.75 + 0.35 * rim + sweep * 1.2;
    sz *= 1.0 + sweep * 0.5;
  } else if (aKind < 2.5) {                     // szyby
    shade = 0.25 + 0.4 * rim + 0.5 * pow(max(dot(reflect(-V, n), L), 0.0), 8.0) + sweep * 0.8;
  } else if (aKind < 4.5) {                     // światła
    shade = 1.45 + 0.25 * sin(uTime * 2.0 + aRand.x * 6.28) * (1.0 - e * 0.8);
  } else {                                      // koła i opony
    shade = (aKind < 5.5 ? 0.6 + 0.6 * diff + 0.5 * rim : 0.25 + 0.35 * diff + 0.4 * rim) + sweep * 0.6;
  }

  vColor = aColor * shade;
  float dust = mix(0.42, 1.0, e);
  float fadeOut = 1.0 - smoothstep(0.55, 1.0, uDisperse) * (0.35 + 0.65 * (1.0 - lag));
  vAlpha = dust * fadeOut;
  if (uMirror > 0.5) vAlpha *= 0.26 * exp(-abs(p.y) * 2.1) * e;

  gl_PointSize = min(sz * uSize * uPixelRatio / -mv.z, 48.0);
}`;

// Światło jako piksel premultiplied: alfa = najjaśniejszy kanał (patrz komentarz przy `glow` niżej).
const GLOW_FN = /* glsl */ `
vec4 glow(vec3 c) {
  return vec4(c, max(c.r, max(c.g, c.b)));
}`;

const FRAG = /* glsl */ `
${GLOW_FN}
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d);
  a = a * a * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = glow(vColor * a);
}`;

const FLOOR_VERT = /* glsl */ `
varying vec3 vPos;
void main() {
  vPos = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}`;

const FLOOR_FRAG = /* glsl */ `
${GLOW_FN}
uniform float uOpacity;
uniform float uSweep;
varying vec3 vPos;
void main() {
  vec2 p = vPos.xz;
  float d = length(p * vec2(0.42, 0.75));
  float pool = exp(-d * d * 0.55) * 0.16;
  vec2 g = abs(fract(p * 1.0) - 0.5) / fwidth(p * 1.0);
  float grid = (1.0 - min(min(g.x, g.y), 1.0)) * 0.05 * exp(-d * 0.35);
  float sweep = exp(-pow((p.x - uSweep) / 0.6, 2.0)) * exp(-d * d * 0.4) * 0.07;
  vec3 col = vec3(0.86, 0.72, 0.48) * pool + vec3(0.8, 0.78, 0.74) * grid + vec3(1.0, 0.92, 0.8) * sweep;
  gl_FragColor = glow(col * uOpacity * uOpacity);
}`;

export interface HeroHandle {
  dispose(): void;
}

export async function startHero(host: HTMLElement): Promise<HeroHandle> {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
  const count = small ? 26000 : 60000;

  const renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 120);
  const car = new Group();
  scene.add(car);

  const cloud = buildCar(count);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(cloud.position, 3));
  geo.setAttribute('aScatter', new BufferAttribute(cloud.scatter, 3));
  geo.setAttribute('aNormal', new BufferAttribute(cloud.normal, 3));
  geo.setAttribute('aColor', new BufferAttribute(cloud.color, 3));
  geo.setAttribute('aSize', new BufferAttribute(cloud.size, 1));
  geo.setAttribute('aRand', new BufferAttribute(cloud.rand, 4));
  geo.setAttribute('aKind', new BufferAttribute(cloud.kind, 1));
  geo.setAttribute('aWheel', new BufferAttribute(cloud.wheel, 4));
  geo.setDrawRange(0, cloud.count);

  const uniforms = {
    uTime: { value: 0 },
    uProgress: { value: reduced ? 1 : 0 },
    uPixelRatio: { value: dpr },
    uSize: { value: small ? 30 : 26 },
    uSweep: { value: 6 },
    uDisperse: { value: 0 },
    uSpin: { value: 0 },
    uMouse: { value: new Vector3(99, 99, 99) },
    uMouseStrength: { value: 0 },
    uMirror: { value: 0 },
  };
  // Światło dodawane do płótna (ONE, ONE) w postaci premultiplied: shader podaje kolor już pomnożony
  // przez krycie, a alfę równą najjaśniejszemu kanałowi (glow() w GLOW_FN). Dzięki temu rgb <= alfa
  // – Safari pokazuje takie piksele (pikseli z alfą 0 nie rysuje wcale), a ciemne miejsca mają
  // prawie zerową alfę, więc podłoga nie zaciemnia tła strony.
  const glow = {
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneFactor,
  } as const;
  const material = new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, ...glow });
  const mirrorMaterial = material.clone();
  mirrorMaterial.uniforms = { ...uniforms, uMirror: { value: 1 } };

  const points = new Points(geo, material);
  const reflection = new Points(geo, mirrorMaterial);
  points.frustumCulled = false;
  reflection.frustumCulled = false;
  car.add(reflection, points);

  const floorUniforms = { uOpacity: { value: 0 }, uSweep: uniforms.uSweep };
  const floor = new Mesh(
    new PlaneGeometry(40, 40),
    new ShaderMaterial({
      uniforms: floorUniforms,
      vertexShader: FLOOR_VERT,
      fragmentShader: FLOOR_FRAG,
      ...glow,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.001;
  car.add(floor);

  // ----------------------------------------------------------- kadr
  const target = new Vector3(0, 0.62, 0);
  let radius = 11.5;
  const view = { w: 1, h: 1, shiftX: 0, shiftY: 0 };
  function resize() {
    const w = host.clientWidth || innerWidth;
    const h = host.clientHeight || innerHeight;
    view.w = w;
    view.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // auto ma się zmieścić w kadrze: dla wąskich ekranów kamera odjeżdża dalej
    const hfov = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    const wide = w >= 900;
    // na szerokim ekranie auto zajmuje prawą połowę kadru (tekst po lewej), na wąskim – górę
    radius = wide ? Math.max(12.3, 5.2 / Math.tan(hfov / 2)) : Math.max(12.5, 3.0 / Math.tan(hfov / 2));
    view.shiftX = wide ? w * 0.17 : 0;
    view.shiftY = wide ? h * 0.015 : -h * 0.29;
    camera.setViewOffset(w, h, -view.shiftX, -view.shiftY, w, h);
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // zegar animacji (three.Clock jest wycofywany)
  const clock = (() => {
    const start = performance.now();
    let last = start;
    return {
      getDelta() {
        const now = performance.now();
        const d = (now - last) / 1000;
        last = now;
        return d;
      },
      getElapsedTime: () => (performance.now() - start) / 1000,
    };
  })();

  // ----------------------------------------------------------- kursor
  const pointer = new Vector2(0, 0);
  const smooth = new Vector2(0, 0);
  let lastMove = -10;
  const raycaster = new Raycaster();
  const plane = new Plane();
  const hit = new Vector3();
  const onPointer = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    lastMove = clock.getElapsedTime();
  };
  if (!reduced) addEventListener('pointermove', onPointer, { passive: true });

  // ----------------------------------------------------------- przewijanie
  let disperse = 0;
  const onScroll = () => {
    const r = host.getBoundingClientRect();
    disperse = Math.min(1, Math.max(0, -r.top / (r.height * 0.85)));
  };
  if (!reduced) {
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ----------------------------------------------------------- pętla
  let visible = true;
  let running = true;
  const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting), { threshold: 0 });
  io.observe(host);
  const onVis = () => {
    running = !document.hidden;
    if (running) clock.getDelta();
  };
  document.addEventListener('visibilitychange', onVis);

  const INTRO = 4.2;
  let introT = reduced ? INTRO : 0;
  let sweepT = 0;
  let frames = 0;
  let fpsT = 0;
  let downgraded = false;
  const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.getElapsedTime();
    introT = Math.min(INTRO, introT + dt);
    const intro = easeInOut(introT / INTRO);
    uniforms.uProgress.value = reduced ? 1 : introT / INTRO;
    uniforms.uTime.value = reduced ? 0 : t;
    floorUniforms.uOpacity.value = intro;

    // światło studyjne przejeżdża po karoserii co ~7 s, pierwsze tuż po złożeniu
    if (!reduced && introT >= INTRO * 0.82) {
      sweepT += dt;
      const cycle = 7.5;
      const k = (sweepT % cycle) / 2.6;
      uniforms.uSweep.value = k <= 1 ? 3.4 - easeInOut(k) * 6.8 : 6;
    }

    // kamera: powolny dojazd w intro, delikatna paralaksa za kursorem
    smooth.lerp(pointer, 0.045);
    const az = 0.74 + smooth.x * 0.1 + (reduced ? 0 : Math.sin(t * 0.13) * 0.06);
    const el = 0.14 + smooth.y * 0.04;
    const r = radius * (1.18 - 0.18 * intro);
    camera.position.set(Math.cos(az) * Math.cos(el) * r, 0.62 + Math.sin(el) * r, Math.sin(az) * Math.cos(el) * r);
    camera.lookAt(target);
    car.rotation.y = reduced ? 0 : -0.06 + Math.sin(t * 0.09) * 0.05;

    // kursor w układzie auta
    const active = !reduced && t - lastMove < 2.5 ? 1 : 0;
    uniforms.uMouseStrength.value += (active * intro - uniforms.uMouseStrength.value) * 0.06;
    if (active) {
      raycaster.setFromCamera(pointer, camera);
      plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(hit).negate(), target);
      if (raycaster.ray.intersectPlane(plane, hit)) uniforms.uMouse.value.copy(car.worldToLocal(hit));
    }

    // przewijanie i obrót kół
    uniforms.uDisperse.value += (disperse - uniforms.uDisperse.value) * 0.12;
    uniforms.uSpin.value -= dt * (0.15 + uniforms.uDisperse.value * 14);

    renderer.render(scene, camera);

    // słabszy sprzęt: po 90 klatkach ewentualnie mniej pikseli i cząsteczek
    if (!downgraded && !reduced) {
      frames++;
      fpsT += dt;
      if (frames === 90) {
        const fps = frames / fpsT;
        if (fps < 42) {
          dpr = 1;
          renderer.setPixelRatio(dpr);
          uniforms.uPixelRatio.value = dpr;
          geo.setDrawRange(0, Math.floor(cloud.count * 0.6));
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
  if (reduced) {
    frame();
    ro.disconnect();
    new ResizeObserver(() => {
      resize();
      frame();
    }).observe(host);
  } else {
    loop();
  }
  requestAnimationFrame(() => host.classList.add('is-ready'));

  return {
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      removeEventListener('pointermove', onPointer);
      removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVis);
      geo.dispose();
      material.dispose();
      mirrorMaterial.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

export { KIND };
