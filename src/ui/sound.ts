/** Every sound is made on the spot, so there are no sound files. */
import type { Hand } from "../types";

let audio: AudioContext | undefined;
/** Browsers keep a page silent until its first click or key. */
const context = (): AudioContext => {
  audio ??= new AudioContext();
  if (audio.state !== "running") {
    void audio.resume();
    addEventListener("touchend", () => void audio!.resume(), { once: true }); // an iPhone allows it when a tap ends, not when it starts
  }
  return audio;
};
for (const event of ["keydown", "pointerdown"]) addEventListener(event, () => falling && context());

const noise = () => Math.random() * 2 - 1;
function record(ctx: AudioContext, channels: number, seconds: number, write: (data: Float32Array<ArrayBuffer>) => void): AudioBuffer {
  const buffer = ctx.createBuffer(channels, ctx.sampleRate * seconds, ctx.sampleRate);
  for (let i = 0; i < channels; i++) write(buffer.getChannelData(i));
  return buffer;
}

/** Each hand is heard on its own side. */
const SIDE: Record<Hand, number> = { L: -0.45, R: 0.45 };
let hiss: AudioBuffer | undefined;

/** A click for a hit, a knock for a slip, two notes for a finished line. */
export function play(kind: "hit" | "slip" | "done", hand: Hand): void {
  const ctx = context();
  const now = ctx.currentTime;
  hiss ??= record(ctx, 1, 0.1, (data) => data.forEach((_, i) => (data[i] = noise())));

  /** Something that sounds, through a volume that falls away, from one side. */
  const sound = (source: AudioBufferSourceNode | OscillatorNode, volume: number, length: number, side: number, at = now, filter?: BiquadFilterNode) => {
    const gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    const out = new StereoPannerNode(ctx, { pan: side });
    (filter ? source.connect(filter) : source).connect(gain).connect(out).connect(ctx.destination);
    source.start(at);
    source.stop(at + length);
  };
  const tone = (frequency: number) => new OscillatorNode(ctx, { frequency });
  const click = () => new AudioBufferSourceNode(ctx, { buffer: hiss!, playbackRate: 0.9 + Math.random() * 0.2 }); // no two alike

  if (kind === "slip") {
    sound(click(), 0.3, 0.07, SIDE[hand], now, new BiquadFilterNode(ctx, { type: "lowpass", frequency: 350 }));
    sound(tone(95), 0.35, 0.09, SIDE[hand]);
    return;
  }
  sound(click(), 0.16, 0.03, SIDE[hand], now, new BiquadFilterNode(ctx, { type: "bandpass", frequency: 2600, Q: 0.8 }));
  sound(tone(190), 0.12, 0.04, SIDE[hand]);
  if (kind === "done") {
    sound(tone(587.3), 0.09, 0.35, SIDE.L, now + 0.05);
    sound(tone(880), 0.09, 0.5, SIDE.R, now + 0.14);
  }
}

let shower: AudioBuffer | undefined;
let falling: { source: AudioBufferSourceNode; volume: GainNode } | undefined;

/** Starts the rain, or lets it stop. */
export function rain(on: boolean): void {
  if (on === !!falling) return;
  const ctx = context();
  const now = ctx.currentTime;
  if (falling) {
    const { source, volume } = falling;
    falling = undefined;
    volume.gain.setTargetAtTime(0, now, 0.25);
    source.stop(now + 1.5);
    source.onended = () => !falling && void ctx.suspend(); // a silent engine still uses power
    return;
  }
  shower ??= record(ctx, 2, 12, pour(ctx.sampleRate));
  const source = new AudioBufferSourceNode(ctx, { buffer: shower, loop: true });
  const volume = new GainNode(ctx, { gain: 0 });
  source.connect(new BiquadFilterNode(ctx, { type: "highpass", frequency: 180 })).connect(volume).connect(ctx.destination);
  source.start();
  volume.gain.setTargetAtTime(0.22, now, 0.8);
  falling = { source, volume };
}

/** A soft wash with single drops falling in it, as one loop without a seam. */
const pour = (rate: number) => (data: Float32Array<ArrayBuffer>) => {
  let low = 0;
  let high = 0;
  // One second longer than the loop. The extra second fades out over the start.
  const wash = Array.from({ length: data.length + rate }, () => {
    const now = noise();
    low += 0.02 * (now - low);
    high += 0.35 * (now - high);
    return 0.22 * high + 0.8 * low;
  });
  data.forEach((_, i) => {
    const over = i / rate;
    data[i] = over < 1 ? wash[i]! * Math.sqrt(over) + wash[data.length + i]! * Math.sqrt(1 - over) : wash[i]!;
  });
  for (let drops = (data.length / rate) * 70; drops > 0; drops--) {
    const from = Math.floor(Math.random() * data.length);
    const pitch = (2 * Math.PI * (900 + 4200 * Math.random() ** 2)) / rate;
    const loud = 0.03 + 0.25 * Math.random() ** 6;
    const length = rate * (0.004 + 0.012 * Math.random());
    for (let i = 0; i < 6 * length; i++) data[(from + i) % data.length]! += loud * Math.sin(pitch * i) * Math.exp(-i / length);
  }
};
