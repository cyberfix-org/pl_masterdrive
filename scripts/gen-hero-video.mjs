// Generuje klatki JPEG animowanego, ciemnego tła (z subtelnym akcentem lime)
// i wypisuje je (sklejone) na stdout. Strumień kodowany do WebM przez ffmpeg (image2pipe).
import jpeg from 'jpeg-js';

const W = 854;
const H = 480;
const FPS = 24;
const SECONDS = 9;
const FRAMES = FPS * SECONDS;

// płynna, zapętlona funkcja (okres = 1)
const loop = (t) => t - Math.floor(t);

function writeFrame(buf) {
  return new Promise((resolve) => {
    if (!process.stdout.write(buf)) process.stdout.once('drain', resolve);
    else resolve();
  });
}

// dwygładzony falloff
function glow(dx, dy, r) {
  const d = Math.sqrt(dx * dx + dy * dy) / r;
  if (d >= 1) return 0;
  const f = 1 - d;
  return f * f; // kwadratowy zanik
}

async function main() {
  const rgba = Buffer.alloc(W * H * 4);
  for (let f = 0; f < FRAMES; f++) {
    const p = f / FRAMES; // 0..1 (zapętlone)
    const a1 = p * Math.PI * 2;
    const a2 = p * Math.PI * 2 * 1.0 + Math.PI; // przeciwfaza
    // pozycje dwóch poświat krążących po elipsie
    const g1x = W * (0.32 + 0.18 * Math.cos(a1));
    const g1y = H * (0.40 + 0.22 * Math.sin(a1));
    const g2x = W * (0.72 + 0.16 * Math.cos(a2));
    const g2y = H * (0.60 + 0.18 * Math.sin(a2));
    const r1 = W * 0.55;
    const r2 = W * 0.5;

    let i = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        // baza – ciemny grafit
        let R = 9, G = 10, B = 14;
        // poświata 1 – lime (akcent marki)
        const a = glow(x - g1x, y - g1y, r1) * 0.85;
        R += a * 78;
        G += a * 104;
        B += a * 26;
        // poświata 2 – chłodny stalowy błękit
        const b = glow(x - g2x, y - g2y, r2) * 0.7;
        R += b * 40;
        G += b * 52;
        B += b * 80;
        // delikatna winieta
        const vx = (x / W - 0.5) * 2;
        const vy = (y / H - 0.5) * 2;
        const vig = 1 - Math.min(1, (vx * vx + vy * vy) * 0.35);
        R *= vig;
        G *= vig;
        B *= vig;
        rgba[i++] = R > 255 ? 255 : R;
        rgba[i++] = G > 255 ? 255 : G;
        rgba[i++] = B > 255 ? 255 : B;
        rgba[i++] = 255;
      }
    }
    const jpg = jpeg.encode({ data: rgba, width: W, height: H }, 82).data;
    await writeFrame(jpg);
  }
}

main().then(() => process.exit(0));

// Kodowanie (przykład):
//   node scripts/gen-hero-video.mjs | ffmpeg -f rawvideo -pix_fmt rgb24 -s 640x360 -r 24 -i - \
//     -vf format=yuv420p -c:v libvpx -b:v 1000k -an public/hero-bg.webm
