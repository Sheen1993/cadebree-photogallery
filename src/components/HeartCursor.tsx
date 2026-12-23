import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

const CLICKABLE = 'a, button, [role="button"], input, select, textarea, label, summary';
const TRAIL_COLORS = ['#90D5FF', '#DFC5FE', '#8B5CD6', '#FFB3CD', '#FFD76A'];
/** Round cut-outs of our faces, used as the glitter: public/glitter-faces/face-N.png. */
const FACES = Array.from({ length: 9 }, (_, i) => `${import.meta.env.BASE_URL}glitter-faces/face-${i + 1}.png`);
let nextFace = 0;
const GLITTERS_PER_STEP = 1;
/** Milliseconds between sparkles while the pointer rests. */
const IDLE_SPARKLE_MS = 250;
/** Pixels the pointer travels between two bursts of glitter. */
const TRAIL_GAP = 24;
const HEART_PATH =
  'M12 21s-7.5-4.6-9.5-9.3C1 8.2 3.2 4.5 6.8 4.5c2.1 0 3.9 1.2 5.2 3 1.3-1.8 3.1-3 5.2-3 3.6 0 5.8 3.7 4.3 7.2C19.5 16.4 12 21 12 21z';

const pick = (items: readonly string[], fallback: string) =>
  items[Math.floor(Math.random() * items.length)] ?? fallback;

/** Scatters one piece of glitter that twinkles, drifts down and removes itself. */
function spawnGlitter(layer: HTMLElement, x: number, y: number) {
  const glitter = document.createElement('img');
  const color = pick(TRAIL_COLORS, '#DFC5FE');
  // In turn rather than at random, so neighbouring faces are never the same.
  glitter.src = FACES[nextFace++ % FACES.length] ?? '';
  glitter.alt = '';
  glitter.className = 'absolute rounded-full';
  glitter.style.left = `${x + (Math.random() - 0.5) * 16}px`;
  glitter.style.top = `${y + (Math.random() - 0.5) * 16}px`;
  const size = 18 + Math.random() * 18;
  glitter.style.width = `${size}px`;
  glitter.style.height = `${size}px`;
  // A coloured halo keeps it sparkly.
  glitter.style.boxShadow = `0 0 0 1.5px white, 0 0 8px 3px ${color}`;
  layer.appendChild(glitter);

  const dx = (Math.random() - 0.5) * 70;
  const dy = (Math.random() - 0.3) * 60;
  const spin = (Math.random() - 0.5) * 90;
  const at = (share: number, scale: number) =>
    `translate(calc(-50% + ${dx * share}px), calc(-50% + ${dy * share}px)) scale(${scale}) rotate(${spin * share}deg)`;

  glitter.animate(
    [
      { opacity: 1, transform: at(0, 0.4) },
      { opacity: 1, transform: at(0.4, 1.2), offset: 0.3 },
      { opacity: 0.85, transform: at(0.7, 0.8), offset: 0.7 },
      { opacity: 0, transform: at(1, 0.2) },
    ],
    { duration: 2000 + Math.random() * 1500, easing: 'ease-out' },
  ).onfinish = () => glitter.remove();
}

/**
 * Replaces the mouse pointer with a heart, a soft ring that follows it and a
 * trail of glittering little faces. Touch screens keep their normal behaviour.
 */
export default function HeartCursor() {
  const reduceMotion = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [pressed, setPressed] = useState(false);
  const trailRef = useRef<HTMLDivElement>(null);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const ringX = useSpring(x, { stiffness: 320, damping: 28, mass: 0.6 });
  const ringY = useSpring(y, { stiffness: 320, damping: 28, mass: 0.6 });

  useEffect(() => {
    const query = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setEnabled(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.classList.add('has-heart-cursor');
    // Fetch the faces up front so the first ones are not blank.
    FACES.forEach((src) => {
      new Image().src = src;
    });
    let last = { x: 0, y: 0 };
    // True while the mouse is over the page.
    let present = false;
    let movedAt = 0;

    const idle = window.setInterval(() => {
      if (!present || reduceMotion || document.hidden || !trailRef.current) return;
      if (performance.now() - movedAt < IDLE_SPARKLE_MS) return;
      spawnGlitter(trailRef.current, x.get(), y.get());
    }, IDLE_SPARKLE_MS);

    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        present = false;
        return setVisible(false);
      }
      present = true;
      movedAt = performance.now();
      const { clientX, clientY } = event;
      x.set(clientX);
      y.set(clientY);
      setVisible(true);
      if (!reduceMotion && trailRef.current && Math.hypot(clientX - last.x, clientY - last.y) > TRAIL_GAP) {
        last = { x: clientX, y: clientY };
        for (let i = 0; i < GLITTERS_PER_STEP; i += 1) spawnGlitter(trailRef.current, clientX, clientY);
      }
    };
    const over = (event: PointerEvent) =>
      setHovering(event.target instanceof Element && event.target.closest(CLICKABLE) !== null);
    const down = () => setPressed(true);
    const up = () => setPressed(false);
    const leave = () => {
      present = false;
      setVisible(false);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerover', over);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    root.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);

    return () => {
      root.classList.remove('has-heart-cursor');
      window.clearInterval(idle);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerover', over);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      root.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
    };
  }, [enabled, reduceMotion, x, y]);

  if (!enabled) return null;

  return createPortal(
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[100] overflow-hidden transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div ref={trailRef} />

      {/* Ring that trails behind and blooms over anything clickable. */}
      <motion.div className="absolute left-0 top-0" style={{ x: reduceMotion ? x : ringX, y: reduceMotion ? y : ringY }}>
        <motion.div
          animate={reduceMotion ? undefined : { opacity: [1, 0.45, 1] }}
          transition={{ duration: 1.6, repeat: Infinity }}
        >
          <div
            className={`-ml-5 -mt-5 h-10 w-10 rounded-full border-2 transition-all duration-300 ease-out ${
              hovering
                ? 'scale-150 border-love-lilac-deep/70 bg-love-lilac/30 shadow-glow'
                : 'scale-100 border-love-sky-deep/50 bg-transparent'
            } ${pressed ? '!scale-75' : ''}`}
          />
        </motion.div>
      </motion.div>

      {/* The heart itself sits exactly on the pointer. */}
      <motion.div className="absolute left-0 top-0" style={{ x, y }}>
        <motion.svg
          viewBox="0 0 24 24"
          className="-ml-3 -mt-3 h-6 w-6 drop-shadow-md"
          animate={{
            scale: pressed ? 0.7 : reduceMotion ? 1 : hovering ? [1, 1.35, 1] : [1, 1.18, 1],
            rotate: hovering ? -12 : 0,
          }}
          transition={{
            scale: { duration: hovering ? 0.7 : 1.2, repeat: pressed || reduceMotion ? 0 : Infinity },
          }}
        >
          <defs>
            <linearGradient id="heart-cursor-fill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2F8FCB" />
              <stop offset="100%" stopColor="#8B5CD6" />
            </linearGradient>
          </defs>
          <path d={HEART_PATH} fill="url(#heart-cursor-fill)" stroke="white" strokeWidth="1.5" />
        </motion.svg>
      </motion.div>
    </div>,
    document.body,
  );
}
