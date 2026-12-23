/** Page-turn sound made with Web Audio, so there is no audio file to load. */

const VOLUME = 0.5;

let context: AudioContext | null = null;

/** A burst of filtered noise: the basic ingredient of anything that sounds like paper. */
function noise(ctx: AudioContext, start: number, length: number, from: number, to: number, peak: number) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  // Uneven loudness from sample to sample gives the crackle of a real sheet.
  let grain = 1;
  for (let i = 0; i < samples.length; i += 1) {
    if (i % 300 === 0) grain = 0.4 + Math.random() * 0.6;
    samples[i] = (Math.random() * 2 - 1) * grain;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(peak * VOLUME, start + length * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);

  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

/**
 * A swish as the page lifts and a soft tap as it lands.
 * Call it from a click, swipe or key press, or the browser will keep it silent.
 * @param landing seconds until the page comes to rest
 */
export function playPageTurn(landing: number) {
  try {
    context ??= new AudioContext();
    void context.resume();
    const now = context.currentTime;
    noise(context, now, 0.55, 900, 4200, 0.7);
    if (landing > 0) noise(context, now + landing, 0.14, 700, 250, 0.9);
  } catch {
    // No Web Audio: the page simply turns quietly.
  }
}
