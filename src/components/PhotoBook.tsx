import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Heart, MapPin } from 'lucide-react';
import { COUPLE, GALLERY_FILTERS, PHOTOS, type GalleryFilter, type Photo } from '../data/galleryData';
import { formatDate } from '../utils/date';
import { playPageTurn } from '../utils/pageSound';

type Direction = 1 | -1;

interface Turn {
  to: number;
  dir: Direction;
}

const SWIPE_PX = 45;
// A gentle ease, so the cover stays in view through the whole swing.
const OPENING = { duration: 3.3, ease: [0.4, 0.1, 0.6, 0.9] as const };
/** Each album's own cover: the photo on the front and the colour of the binding. */
const COVERS: Record<GalleryFilter, { photoId: string; color: string }> = {
  all: { photoId: 'hongkong-08', color: 'from-love-sky to-love-lilac' },
  boracay: { photoId: 'boracay-01', color: 'from-[#FFD9A0] to-[#FFB3CD]' },
  hongkong: { photoId: 'hongkong-07', color: 'from-[#FFB3CD] to-love-lilac' },
  prenup: { photoId: 'prenup-06', color: 'from-[#C9EBC0] to-[#FFF0C2]' },
  wedding: { photoId: 'wedding-08', color: 'from-[#FFF7E3] to-[#F3D9A4]' },
  palawan: { photoId: 'palawan-02', color: 'from-[#A8EBE0] to-love-sky' },
  newyear: { photoId: 'newyear-05', color: 'from-[#FFE08A] to-[#D9C6F5]' },
  camotes: { photoId: 'camotes-06', color: 'from-love-sky to-[#B9F0D6]' },
  cebusafari: { photoId: 'cebusafari-08', color: 'from-[#CDEB9E] to-[#A8E6D9]' },
};
const TURN = { duration: 2, ease: [0.45, 0.05, 0.25, 1] as const };

const BURST_PIECES = ['✦', '♥', '✧', '✿', '♥', '✦'];
const BURST_COLORS = ['#90D5FF', '#DFC5FE', '#8B5CD6', '#FFB3CD', '#FFD76A'];
const BURST_SIZE = 18;

/** Hearts, petals and sparkles that fly out of the spine on every page turn. */
function Burst({ dir, delay = 0 }: { dir: Direction; delay?: number }) {
  // Chosen once per turn, so a re-render does not reshuffle pieces in mid-air.
  const [pieces] = useState(() =>
    Array.from({ length: BURST_SIZE }, (_, i) => ({
      shape: BURST_PIECES[i % BURST_PIECES.length],
      color: BURST_COLORS[i % BURST_COLORS.length],
      size: 14 + Math.random() * 18,
      top: 10 + Math.random() * 80,
      x: -dir * (40 + Math.random() * 260) + (Math.random() - 0.5) * 120,
      y: (Math.random() - 0.7) * 180,
      spin: (Math.random() - 0.5) * 360,
      delay: delay + 0.15 + Math.random() * 0.5,
    })),
  );

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
      {pieces.map((piece, i) => (
        <motion.span
          key={i}
          className="absolute left-1/2 leading-none drop-shadow"
          style={{ top: `${piece.top}%`, fontSize: piece.size, color: piece.color }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 1, 1, 0], scale: [0, 1.3, 1, 0.4], x: piece.x, y: piece.y, rotate: piece.spin }}
          transition={{ duration: 1.5, delay: piece.delay, ease: 'easeOut' }}
        >
          {piece.shape}
        </motion.span>
      ))}
    </div>
  );
}

/** A folded page corner that peels further on hover. */
function Corner({ side, onTurn }: { side: 'left' | 'right'; onTurn: () => void }) {
  const left = side === 'left';
  return (
    <button
      type="button"
      onClick={onTurn}
      aria-label={left ? 'Previous page' : 'Next page'}
      className={`group absolute bottom-0 z-[6] h-16 w-16 ${left ? 'left-0' : 'right-0'}`}
    >
      <span
        className={`absolute bottom-0 h-10 w-10 shadow-lg transition-all duration-300 group-hover:h-16 group-hover:w-16 group-focus-visible:h-16 group-focus-visible:w-16 ${
          left
            ? 'left-0 rounded-bl-xl rounded-tr-xl bg-[linear-gradient(45deg,#90D5FF_0%,#DFC5FE_49%,#ffffff_50%,#ece6f7_100%)]'
            : 'right-0 rounded-br-xl rounded-tl-xl bg-[linear-gradient(315deg,#90D5FF_0%,#DFC5FE_49%,#ffffff_50%,#ece6f7_100%)]'
        }`}
      />
    </button>
  );
}

/** Two facing pages on wide screens, a single page on phones. */
function usePagesPerView(): 1 | 2 {
  const [query] = useState(() => window.matchMedia('(min-width: 768px)'));
  const [wide, setWide] = useState(query.matches);
  useEffect(() => {
    const update = () => setWide(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, [query]);
  return wide ? 2 : 1;
}

function Page({ photo, number, side, onOpen }: {
  photo: Photo | undefined;
  number: number;
  side: 'left' | 'right';
  onOpen?: (index: number) => void;
}) {
  const shade = side === 'left' ? 'bg-gradient-to-l rounded-l-xl' : 'bg-gradient-to-r rounded-r-xl';
  return (
    <div className={`relative flex h-full w-full flex-col bg-[#fffdf8] p-4 sm:p-6 ${side === 'left' ? 'rounded-l-xl' : 'rounded-r-xl'}`}>
      {/* Shadow falling into the spine. */}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${shade} from-slate-900/10 via-transparent via-15% to-transparent`} />

      {photo ? (
        <>
          <button
            type="button"
            onClick={() => onOpen?.(number)}
            aria-label={`Open “${photo.title}”`}
            className="group relative min-h-0 flex-1"
          >
            <img
              src={photo.thumbnail}
              alt={photo.alt}
              draggable={false}
              className="absolute inset-0 m-auto max-h-full max-w-full rotate-[-1deg] border-[6px] border-white object-contain shadow-lg transition-transform duration-500 group-hover:rotate-0 group-hover:scale-[1.03]"
            />
          </button>
          <div className="pt-3 text-center">
            <h3 className="font-script text-2xl leading-tight text-love-lilac-deep sm:text-3xl">{photo.title}</h3>
            <p className="mt-1 line-clamp-2 text-xs text-slate-600 sm:text-sm">{photo.caption}</p>
            <p className="mt-2 flex items-center justify-center gap-2 text-[0.7rem] text-slate-400">
              {formatDate(photo.date, 'short')}
              {photo.location && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <MapPin className="h-3 w-3 flex-none" aria-hidden="true" />
                  <span className="truncate">{photo.location}</span>
                </span>
              )}
            </p>
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <Heart className="h-8 w-8 fill-love-lilac text-love-lilac-deep" aria-hidden="true" />
          <p className="mt-3 font-script text-3xl text-love-lilac-deep">To be continued&hellip;</p>
        </div>
      )}
    </div>
  );
}

/** The album before it is opened. Tapping it swings the cover over to reveal the first pages. */
function ClosedBook({ album, photos, per, onOpened }: {
  album: GalleryFilter;
  photos: readonly Photo[];
  per: 1 | 2;
  onOpened: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const [opening, setOpening] = useState(false);
  const wide = per === 2;
  const { photoId, color } = COVERS[album];
  const coverPhoto = PHOTOS.find(({ id }) => id === photoId) ?? photos[0];
  const title = album === 'all' ? COUPLE.title : GALLERY_FILTERS.find(({ id }) => id === album)?.label;

  const bookRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);

  const open = () => {
    if (reduceMotion) return onOpened();
    // Bring the whole book on screen, so none of the opening happens out of sight.
    bookRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    playPageTurn(OPENING.duration * 0.9);
    timers.current = [
      // Timed rather than tied to the cover's "animation complete" event, which also
      // fires when the idle wiggle is interrupted and would skip the whole opening.
      window.setTimeout(onOpened, OPENING.duration * 1000),
    ];
    setOpening(true);
  };

  return (
    <div className="mx-auto w-full" style={{ maxWidth: wide ? 'min(62rem, 125vh)' : '26rem' }}>
      {/* Closed, the book is half as wide, so it is shifted to sit in the middle. */}
      <motion.div
        ref={bookRef}
        className="p-2 sm:p-3"
        initial={{ opacity: 0, scale: 0.9, x: wide ? '-25%' : '0%' }}
        animate={{ opacity: 1, scale: opening ? [1, 1.05, 1] : 1, x: wide && !opening ? '-25%' : '0%' }}
        transition={opening ? OPENING : { duration: 0.6 }}
      >
        <div className={`perspective-book relative ${wide ? 'aspect-[3/2]' : 'aspect-[3/5]'}`}>
          {/* Back board and first page, waiting under the cover. */}
          <div className={`absolute inset-y-0 right-0 ${wide ? 'w-1/2' : 'w-full'}`}>
            <div className="absolute -inset-2 rounded-3xl bg-love-gradient-deep shadow-glow-lg sm:-inset-3" />
            <div className="relative h-full">
              <Page photo={photos[wide ? 1 : 0]} number={wide ? 1 : 0} side="right" />
            </div>
          </div>
          {/* Warm light spilling out as the cover lifts. */}
          {opening && (
            <motion.div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 right-0 z-[5] rounded-full bg-[radial-gradient(circle_at_left,#fff3c4_0%,transparent_70%)] ${wide ? 'w-1/2' : 'w-full'}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0] }}
              transition={OPENING}
            />
          )}

          {/* The cover: hinged on the spine, with the first left-hand page on its inside. */}
          <motion.div
            className={`preserve-3d absolute inset-y-0 right-0 z-10 ${wide ? 'w-1/2' : 'w-full'}`}
            style={{ transformOrigin: 'left center' }}
            animate={opening ? { rotateY: -180, z: [0, 90, 0] } : { rotateY: [0, -9, 0], z: 0 }}
            transition={opening ? OPENING : { duration: 1.2, repeat: Infinity, repeatDelay: 2.5 }}
          >
            <button
              type="button"
              onClick={open}
              disabled={opening}
              aria-label={`Open the ${title} photo book`}
              className={`backface-hidden absolute -inset-2 flex flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl bg-gradient-to-br ${color} p-6 text-center shadow-2xl sm:-inset-3 sm:p-10`}
            >
              <span aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-2xl border-2 border-white/70" />
              <span className="font-display text-2xl font-bold text-slate-800 sm:text-4xl">{title}</span>
              <img
                src={coverPhoto?.thumbnail}
                alt=""
                className="min-h-0 w-3/5 flex-1 rounded-t-full border-4 border-white object-cover shadow-lg"
              />
              <span className="font-script text-2xl text-slate-800">
                {photos.length} {photos.length === 1 ? 'memory' : 'memories'}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 text-sm font-semibold text-slate-700 shadow-md">
                <Heart className="h-4 w-4 animate-pulse fill-love-lilac text-love-lilac-deep" aria-hidden="true" />
                Tap to open
              </span>
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                initial={{ left: '-50%' }}
                animate={{ left: '130%' }}
                transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 2 }}
              />
            </button>
            {/* Inside of the cover. It carries its own binding, so the left half never pops in late. */}
            {wide ? (
              <div
                aria-hidden="true"
                className="backface-hidden absolute -bottom-2 -left-2 -top-2 right-0 rounded-l-3xl bg-love-gradient-deep py-2 pl-2 [transform:rotateY(180deg)] sm:-bottom-3 sm:-left-3 sm:-top-3 sm:py-3 sm:pl-3"
              >
                <Page photo={photos[0]} number={0} side="left" />
              </div>
            ) : (
              <div aria-hidden="true" className="backface-hidden absolute inset-0 rounded-xl bg-[#f6f0e6] [transform:rotateY(180deg)]" />
            )}
          </motion.div>
          {opening && (
            <>
              <Burst dir={1} delay={0.3} />
              <Burst dir={-1} delay={1.2} />
            </>
          )}
        </div>
      </motion.div>
      <p className="mt-4 text-center font-script text-xl text-love-lilac-deep">Our story is waiting inside&hellip;</p>
    </div>
  );
}

/** A flippable photo album. Turn pages with a page corner, arrow keys or a swipe. */
export default function PhotoBook({ album, photos, onOpen, closed, onClosedChange }: {
  album: GalleryFilter;
  photos: readonly Photo[];
  onOpen: (index: number) => void;
  closed: boolean;
  onClosedChange: (closed: boolean) => void;
}) {
  const per = usePagesPerView();
  const reduceMotion = useReducedMotion();
  // Index of the first photo on show, so the place is kept when the layout changes.
  const [first, setFirst] = useState(0);
  const [turn, setTurn] = useState<Turn | null>(null);
  const swipeStart = useRef<number | null>(null);
  const swiped = useRef(false);
  // The latest turn's burst, which outlives the turn itself.
  const [burst, setBurst] = useState<{ id: number; dir: Direction } | null>(null);

  const views = Math.max(1, Math.ceil(photos.length / per));
  const view = Math.min(Math.floor(first / per), views - 1);

  // A turn in progress no longer lines up if the layout switches.
  useEffect(() => setTurn(null), [per]);

  const goTo = (to: number) => {
    setTurn(null);
    setFirst(to * per);
  };
  const turnTo = (to: number) => {
    if (turn || to === view || to < 0 || to >= views) return;
    const dir: Direction = to > view ? 1 : -1;
    // With reduced motion the page changes at once, so there is no landing to hear.
    playPageTurn(reduceMotion ? 0 : TURN.duration * 0.85);
    if (reduceMotion) goTo(to);
    else {
      setTurn({ to, dir });
      setBurst((last) => ({ id: (last?.id ?? 0) + 1, dir }));
    }
  };
  const flip = (dir: Direction) => turnTo(view + dir);

  // Fetch the pages on either side so a turn never reveals a blank photo.
  useEffect(() => {
    photos.slice(Math.max(0, (view - 1) * per), (view + 2) * per).forEach((photo) => {
      new Image().src = photo.thumbnail;
    });
  }, [photos, view, per]);

  const page = (index: number, side: 'left' | 'right') => (
    <Page key={index} photo={photos[index]} number={index} side={side} onOpen={onOpen} />
  );

  /* While a page turns, the pages underneath already show what it will reveal. */
  const forward = turn?.dir === 1;
  const under = turn ? turn.to : view;
  const leftView = turn && forward ? view : under;
  const rightView = turn && !forward ? view : under;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') flip(1);
    else if (event.key === 'ArrowLeft') flip(-1);
    else return;
    event.preventDefault();
  };
  const onPointerDown = (event: PointerEvent) => {
    swipeStart.current = event.clientX;
    swiped.current = false;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (swipeStart.current === null) return;
    const distance = event.clientX - swipeStart.current;
    swipeStart.current = null;
    if (Math.abs(distance) < SWIPE_PX) return;
    swiped.current = true;
    flip(distance < 0 ? 1 : -1);
  };

  // The leaf is the sheet of paper in motion: a front face and a back face.
  let leaf = null;
  if (turn) {
    const onRight = per === 1 || forward;
    const front = per === 2 ? page(view * 2 + (forward ? 1 : 0), forward ? 'right' : 'left') : page(forward ? view : turn.to, 'right');
    const back = per === 2 ? page(turn.to * 2 + (forward ? 0 : 1), forward ? 'left' : 'right') : <div className="h-full w-full rounded-xl bg-[#f6f0e6]" />;
    // On a phone, turning back brings the previous page in from the left.
    const [start, end] = per === 2 ? [0, forward ? -180 : 180] : forward ? [0, -180] : [-180, 0];

    leaf = (
      <motion.div
        key={`${view}-${turn.to}`}
        className={`preserve-3d absolute inset-y-0 z-10 ${per === 1 ? 'inset-x-0' : onRight ? 'right-0 w-1/2' : 'left-0 w-1/2'}`}
        style={{ transformOrigin: onRight ? 'left center' : 'right center' }}
        // The sheet lifts off the book and bends a little on its way over.
        initial={{ rotateY: start, skewY: 0, z: 0 }}
        animate={{ rotateY: end, skewY: [0, onRight ? -4 : 4, 0], z: [0, 60, 0] }}
        transition={TURN}
        onAnimationComplete={() => goTo(turn.to)}
      >
        <div className="backface-hidden absolute inset-0 shadow-2xl">{front}</div>
        <div className="backface-hidden absolute inset-0 shadow-2xl [transform:rotateY(180deg)]">{back}</div>
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-slate-900"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.18, 0] }}
          transition={TURN}
        />
        {/* A glint of light sliding across the paper. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <motion.div
            className="absolute inset-y-0 w-2/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent"
            initial={{ left: '110%' }}
            animate={{ left: '-80%' }}
            transition={TURN}
          />
        </div>
      </motion.div>
    );
  }

  if (closed) {
    return (
      <ClosedBook
        album={album}
        photos={photos}
        per={per}
        onOpened={() => {
          setFirst(0);
          onClosedChange(false);
        }}
      />
    );
  }

  return (
    <div className="mx-auto w-full" style={{ maxWidth: per === 2 ? 'min(62rem, 125vh)' : '26rem' }}>
      {/* The whole book rocks toward the page being turned. */}
      <motion.div
        className="rounded-3xl bg-love-gradient-deep p-2 shadow-glow-lg sm:p-3"
        animate={turn ? { scale: [1, 1.025, 1], rotate: [0, turn.dir * -1.2, 0] } : { scale: 1, rotate: 0 }}
        transition={TURN}
      >
        <div
          role="group"
          aria-label="Photo book"
          tabIndex={0}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (swipeStart.current = null)}
          onClickCapture={(event) => {
            // The click that ends a swipe must not also open the photo.
            if (swiped.current) event.stopPropagation();
            swiped.current = false;
          }}
          className={`perspective-book relative touch-pan-y select-none ${per === 2 ? 'aspect-[3/2]' : 'aspect-[3/5]'}`}
        >
          <div className="flex h-full">
            {per === 2 ? (
              <>
                <div className="h-full w-1/2">{page(leftView * 2, 'left')}</div>
                <div className="h-full w-1/2 border-l border-slate-200">{page(rightView * 2 + 1, 'right')}</div>
              </>
            ) : (
              <div className="h-full w-full">{page(turn && !forward ? view : under, 'right')}</div>
            )}
          </div>
          {/* Shadow the lifted sheet casts on the pages below. */}
          {turn && (
            // Clipped so the moving shadow stays on the book.
            <div key={`shadow-${turn.to}`} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[5] overflow-hidden rounded-xl">
              <motion.div
                className="h-full w-full bg-gradient-to-r from-transparent via-slate-900/60 to-transparent"
                initial={{ opacity: 0, x: `${turn.dir * 30}%` }}
                animate={{ opacity: [0, 0.7, 0], x: `${turn.dir * -30}%` }}
                transition={TURN}
              />
            </div>
          )}
          {/* Curled corners: the way to turn the page, just like a real album. */}
          {view > 0 && <Corner side="left" onTurn={() => flip(-1)} />}
          {view < views - 1 && <Corner side="right" onTurn={() => flip(1)} />}
          {leaf}
          {burst && <Burst key={burst.id} dir={burst.dir} />}
        </div>
      </motion.div>

      <p className="mt-4 text-center font-script text-xl text-love-lilac-deep">
        Peel a corner or swipe to turn the page
      </p>
      <button
        type="button"
        onClick={() => {
          setTurn(null);
          setBurst(null);
          onClosedChange(true);
        }}
        className="mx-auto mt-2 block rounded-full px-3 py-1 text-sm text-slate-500 underline-offset-4 hover:text-love-lilac-deep hover:underline"
      >
        Close the book
      </button>
    </div>
  );
}
