import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

/** Płynne przewijanie (Lenis) i animacje wejścia sekcji (GSAP). Bez animacji przy prefers-reduced-motion. */
const root = document.documentElement;
root.classList.remove('no-js');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) root.classList.add('reduced');

gsap.registerPlugin(ScrollTrigger, SplitText);

if (!reduced) {
  const lenis = new Lenis({ duration: 1.15, smoothWheel: true, anchors: { offset: -84 } });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
}

if (!reduced) {
  // pojedyncze elementy
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    gsap.to(el, {
      opacity: 1,
      y: 0,
      duration: 1.3,
      ease: 'expo.out',
      delay: Number(el.dataset.delay || 0),
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });

  // grupy: dzieci wchodzą po kolei
  gsap.utils.toArray<HTMLElement>('[data-stagger]').forEach((group) => {
    gsap.fromTo(
      group.children,
      { opacity: 0, y: 46 },
      {
        opacity: 1,
        y: 0,
        duration: 1.2,
        ease: 'expo.out',
        stagger: 0.075,
        scrollTrigger: { trigger: group, start: 'top 86%', once: true },
      },
    );
  });

  // nagłówki: linie wysuwają się spod maski
  document.fonts.ready.then(() => {
    gsap.utils.toArray<HTMLElement>('[data-split]').forEach((el) => {
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'split-line',
        autoSplit: true,
        onSplit(self) {
          return gsap.from(self.lines, {
            yPercent: 110,
            duration: 1.35,
            ease: 'expo.out',
            stagger: 0.09,
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          });
        },
      });
    });
  });

  // liczniki
  gsap.utils.toArray<HTMLElement>('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count || 0);
    // liczby w hero są od razu końcowe: odliczanie od zera co klatkę rysuje większy tekst, co przesuwa
    // pomiar LCP (największy element na ekranie) na koniec animacji – ok. 3–4 s na telefonie
    if (!end || el.closest('.hero')) return;
    const obj = { v: 0 };
    gsap.to(obj, {
      v: end,
      duration: 2.2,
      ease: 'power3.out',
      delay: el.closest('.hero') ? 1.3 : 0,
      onUpdate: () => (el.textContent = Math.round(obj.v).toLocaleString('pl-PL')),
      scrollTrigger: el.closest('.hero') ? undefined : { trigger: el, start: 'top 90%', once: true },
    });
  });

  // paralaksa obrazów
  gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((el) => {
    const amount = Number(el.dataset.parallax || 0.12);
    gsap.fromTo(
      el,
      { yPercent: -amount * 100 },
      { yPercent: amount * 100, ease: 'none', scrollTrigger: { trigger: el.parentElement || el, start: 'top bottom', end: 'bottom top', scrub: true } },
    );
  });

  // przyciski „magnetyczne” (tylko mysz)
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
      const x = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' });
      const y = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        x((e.clientX - r.left - r.width / 2) * 0.22);
        y((e.clientY - r.top - r.height / 2) * 0.3);
      });
      el.addEventListener('pointerleave', () => {
        x(0);
        y(0);
      });
    });
  }
}
