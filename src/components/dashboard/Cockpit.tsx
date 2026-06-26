import { useState, type ReactNode, type CSSProperties } from 'react';
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion';
import {
  ArrowUpRight,
  Car,
  Calendar,
  Navigation,
  IdCard,
  Star,
  Instagram,
  Facebook,
  CloudRain,
  Lock,
} from './icons';
import {
  brand,
  location,
  hero,
  flagship,
  soldTile,
  aboutTile,
  carOfMonth as carOfMonthDefault,
  actionTiles,
  social,
  heroVideo,
} from './data';

const ACCENT = '#d4ff3a';

/* Easing — power3-style curves dla maślanych przejść. */
const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EASE_IN_OUT: [number, number, number, number] = [0.83, 0, 0.17, 1];

export type FeaturedCar = {
  title: string;
  subtitle: string;
  image: string | null;
  href: string;
};

/* --------------------------------------------------------------------- */
/*  Pomocniczy kafelek ze zdjęciem (gradientowy fallback w razie błędu)  */
/* --------------------------------------------------------------------- */
function TileImage({ src, alt }: { src: string; alt: string }) {
  const [ok, setOk] = useState(true);
  if (!ok || !src) return null;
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
/*  Tło wideo sekcji startowej                                            */
/* --------------------------------------------------------------------- */
function VideoBackground() {
  const reduce = useReducedMotion();
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* natychmiastowy, ciemny fallback zanim wczyta się wideo */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_100%_at_30%_30%,#15171d,#06070a_70%)]" />
      {!reduce && (
        <video
          className="absolute inset-0 h-full w-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster={heroVideo.poster}
        >
          <source src={heroVideo.src} type="video/webm" />
        </video>
      )}
      {/* przyciemnienie + winieta dla czytelności tekstu */}
      <div className="absolute inset-0 bg-gradient-to-br from-black/70 via-black/45 to-black/85" />
      <div className="absolute inset-0 bg-[radial-gradient(130%_95%_at_75%_15%,transparent,rgba(0,0,0,0.8))]" />
      <GridLines />
    </div>
  );
}

/* subtelne linie wektorowe w tle */
function GridLines() {
  return (
    <svg className="absolute inset-0 h-full w-full opacity-[0.06]" preserveAspectRatio="none">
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
/*  STATE 1 – Landing                                                     */
/* --------------------------------------------------------------------- */
function Landing({ onExplore }: { onExplore: () => void }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      key="landing"
      className="absolute inset-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.6 } }}
      exit={{
        opacity: 0,
        scale: reduce ? 1 : 1.05,
        filter: reduce ? 'blur(0px)' : 'blur(10px)',
        transition: { duration: 0.6, ease: EASE_IN_OUT },
      }}
    >
      <VideoBackground />

      {/* warstwa treści ponad tłem */}
      <div className="relative z-10 flex h-full flex-col">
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
      </div>
    </motion.section>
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
  const cls = `group relative block overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101012] ${className}`;
  if (href) {
    return (
      <motion.a href={href} variants={tileVariant} className={cls} title={title}>
        {children}
      </motion.a>
    );
  }
  if (onClick) {
    return (
      <motion.button type="button" onClick={onClick} variants={tileVariant} className={`${cls} text-left`} title={title}>
        {children}
      </motion.button>
    );
  }
  return (
    <motion.div variants={tileVariant} className={cls} title={title}>
      {children}
    </motion.div>
  );
}

function CornerIcon({ children }: { children: ReactNode }) {
  return (
    <span className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-lg text-black" style={{ background: ACCENT }}>
      {children}
    </span>
  );
}

function Arrow() {
  return <ArrowUpRight className="h-5 w-5 text-white/90 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />;
}

function Dashboard({ onClose, featuredCar }: { onClose: () => void; featuredCar?: FeaturedCar }) {
  const com = featuredCar
    ? { label: carOfMonthDefault.label, title: featuredCar.title, subtitle: featuredCar.subtitle, image: featuredCar.image ?? carOfMonthDefault.image, href: featuredCar.href }
    : carOfMonthDefault;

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
          {/* duży kafel: Samochody na sprzedaż + logo/back overlay */}
          <Tile href={flagship.href} className="flex-[1.72]">
            <TileImage src={flagship.image} alt="Oferta MasterDrive" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/20" />
            <CornerIcon>
              <Car className="h-5 w-5" />
            </CornerIcon>
            {/* logo / przycisk powrotu (zatrzymuje nawigację linku) */}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }}
              aria-label="Back to landing"
              title="Powrót do ekranu startowego"
              className="absolute left-3 top-3 z-10 grid h-16 w-16 place-items-center rounded-xl border border-white/10 bg-black/70 backdrop-blur transition-colors hover:border-white/30 hover:bg-black/90"
            >
              <span className="font-[var(--font-display)] text-xl font-extrabold tracking-tight text-white">{brand.short}</span>
            </button>
            <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
              <h2 className="font-[var(--font-display)] text-3xl font-extrabold tracking-tight text-white md:text-4xl">{flagship.title}</h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/70">{flagship.body}</p>
              <Arrow />
            </div>
          </Tile>

          {/* dwa kafle: Sprzedane / O Nas */}
          <div className="flex flex-1 gap-2 md:gap-3">
            <Tile href={soldTile.href} className="flex-1">
              <TileImage src={soldTile.image} alt="" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/30" />
              <CornerIcon>
                <Car className="h-5 w-5" />
              </CornerIcon>
              <div className="absolute inset-x-0 bottom-0 p-5">
                <h3 className="font-[var(--font-display)] text-xl font-extrabold leading-tight text-white">{soldTile.title}</h3>
                <Arrow />
              </div>
            </Tile>
            <Tile href={aboutTile.href} className="flex-1">
              <TileImage src={aboutTile.image} alt="" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/30" />
              <CornerIcon>
                <Navigation className="h-5 w-5" />
              </CornerIcon>
              <div className="absolute inset-x-0 bottom-0 p-5">
                <h3 className="font-[var(--font-display)] text-xl font-extrabold leading-tight text-white">{aboutTile.title}</h3>
                <Arrow />
              </div>
            </Tile>
          </div>
        </div>

        {/* ---------------- PRAWA KOLUMNA ---------------- */}
        <div className="flex flex-1 flex-col gap-2 md:gap-3">
          {/* górny pasek: social + pogoda */}
          <div className="flex gap-2 md:gap-3" style={{ height: 78 }}>
            <Tile href={social.instagram} className="aspect-square">
              <div className="grid h-full place-items-center text-white/80 transition-colors group-hover:text-white">
                <Instagram className="h-6 w-6" />
              </div>
            </Tile>
            <Tile href={social.facebook} className="aspect-square">
              <div className="grid h-full place-items-center text-white/80 transition-colors group-hover:text-white">
                <Facebook className="h-6 w-6" />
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

          {/* Auto miesiąca */}
          <Tile href={com.href} className="flex-[1.55]">
            <TileImage src={com.image} alt={com.subtitle} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/55" />
            <span className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-white backdrop-blur">
              <Star className="h-5 w-5" style={{ color: ACCENT }} />
            </span>
            <div className="absolute inset-x-0 top-0 p-5">
              <div className="text-xs uppercase tracking-wider text-white/60">{com.label}</div>
              <div className="mt-1 font-[var(--font-display)] text-2xl font-extrabold text-white">{com.title}</div>
              <div className="text-sm text-white/70">{com.subtitle}</div>
            </div>
          </Tile>

          {/* trzy akcje */}
          <div className="flex flex-1 gap-2 md:gap-3">
            {actionTiles.map((a) => (
              <Tile key={a.id} href={a.href} className="flex-1 !bg-[#0c0c0d]">
                <div className="flex h-full flex-col justify-between p-4">
                  <CornerIcon>
                    <ActionIcon name={a.icon} />
                  </CornerIcon>
                  <div>
                    <h4 className="whitespace-pre-line font-[var(--font-display)] text-base font-bold leading-tight text-white">{a.title}</h4>
                    <ArrowUpRight className="mt-2 h-4 w-4 text-white/80 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </Tile>
            ))}
          </div>
        </div>
      </div>

      {/* dyskretny przycisk wyjścia (mobile) */}
      <button
        type="button"
        onClick={onClose}
        className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/15 bg-black/60 px-5 py-2 text-xs font-medium text-white/70 backdrop-blur transition-colors hover:text-white md:hidden"
      >
        ← Wróć
      </button>
    </motion.section>
  );
}

/* --------------------------------------------------------------------- */
/*  Główny komponent                                                      */
/* --------------------------------------------------------------------- */
export default function Cockpit({ featuredCar }: { featuredCar?: FeaturedCar }) {
  const [isExplored, setIsExplored] = useState(false);

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0a0a0b] text-white"
      style={{ '--accent': ACCENT } as CSSProperties}
    >
      <AnimatePresence mode="sync">
        {isExplored ? (
          <Dashboard key="dashboard" onClose={() => setIsExplored(false)} featuredCar={featuredCar} />
        ) : (
          <Landing key="landing" onExplore={() => setIsExplored(true)} />
        )}
      </AnimatePresence>
    </div>
  );
}
