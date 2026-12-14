type MelodyNote = [midi: number, beats: number];

interface Carol {
  name: string;
  tempo: number;
  notes: MelodyNote[];
}

// Public-domain carols synthesized with the Web Audio API. No external audio
// files are fetched, so the Christmas skin stays private and offline-friendly.
const CAROLS: Carol[] = [
  {
    name: 'Jingle Bells',
    tempo: 152,
    notes: [
      [64, 1], [64, 1], [64, 1], [64, 1], [64, 1], [64, 1], [64, 1], [67, 1], [60, 1], [62, 1], [64, 2],
      [65, 1], [65, 1], [65, 1], [65, 1], [65, 1], [64, 1], [64, 1], [64, 1], [64, 1], [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2],
      [64, 1], [64, 1], [64, 1], [64, 1], [64, 1], [64, 1], [67, 1], [60, 1], [62, 1], [64, 2],
      [65, 1], [65, 1], [65, 1], [65, 1], [65, 1], [64, 1], [64, 1], [64, 1], [67, 1], [67, 1], [65, 1], [62, 1], [60, 2], [0, 2],
    ],
  },
  {
    name: 'Deck the Halls',
    tempo: 168,
    notes: [
      [65, 1], [65, 1], [65, 1], [65, 1], [65, 1], [64, 1], [65, 1], [67, 1],
      [69, 1], [69, 1], [69, 1], [69, 1], [69, 1], [67, 1], [69, 1], [70, 1],
      [72, 1], [72, 1], [72, 1], [72, 1], [69, 1], [67, 1], [65, 1], [67, 1],
      [69, 1], [69, 1], [67, 1], [65, 1], [65, 2], [0, 1],
    ],
  },
  {
    name: 'Silent Night',
    tempo: 88,
    notes: [
      [67, 1.5], [69, 0.5], [67, 1], [64, 2],
      [67, 1.5], [69, 0.5], [67, 1], [64, 2],
      [62, 1.5], [64, 0.5], [62, 1], [59, 2],
      [60, 1.5], [62, 0.5], [60, 1], [55, 2],
      [64, 1.5], [67, 0.5], [64, 1], [62, 2],
      [60, 1.5], [62, 0.5], [60, 1], [55, 2],
      [0, 1],
    ],
  },
];

const midiToFrequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

class ChristmasMusicService {
  private audio: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private songIndex = 0;
  private playing = false;
  private scheduled = false;
  private listeners = new Set<() => void>();

  isPlaying(): boolean {
    return this.playing;
  }

  start(): void {
    if (this.playing || typeof window === 'undefined') return;
    const AudioContextCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;

    const audio = new AudioContextCtor({ latencyHint: 'interactive' });
    const master = audio.createGain();
    master.gain.setValueAtTime(0.0001, audio.currentTime);
    master.gain.exponentialRampToValueAtTime(0.38, audio.currentTime + 0.35);
    const compressor = audio.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.22;
    master.connect(compressor);
    compressor.connect(audio.destination);

    this.audio = audio;
    this.master = master;
    this.playing = true;
    this.scheduled = false;
    this.songIndex = 0;
    this.notify();

    const begin = () => {
      if (this.audio !== audio || this.scheduled) return;
      this.scheduled = true;
      this.scheduleSong();
    };
    void audio
      .resume()
      .then(begin)
      .catch(() => {
        if (this.audio === audio) {
          this.playing = false;
          this.notify();
        }
      });
  }

  stop(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.audio) {
      void this.audio.close().catch(() => {});
      this.audio = null;
      this.master = null;
    }
    this.scheduled = false;
    if (this.playing) {
      this.playing = false;
      this.notify();
    }
  }

  toggle(): void {
    if (this.playing) this.stop();
    else this.start();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  currentCarol(): string {
    return CAROLS[this.songIndex % CAROLS.length]?.name ?? CAROLS[0].name;
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener());
  }

  private scheduleSong(): void {
    const audio = this.audio;
    const master = this.master;
    if (!audio || !master || !this.playing) return;
    const carol = CAROLS[this.songIndex % CAROLS.length];
    const secondsPerBeat = 60 / carol.tempo;
    let time = audio.currentTime + 0.22;
    for (const [midi, beats] of carol.notes) {
      const seconds = beats * secondsPerBeat;
      if (midi > 0) this.scheduleNote(midi, time, seconds * 0.92, master);
      time += seconds;
    }
    const remainingMs = Math.max(500, (time - audio.currentTime) * 1000 - 350);
    this.songIndex += 1;
    this.timer = setTimeout(() => this.scheduleSong(), remainingMs);
  }

  private scheduleNote(midi: number, at: number, duration: number, master: GainNode): void {
    const audio = this.audio;
    if (!audio) return;
    const envelope = audio.createGain();
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(0.7, at + 0.01);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.1, duration));
    envelope.connect(master);

    const voice = audio.createOscillator();
    voice.type = 'triangle';
    voice.frequency.setValueAtTime(midiToFrequency(midi), at);
    voice.connect(envelope);
    voice.start(at);
    voice.stop(at + Math.max(0.12, duration) + 0.03);

    // Octave shimmer: the "bells" of the reference theme.
    const sparkle = audio.createOscillator();
    const sparkleGain = audio.createGain();
    sparkle.type = 'sine';
    sparkle.frequency.setValueAtTime(midiToFrequency(midi) * 2, at);
    sparkleGain.gain.setValueAtTime(0.16, at);
    sparkleGain.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.08, duration) * 0.65);
    sparkle.connect(sparkleGain);
    sparkleGain.connect(envelope);
    sparkle.start(at);
    sparkle.stop(at + Math.max(0.1, duration) + 0.03);

    // Fast high partial for the bell attack.
    const bell = audio.createOscillator();
    const bellGain = audio.createGain();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(midiToFrequency(midi) * 2.76, at);
    bellGain.gain.setValueAtTime(0.09, at);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.06, duration) * 0.4);
    bell.connect(bellGain);
    bellGain.connect(envelope);
    bell.start(at);
    bell.stop(at + Math.max(0.08, duration) + 0.03);
  }
}

export const christmasMusic = new ChristmasMusicService();
