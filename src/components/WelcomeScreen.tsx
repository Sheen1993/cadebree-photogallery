import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { COUPLE, PHOTOS } from '../data/galleryData';

const COLLAGE_SIZE = 24;
/** An even spread across the whole gallery, so every chapter of us shows up. */
const COLLAGE = Array.from({ length: COLLAGE_SIZE }, (_, i) => PHOTOS[Math.floor((i * PHOTOS.length) / COLLAGE_SIZE)]!);
/** Degrees each print is tilted, repeated across the collage so it looks hand-scattered. */
const TILTS = [-7, 4, -3, 8, -5, 2, 6];
/** The large print in the middle. */
const FEATURED = PHOTOS.find(({ id }) => id === 'hongkong-08') ?? PHOTOS[0]!;

/**
 * Cover shown before the site. Browsers only allow sound after a click, tap or
 * key press, so opening it is what lets our song start.
 */
export default function WelcomeScreen() {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = '';
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-title"
          exit={{ opacity: 0, scale: 1.05 }}
          transition={{ duration: 0.6 }}
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-hidden bg-slate-50 px-6 text-center"
        >
          <div
            aria-hidden="true"
            className="absolute -inset-3 grid grid-cols-4 grid-rows-6 opacity-50 sm:grid-cols-6 sm:grid-rows-4 lg:grid-cols-8 lg:grid-rows-3"
          >
            {COLLAGE.map((photo, i) => (
              // Scaled up so neighbouring prints overlap and no gaps show.
              <div
                key={photo.id}
                className="min-h-0 bg-white p-1 pb-3 shadow-lg sm:p-1.5 sm:pb-5"
                style={{ transform: `rotate(${TILTS[i % TILTS.length]}deg) scale(1.08)` }}
              >
                <img src={photo.thumbnail} alt="" className="h-full w-full object-cover" />
              </div>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 30, rotate: -6 }}
            animate={{ opacity: 1, y: 0, rotate: -2 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex max-h-[94%] max-w-full flex-col items-center bg-white p-3 pb-6 shadow-2xl sm:p-4 sm:pb-8"
          >
            <img src={FEATURED.src} alt={FEATURED.alt} className="aspect-[3/4] h-[50vh] min-h-0 max-w-full object-cover object-bottom" />
            <Heart className="mt-3 h-8 w-8 flex-none animate-pulse fill-love-lilac text-love-lilac-deep" aria-hidden="true" />
            <h2 id="welcome-title" className="text-gradient mt-1 font-display text-3xl font-bold sm:text-5xl">
              {COUPLE.title}
            </h2>
            <p className="mt-1 font-script text-2xl text-love-lilac-deep sm:text-3xl">{COUPLE.tagline}</p>
            <button
              type="button"
              autoFocus
              onClick={() => setOpen(false)}
              className="mt-4 flex-none rounded-full bg-love-gradient px-8 py-3.5 font-semibold text-slate-800 shadow-glow transition-transform duration-300 hover:scale-105"
            >
              Open our story
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
