import { useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Heart, Images } from 'lucide-react';
import { ALBUMS, GALLERY_FILTERS, PHOTOS, type GalleryFilter, type Photo } from '../data/galleryData';
import PhotoBook from './PhotoBook';
import PhotoModal, { type SlideDirection } from './PhotoModal';
import SectionHeading from './SectionHeading';

interface LightboxState {
  index: number;
  direction: SlideDirection;
}

function countByFilter(photos: readonly Photo[]): Record<GalleryFilter, number> {
  const counts = Object.fromEntries(ALBUMS.map((album) => [album.id, 0])) as Record<GalleryFilter, number>;
  counts.all = photos.length;
  photos.forEach((photo) => {
    counts[photo.album] += 1;
  });
  return counts;
}

function FilterBar({
  active,
  counts,
  onChange,
}: {
  active: GalleryFilter;
  counts: Record<GalleryFilter, number>;
  onChange: (filter: GalleryFilter) => void;
}) {
  return (
    <div className="no-scrollbar -mx-4 mb-4 overflow-x-auto px-4 pb-6 pt-2 sm:mx-0 sm:px-0">
      <div
        role="group"
        aria-label="Filter photos by category"
        className="glass-card mx-auto flex w-max gap-1 rounded-full p-1.5 sm:w-fit sm:max-w-full sm:flex-wrap sm:justify-center sm:rounded-3xl"
      >
        {GALLERY_FILTERS.map((filter) => {
          const isActive = filter.id === active;
          return (
            <button
              key={filter.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onChange(filter.id)}
              className={`relative whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors duration-300 ${
                isActive ? 'text-slate-800' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="active-filter"
                  className="absolute inset-0 rounded-full bg-love-gradient shadow-glow"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              )}
              <span className="relative flex items-center gap-2">
                {filter.label}
                <span
                  className={`rounded-full px-1.5 text-[0.7rem] tabular-nums ${
                    isActive ? 'bg-white/70 text-slate-700' : 'bg-slate-200/70 text-slate-500'
                  }`}
                >
                  {counts[filter.id]}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function Gallery() {
  const [filter, setFilter] = useState<GalleryFilter>('all');
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  // Every album is its own book; choosing another one hands you that book, still shut.
  const [openBook, setOpenBook] = useState<GalleryFilter | null>(null);

  const counts = useMemo(() => countByFilter(PHOTOS), []);
  const photos = useMemo(
    () => (filter === 'all' ? PHOTOS : PHOTOS.filter((photo) => photo.album === filter)),
    [filter],
  );

  const closeLightbox = useCallback(() => setLightbox(null), []);
  const navigate = useCallback(
    (step: SlideDirection) =>
      setLightbox((current) =>
        current ? { index: (current.index + step + photos.length) % photos.length, direction: step } : current,
      ),
    [photos.length],
  );

  return (
    <section id="gallery" aria-labelledby="gallery-title" className="relative isolate scroll-mt-4 px-4 py-24 sm:px-6 sm:py-32">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/4 -z-10 mx-auto h-[40rem] max-w-5xl rounded-full bg-gradient-to-r from-love-sky/20 via-love-lilac/25 to-love-sky/20 blur-3xl"
      />

      <SectionHeading
        id="gallery-title"
        icon={Camera}
        eyebrow="Our Gallery"
        title="Moments We Treasure"
        subtitle="Every picture tells a little piece of our story. Flip through our photo book, and tap any photo to relive the memory behind it."
      />

      <div className="mx-auto max-w-7xl">
        <FilterBar active={filter} counts={counts} onChange={(next) => {
          setOpenBook(null);
          setFilter(next);
        }} />

        <p className="mb-6 flex items-center justify-center gap-2 text-sm text-slate-500" aria-live="polite">
          <Images className="h-4 w-4 text-love-sky-deep" aria-hidden="true" />
          Showing {photos.length} {photos.length === 1 ? 'memory' : 'memories'}
        </p>

        <AnimatePresence mode="wait">
          <motion.div
            key={filter}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.3 } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
          >
            {photos.length > 0 ? (
              <PhotoBook
                photos={photos}
                onOpen={(index) => setLightbox({ index, direction: 1 })}
                album={filter}
                closed={openBook !== filter}
                onClosedChange={(closed) => setOpenBook(closed ? null : filter)}
              />
            ) : (
              <div className="glass-card mx-auto flex max-w-md flex-col items-center rounded-3xl p-10 text-center">
                <Heart className="h-8 w-8 fill-love-lilac text-love-lilac-deep" aria-hidden="true" />
                <p className="mt-4 font-display text-xl text-slate-700">More memories coming soon&hellip;</p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {createPortal(
        <AnimatePresence>
          {lightbox && (
            <PhotoModal
              key="photo-modal"
              photos={photos}
              index={lightbox.index}
              direction={lightbox.direction}
              onClose={closeLightbox}
              onNavigate={navigate}
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </section>
  );
}
