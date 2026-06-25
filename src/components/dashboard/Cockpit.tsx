import { useState, type ReactNode, type CSSProperties } from 'react';
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion';
import {
  ArrowUpRight,
  Car,
  Users,
  Calendar,
  Navigation,
  IdCard,
  Star,
  Instagram,
  Facebook,
  CloudRain,
  Lock,
} from './icons';
import { brand, location, hero, carOfMonth, featureTiles, actionTiles, social } from './data';

const ACCENT = '#d4ff3a';

/* Easing — power3-style curves dla maślanych przejść. */
const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EASE_IN_OUT: [number, number, number, number] = [0.83, 0, 0.17, 1];

/* --------------------------------------------------------------------- */
/*  Pomocniczy kafelek ze zdjęciem (gradientowy fallback w razie błędu)  */
/* --------------------------------------------------------------------- */
function TileImage({ src, alt }: { src: string; alt: string }) {
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setOk(false)}
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
}

function ActionIcon({ name }: { name: 'id' | 'calendar' | 'navigation' }) {
  const cls = 'h-5 w-5';
  if (name === 'calendar') return <Calendar className={cls} />;
  if (name === 'navigation') return <Navigation className={cls} />;
  return <IdCard className={cls} />;
}

/* --------------------------------------------------------------------- */
/*  STATE 1 – Landing                                                     */
/* --------------------------------------------------------------------- */
function Landing({ onExplore }: { onExplore: () => void }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      key="landing"
      className="absolute inset-0 flex flex-col"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.6 } }}
      exit={{
        opacity: 0,
        scale: reduce ? 1 : 1.05,
        filter: reduce ? 'blur(0px)' : 'blur(10px)',
        transition: { duration: 0.6, ease: EASE_IN_OUT },
      }}
    >
      {/* tło: kinowe zdjęcie + animowane wektory + winieta */}
      <div className="absolute inset-0 -z-10">
        <TileImage src={featureTiles.about.image} alt="" />
        <div className="absolute inset-0 bg-gradient-to-br from-black/85 via-black/70 to-black/95" />
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_70%_20%,transparent,rgba(0,0,0,0.85))]" />
        <GridLines />
      </div>

      {/* górny pasek */}
      <header className="flex items-center justify-between px-6 py-5 md:px-12 md:py-8">
        <div className="text-sm font-medium tracking-wide text-white/70">
          <span className="text-white/90">{location.city}</span>
          <span className="mx-2 text-white/30">·</span>
          <span>{location.condition}</span>
          <span className="mx-2 text-white/30">·</span>
          <span>{location.temp}°C</span>
        </div>
        <div className="font-[var(--font-display)] text-lg font-extrabold tracking-tight text-white">
          {brand.name}
        </div>
      </header>

      {/* hero */}
      <div className="flex flex-1 flex-col items-start justify-center px-6 md:px-20">
        <motion.h1
          className="max-w-4xl font-[var(--font-display)] text-4xl font-extrabold leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-7xl"
          initial={{ opacity: 0, y: 30, filter: 'blur(8px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.9, ease: EASE_OUT, delay: 0.1 } }}
          exit={{ opacity: 0, y: 60, filter: 'blur(12px)', transition: { duration: 0.55, ease: EASE_IN_OUT } }}
        >
          Where passion <br className="hidden sm:block" />takes the <span style={{ color: ACCENT }}>wheel</span>
        </motion.h1>

        <motion.p
          className="mt-7 max-w-xl text-base leading-relaxed text-white/65 md:text-lg"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE_OUT, delay: 0.25 } }}
          exit={{ opacity: 0, y: 40, transition: { duration: 0.5 } }}
        >
          {hero.subtext}
        </motion.p>

        <motion.div
          className="mt-10 flex flex-wrap items-center gap-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE_OUT, delay: 0.4 } }}
          exit={{ opacity: 0, y: 30, transition: { duration: 0.45 } }}
        >
          <a
            href="/admin/login"
            className="inline-flex items-center gap-2 rounded-full border border-white/20 px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:border-white/50 hover:bg-white/5"
          >
            <Lock className="h-4 w-4" />
            Member Login
          </a>
          <button
            type="button"
            onClick={onExplore}
            className="group inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold text-black transition-transform hover:-translate-y-0.5"
            style={{ background: ACCENT, boxShadow: `0 16px 40px -12px ${ACCENT}` }}
          >
            Explore
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </motion.div>
      </div>
    </motion.section>
  );
}

/* subtelne, przesuwające się linie wektorowe w tle */
function GridLines() {
  return (
    <svg className="absolute inset-0 h-full w-full opacity-[0.07]" preserveAspectRatio="none">
      <defs>
        <pattern id="cockpit-grid" width="64" height="64" patternUnits="userSpaceOnUse">
          <path d="M64 0H0V64" fill="none" stroke="white" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#cockpit-grid)" />
    </svg>
  );
}

/* --------------------------------------------------------------------- */
/*  STATE 2 – Dashboard (bento)                                           */
/* --------------------------------------------------------------------- */
const gridParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055, delayChildren: 0.12 } },
};
const tileVariant: Variants = {
  hidden: { opacity: 0, y: 22, scale: 0.965, filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: { duration: 0.7, ease: EASE_OUT } },
};

type TileProps = {
  children: ReactNode;
  className?: string;
  href?: string;
  onClick?: () => void;
  title?: string;
};

function Tile({ children, className = '', href, onClick, title }: TileProps) {
  const cls = `group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101012] ${className}`;
  const inner = (
    <motion.div variants={tileVariant} className={cls} title={title}>
      {children}
    </motion.div>
  );
  if (href) {
    return (
      <a href={href} className="contents">
        {inner}
      </a>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="contents text-left">
        {inner}
      </button>
    );
  }
  return inner;
}

function CornerIcon({ children }: { children: ReactNode }) {
  return (
    <span
      className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-lg text-black"
      style={{ background: ACCENT }}
    >
      {children}
    </span>
  );
}

function Arrow() {
  return <ArrowUpRight className="h-5 w-5 text-white/90 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />;
}

function Dashboard({ onClose }: { onClose: () => void }) {
  return (
    <motion.section
      key="dashboard"
      className="absolute inset-0 p-2 md:p-3"
      initial="hidden"
      animate="show"
      exit={{ opacity: 0, scale: 0.98, filter: 'blur(8px)', transition: { duration: 0.45, ease: EASE_IN_OUT } }}
      variants={gridParent}
    >
      <div className="flex h-full w-full gap-2 md:gap-3">
        {/* ---------------- LEWA KOLUMNA ---------------- */}
        <div className="flex flex-[1.92] flex-col gap-2 md:gap-3">
          {/* duży kafel: What is 363? + logo overlay */}
          <Tile className="flex-[1.72]">
            <TileImage src={featureTiles.about.image} alt="363 garage" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/20" />
            <CornerIcon>
              <Car className="h-5 w-5" />
            </CornerIcon>
            {/* logo / przycisk powrotu */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to landing"
              title="Back to landing"
              className="absolute left-3 top-3 grid h-16 w-16 place-items-center rounded-xl border border-white/10 bg-black/70 backdrop-blur transition-colors hover:bg-black/90 hover:border-white/30"
            >
              <span className="font-[var(--font-display)] text-2xl font-extrabold tracking-tight text-white group-hover:hidden">
                {brand.short}
              </span>
            </button>
            <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
              <h2 className="font-[var(--font-display)] text-3xl font-extrabold tracking-tight text-white md:text-4xl">
                {featureTiles.about.title}
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/70">{featureTiles.about.body}</p>
              <Arrow />
            </div>
          </Tile>

          {/* dwa kafle: Social / Vehicle */}
          <div className="flex flex-1 gap-2 md:gap-3">
            <Tile href="#social" className="flex-1">
              <TileImage src={featureTiles.social.image} alt="" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/30" />
              <CornerIcon>
                <Users className="h-5 w-5" />
              </CornerIcon>
              <div className="absolute inset-x-0 bottom-0 p-5">
                <h3 className="font-[var(--font-display)] text-xl font-extrabold leading-tight text-white">
                  Social<br />Amenities
                </h3>
                <Arrow />
              </div>
            </Tile>
            <Tile href="#vehicle" className="flex-1">
              <TileImage src={featureTiles.vehicle.image} alt="" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/30" />
              <CornerIcon>
                <Car className="h-5 w-5" />
              </CornerIcon>
              <div className="absolute inset-x-0 bottom-0 p-5">
                <h3 className="font-[var(--font-display)] text-xl font-extrabold leading-tight text-white">
                  Vehicle<br />Amenities
                </h3>
                <Arrow />
              </div>
            </Tile>
          </div>
        </div>

        {/* ---------------- PRAWA KOLUMNA ---------------- */}
        <div className="flex flex-1 flex-col gap-2 md:gap-3">
          {/* górny pasek: social + pogoda */}
          <div className="flex gap-2 md:gap-3" style={{ height: 78 }}>
            <Tile className="aspect-square">
              <div className="flex h-full items-center justify-center gap-2 px-3">
                <a href={social.instagram} className="grid h-10 w-10 place-items-center rounded-lg bg-white/5 text-white/80 transition-colors hover:bg-white/10" aria-label="Instagram">
                  <Instagram className="h-5 w-5" />
                </a>
              </div>
            </Tile>
            <Tile className="aspect-square">
              <div className="flex h-full items-center justify-center px-3">
                <a href={social.facebook} className="grid h-10 w-10 place-items-center rounded-lg bg-white/5 text-white/80 transition-colors hover:bg-white/10" aria-label="Facebook">
                  <Facebook className="h-5 w-5" />
                </a>
              </div>
            </Tile>
            <Tile className="flex-1">
              <div className="flex h-full items-center justify-between px-5">
                <div>
                  <div className="text-xs text-white/50">{location.city}</div>
                  <div className="font-[var(--font-display)] text-lg font-bold text-white">{location.condition}</div>
                </div>
                <div className="flex items-center gap-2 text-white">
                  <span className="text-2xl font-bold">{location.temp}°C</span>
                  <CloudRain className="h-7 w-7" style={{ color: ACCENT }} />
                </div>
              </div>
            </Tile>
          </div>

          {/* Car of the Month */}
          <Tile href="/cars" className="flex-[1.55]">
            <TileImage src={carOfMonth.image} alt={carOfMonth.subtitle} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/55" />
            <span className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-white backdrop-blur">
              <Star className="h-5 w-5" style={{ color: ACCENT }} />
            </span>
            <div className="absolute inset-x-0 top-0 p-5">
              <div className="text-xs uppercase tracking-wider text-white/60">{carOfMonth.label}</div>
              <div className="mt-1 font-[var(--font-display)] text-2xl font-extrabold text-white">{carOfMonth.title}</div>
              <div className="text-sm text-white/70">{carOfMonth.subtitle}</div>
            </div>
          </Tile>

          {/* trzy akcje */}
          <div className="flex flex-1 gap-2 md:gap-3">
            {actionTiles.map((a) => (
              <Tile key={a.id} href="#" className="flex-1 bg-[#0c0c0d]">
                <div className="flex h-full flex-col justify-between p-4">
                  <CornerIcon>
                    <ActionIcon name={a.icon} />
                  </CornerIcon>
                  <div>
                    <h4 className="whitespace-pre-line font-[var(--font-display)] text-base font-bold leading-tight text-white">
                      {a.title}
                    </h4>
                    <ArrowUpRight className="mt-2 h-4 w-4 text-white/80 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </Tile>
            ))}
          </div>
        </div>
      </div>

      {/* dyskretny przycisk wyjścia (mobile-friendly) */}
      <button
        type="button"
        onClick={onClose}
        className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/15 bg-black/60 px-5 py-2 text-xs font-medium text-white/70 backdrop-blur transition-colors hover:text-white md:hidden"
      >
        ← Back
      </button>
    </motion.section>
  );
}

/* --------------------------------------------------------------------- */
/*  Główny komponent                                                      */
/* --------------------------------------------------------------------- */
export default function Cockpit() {
  const [isExplored, setIsExplored] = useState(false);

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0a0a0b] text-white"
      style={{ '--accent': ACCENT } as CSSProperties}
    >
      <AnimatePresence mode="sync">
        {isExplored ? (
          <Dashboard key="dashboard" onClose={() => setIsExplored(false)} />
        ) : (
          <Landing key="landing" onExplore={() => setIsExplored(true)} />
        )}
      </AnimatePresence>
    </div>
  );
}
