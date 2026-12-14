class BirthdayAudio {
  constructor(config = {}) {
    this.tracks = {
      A: {
        src: (config.trackA && config.trackA.src) || config.src || "",
        title: (config.trackA && config.trackA.title) || config.trackTitle || "Lagu A",
        available: null,
        el: null,
        buffer: null,
        loadPromise: null,
        sourceNode: null,
        startedAt: 0,
        pauseOffset: 0,
      },
      B: {
        src: (config.trackB && config.trackB.src) || "",
        title: (config.trackB && config.trackB.title) || "Lagu B",
        available: null,
        el: null,
        buffer: null,
        loadPromise: null,
        sourceNode: null,
        startedAt: 0,
        pauseOffset: 0,
      },
    };
    this.activeTrackKey = "A";
    this.fallbackSynth = config.fallbackSynth !== false;
    this.targetVolume = typeof config.volume === "number" ? config.volume : 0.45;
    this.duckRatio = 1;

    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;

    this.isPlaying = false;
    this.isFadingOut = false;
    this.loopTimer = null;
    this.noteTimers = [];
    this.fadeRafId = null;
    this.fadeFinishTimer = null;
  }

  getActiveTrack() {
    return this.tracks[this.activeTrackKey] || this.tracks.A;
  }

  setTrack(trackKey) {
    if (trackKey !== "A" && trackKey !== "B") return;
    if (this.activeTrackKey === trackKey) return;
    if (this.isPlaying) {
      this.pauseMusic();
    }
    this.activeTrackKey = trackKey;
    this.duckRatio = 1;
    const nextTrack = this.tracks[trackKey];
    if (nextTrack) {
      nextTrack.pauseOffset = 0;
    }
  }

  getEffectiveVolume() {
    return Math.max(0, Math.min(1, this.targetVolume * this.duckRatio));
  }

  setDuck(ratio = 1, durationMs = 450) {
    const clamped = Math.max(0.05, Math.min(1, Number(ratio) || 1));
    this.duckRatio = clamped;
    if (!this.isPlaying || this.isFadingOut) return;

    const nextVol = this.getEffectiveVolume();
    const track = this.getActiveTrack();
    if (track.el && !track.el.paused) {
      this.rampElementVolume(track.el, track.el.volume, nextVol, durationMs);
      return;
    }

    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      const durSec = Math.max(durationMs / 1000, 0.08);
      const currentGain = Math.max(this.musicGain.gain.value, 0.0001);
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(currentGain, now);
      this.musicGain.gain.linearRampToValueAtTime(Math.max(nextVol, 0.0001), now + durSec);
    }
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.0001;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.56;
      this.sfxGain.connect(this.masterGain);
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  cancelFade() {
    if (this.fadeRafId) {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
    if (this.fadeFinishTimer) {
      clearTimeout(this.fadeFinishTimer);
      this.fadeFinishTimer = null;
    }
    this.isFadingOut = false;
  }

  decodeAudioBuffer(ctx, arrayBuffer) {
    return new Promise((resolve, reject) => {
      const copy = arrayBuffer.slice(0);
      const maybePromise = ctx.decodeAudioData(copy, resolve, reject);
      if (maybePromise && typeof maybePromise.then === "function") {
        maybePromise.then(resolve, reject);
      }
    });
  }

  async preloadTrack(trackKey = this.activeTrackKey) {
    const track = this.tracks[trackKey];
    if (!track || !track.src) {
      if (track) track.available = false;
      return null;
    }
    if (track.buffer) return track.buffer;
    if (track.loadPromise) return track.loadPromise;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    track.loadPromise = (async () => {
      try {
        const res = await fetch(track.src, { cache: "force-cache" });
        const contentType = (res.headers.get("content-type") || "").toLowerCase();
        if (!res.ok || contentType.includes("text/html")) {
          track.available = false;
          return null;
        }
        const arrayBuf = await res.arrayBuffer();
        const decoded = await this.decodeAudioBuffer(ctx, arrayBuf);
        track.buffer = decoded;
        track.available = true;
        return decoded;
      } catch (_) {
        track.available = false;
        return null;
      } finally {
        track.loadPromise = null;
      }
    })();

    return track.loadPromise;
  }

  async checkCustomFile(trackKey = this.activeTrackKey) {
    const buf = await this.preloadTrack(trackKey);
    return Boolean(buf);
  }

  stopBufferSource(track, saveOffset = true) {
    if (!track || !track.sourceNode) return;
    if (saveOffset && this.ctx && track.buffer && track.buffer.duration > 0) {
      const elapsed = Math.max(0, this.ctx.currentTime - track.startedAt);
      track.pauseOffset = elapsed % track.buffer.duration;
    }
    try {
      track.sourceNode.stop();
    } catch (_) {}
    try {
      track.sourceNode.disconnect();
    } catch (_) {}
    track.sourceNode = null;
  }

  startBufferLoop(track, fadeDurationMs = 1300) {
    const ctx = this.ensureContext();
    if (!ctx || !track || !track.buffer) return false;

    this.stopBufferSource(track, false);
    this.clearTimers();

    const source = ctx.createBufferSource();
    source.buffer = track.buffer;
    source.loop = true;
    source.connect(this.musicGain);

    const duration = track.buffer.duration || 1;
    const offset = ((track.pauseOffset || 0) % duration + duration) % duration;
    const now = ctx.currentTime;
    const durSec = Math.max(fadeDurationMs / 1000, 0.2);

    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(0.0001, now);
    this.musicGain.gain.linearRampToValueAtTime(Math.max(this.getEffectiveVolume(), 0.0001), now + durSec);

    source.start(now, offset);
    track.sourceNode = source;
    track.startedAt = now - offset;
    return true;
  }

  rampElementVolume(el, fromVol, toVol, durationMs, onDone) {
    this.cancelFade();
    const start = performance.now();
    const step = (now) => {
      const t = Math.min((now - start) / Math.max(durationMs, 1), 1);
      const eased = t * t * (3 - 2 * t);
      el.volume = Math.max(0, Math.min(1, fromVol + (toVol - fromVol) * eased));
      if (t < 1) {
        this.fadeRafId = requestAnimationFrame(step);
      } else {
        this.fadeRafId = null;
        if (onDone) onDone();
      }
    };
    this.fadeRafId = requestAnimationFrame(step);
  }

  async startMusic(fadeDurationMs = 1300, trackKey = this.activeTrackKey) {
    if (trackKey && trackKey !== this.activeTrackKey) {
      this.setTrack(trackKey);
    }
    this.cancelFade();
    if (this.isPlaying) return true;
    this.isPlaying = true;
    this.ensureContext();

    const track = this.getActiveTrack();
    if (track && track.src) {
      const buffer = await this.preloadTrack(this.activeTrackKey);
      if (!this.isPlaying) return false;

      if (buffer && this.startBufferLoop(track, fadeDurationMs)) {
        return true;
      }

      // Secondary fallback to HTMLAudioElement (e.g. file:// local open where fetch is blocked)
      try {
        if (!track.el) {
          track.el = new Audio(track.src);
          track.el.loop = true;
        }
        track.el.volume = 0;
        await track.el.play();
        if (!this.isPlaying) {
          track.el.pause();
          return false;
        }
        this.rampElementVolume(track.el, 0, this.getEffectiveVolume(), fadeDurationMs);
        return true;
      } catch (_) {
        if (!this.fallbackSynth) {
          this.isPlaying = false;
          return false;
        }
      }
    }

    if (this.fallbackSynth) {
      this.startSynthLoop(fadeDurationMs);
      return true;
    }

    this.isPlaying = false;
    return false;
  }

  startSynthLoop(fadeDurationMs = 1300) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const durSec = Math.max(fadeDurationMs / 1000, 0.2);
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(0.0001, now);
    this.musicGain.gain.linearRampToValueAtTime(Math.max(this.getEffectiveVolume(), 0.0001), now + durSec);

    if (this.activeTrackKey === "B") {
      this.scheduleTrackB();
    } else {
      this.scheduleTrackA();
    }
  }

  fadeOutMusic(durationMs = 1400, onComplete) {
    if (!this.isPlaying) {
      if (onComplete) onComplete();
      return;
    }
    this.cancelFade();
    this.isFadingOut = true;

    const track = this.getActiveTrack();
    if (track.el && !track.el.paused) {
      const startVol = track.el.volume;
      this.rampElementVolume(track.el, startVol, 0, durationMs, () => {
        track.el.pause();
        this.isPlaying = false;
        this.isFadingOut = false;
        if (onComplete) onComplete();
      });
      return;
    }

    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      const durSec = Math.max(durationMs / 1000, 0.15);
      const currentGain = Math.max(this.musicGain.gain.value, 0.0001);
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(currentGain, now);
      this.musicGain.gain.linearRampToValueAtTime(0.0001, now + durSec);
    }

    this.fadeFinishTimer = setTimeout(() => {
      Object.values(this.tracks).forEach((t) => this.stopBufferSource(t, true));
      this.clearTimers();
      this.isPlaying = false;
      this.isFadingOut = false;
      if (onComplete) onComplete();
    }, durationMs + 40);
  }

  pauseMusic() {
    this.cancelFade();
    if (!this.isPlaying) return;
    this.isPlaying = false;

    Object.values(this.tracks).forEach((t) => {
      this.stopBufferSource(t, true);
      if (t.el && !t.el.paused) t.el.pause();
    });

    this.clearTimers();
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.0001, now, 0.14);
    }
  }

  async toggleMusic() {
    if (this.isPlaying) {
      this.pauseMusic();
      return false;
    }
    return this.startMusic(900, this.activeTrackKey);
  }

  clearTimers() {
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    this.noteTimers.forEach((id) => clearTimeout(id));
    this.noteTimers = [];
  }

  // LAGU A: Slow, intimate felt-piano arrangement of Happy Birthday in F major
  scheduleTrackA() {
    this.clearTimers();
    if (!this.isPlaying || this.activeTrackKey !== "A") return;

    const freq = {
      C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08,
      C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16,
      C5: 523.25,
    };

    const beat = 0.72;
    const phrase = [
      [0.0,  "C4", 0.7,  null],
      [0.75, "C4", 0.45, null],
      [1.25, "D4", 1.1,  ["F3", "A3", "C4", "E4"]],
      [2.4,  "C4", 1.1,  null],
      [3.55, "F4", 1.1,  ["F3", "A3", "C4"]],
      [4.75, "E4", 2.1,  ["C3", "G3", "Bb3", "D4"]],

      [7.1,  "C4", 0.7,  null],
      [7.85, "C4", 0.45, null],
      [8.35, "D4", 1.1,  ["C3", "G3", "Bb3", "E4"]],
      [9.5,  "C4", 1.1,  null],
      [10.65,"G4", 1.1,  ["C3", "G3", "C4"]],
      [11.85,"F4", 2.2,  ["F3", "A3", "C4", "E4"]],

      [14.3, "C4", 0.7,  null],
      [15.05,"C4", 0.45, null],
      [15.55,"C5", 1.2,  ["D3", "A3", "C4", "F4"]],
      [16.8, "A4", 1.1,  null],
      [17.95,"F4", 1.1,  ["Bb3", "D4", "F4"]],
      [19.1, "E4", 1.1,  ["G3", "C4", "E4"]],
      [20.25,"D4", 2.0,  ["Bb3", "D4", "F4", "A4"]],

      [22.6, "Bb4",0.7,  null],
      [23.35,"Bb4",0.45, null],
      [23.85,"A4", 1.2,  ["F3", "C4", "F4"]],
      [25.1, "F4", 1.1,  ["D3", "A3", "D4"]],
      [26.25,"G4", 1.2,  ["C3", "G3", "Bb3", "E4"]],
      [27.55,"F4", 3.4,  ["F3", "A3", "C4", "E4"]],
    ];

    phrase.forEach(([startBeat, melody, dur, chord]) => {
      const delayMs = Math.round(startBeat * beat * 1000);
      const timerId = setTimeout(() => {
        if (!this.isPlaying || this.isFadingOut || this.activeTrackKey !== "A") return;
        if (chord) {
          chord.forEach((n, idx) => {
            this.playFeltNote(freq[n], dur * beat * 1.45, 0.14, idx * 0.024);
          });
        }
        this.playFeltNote(freq[melody], dur * beat * 1.35, 0.28, 0);
      }, delayMs);
      this.noteTimers.push(timerId);
    });

    const totalMs = Math.round(33.5 * beat * 1000);
    this.loopTimer = setTimeout(() => {
      if (this.isPlaying && !this.isFadingOut && this.activeTrackKey === "A") {
        this.scheduleTrackA();
      }
    }, totalMs);
  }

  // LAGU B: Luminous, warm D-major celesta/felt-piano lullaby after blowing out candles
  scheduleTrackB() {
    this.clearTimers();
    if (!this.isPlaying || this.activeTrackKey !== "B") return;

    const freq = {
      D3: 146.83, E3: 164.81, Fs3: 185.0, G3: 196.0, A3: 220.0, B3: 246.94,
      Cs4: 277.18, D4: 293.66, E4: 329.63, Fs4: 369.99, G4: 392.0, A4: 440.0, B4: 493.88,
      Cs5: 554.37, D5: 587.33, E5: 659.25, Fs5: 739.99,
    };

    const beat = 0.78;
    // Gentle 3/4 nocturnal waltz progression: Dmaj9 -> Bm7 -> Gmaj7 -> A13sus4
    const phrase = [
      // Bar 1-2: Dmaj9
      [0.0,  "Fs5", 1.8, ["D3", "A3", "Cs4", "Fs4"]],
      [1.8,  "E5",  1.1, null],
      [3.0,  "D5",  1.4, ["D3", "A3", "E4"]],
      [4.5,  "A4",  1.4, null],

      // Bar 3-4: Bm7
      [6.0,  "D5",  1.8, ["B3", "Fs4", "A4"]],
      [7.8,  "Cs5", 1.1, null],
      [9.0,  "B4",  1.5, ["B3", "D4", "A4"]],
      [10.5, "Fs4", 1.4, null],

      // Bar 5-6: Gmaj7
      [12.0, "B4",  1.7, ["G3", "D4", "Fs4"]],
      [13.8, "A4",  1.1, null],
      [15.0, "G4",  1.5, ["G3", "B3", "D4"]],
      [16.5, "A4",  1.4, null],

      // Bar 7-8: Em9 -> A13sus4
      [18.0, "B4",  1.6, ["E3", "B3", "D4", "Fs4"]],
      [19.6, "D5",  1.2, null],
      [21.0, "E5",  2.4, ["A3", "D4", "G4", "Cs5"]],

      // Bar 9-10: Resolution Dmaj9
      [24.0, "Fs5", 2.0, ["D3", "A3", "Cs4", "E4", "Fs4"]],
      [26.2, "D5",  3.2, ["D3", "A3", "D4", "Fs4"]],
    ];

    phrase.forEach(([startBeat, melody, dur, chord]) => {
      const delayMs = Math.round(startBeat * beat * 1000);
      const timerId = setTimeout(() => {
        if (!this.isPlaying || this.isFadingOut || this.activeTrackKey !== "B") return;
        if (chord) {
          chord.forEach((n, idx) => {
            this.playFeltNote(freq[n], dur * beat * 1.65, 0.13, idx * 0.035);
          });
        }
        this.playCelestaNote(freq[melody], dur * beat * 1.6, 0.24, 0.015);
      }, delayMs);
      this.noteTimers.push(timerId);
    });

    const totalMs = Math.round(31.5 * beat * 1000);
    this.loopTimer = setTimeout(() => {
      if (this.isPlaying && !this.isFadingOut && this.activeTrackKey === "B") {
        this.scheduleTrackB();
      }
    }, totalMs);
  }

  playFeltNote(frequency, duration, velocity = 0.25, offsetSec = 0) {
    const ctx = this.ctx;
    if (!ctx || !frequency) return;

    const now = ctx.currentTime + offsetSec;
    const oscMain = ctx.createOscillator();
    const oscWarm = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    oscMain.type = "triangle";
    oscMain.frequency.setValueAtTime(frequency, now);

    oscWarm.type = "sine";
    oscWarm.frequency.setValueAtTime(frequency * 2, now);

    const warmGain = ctx.createGain();
    warmGain.gain.value = 0.13;

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(frequency * 3.2, 1850), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(frequency * 1.15, 320), now + duration);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(velocity, now + 0.032);
    env.gain.exponentialRampToValueAtTime(velocity * 0.42, now + Math.min(0.45, duration * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.35);

    oscMain.connect(filter);
    oscWarm.connect(warmGain);
    warmGain.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);

    oscMain.start(now);
    oscWarm.start(now);
    oscMain.stop(now + duration + 0.4);
    oscWarm.stop(now + duration + 0.4);
  }

  // Softer, bell-like warm celesta voice for Track B
  playCelestaNote(frequency, duration, velocity = 0.22, offsetSec = 0) {
    const ctx = this.ctx;
    if (!ctx || !frequency) return;

    const now = ctx.currentTime + offsetSec;
    const oscBase = ctx.createOscillator();
    const oscShimmer = ctx.createOscillator();
    const shimmerGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    oscBase.type = "sine";
    oscBase.frequency.setValueAtTime(frequency, now);

    oscShimmer.type = "triangle";
    oscShimmer.frequency.setValueAtTime(frequency * 2, now);
    shimmerGain.gain.value = 0.09;

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(680, now + duration);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(velocity, now + 0.018);
    env.gain.exponentialRampToValueAtTime(velocity * 0.35, now + Math.min(0.55, duration * 0.45));
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.55);

    oscBase.connect(filter);
    oscShimmer.connect(shimmerGain);
    shimmerGain.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);

    oscBase.start(now);
    oscShimmer.start(now);
    oscBase.stop(now + duration + 0.6);
    oscShimmer.stop(now + duration + 0.6);
  }

  playKeyTap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(510, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.032);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  playError() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [220, 180].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, now + i * 0.09);
      g.gain.setValueAtTime(0.09, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.12);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.13);
    });
  }

  playLampClick(turningOn = true) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.055].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "square";
      const startHz = turningOn ? (i === 0 ? 1150 : 1620) : (i === 0 ? 1400 : 880);
      osc.frequency.setValueAtTime(startHz, now + offset);
      osc.frequency.exponentialRampToValueAtTime(280, now + offset + 0.022);
      g.gain.setValueAtTime(0.085, now + offset);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.026);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.03);
    });

    if (turningOn) {
      const bloom = ctx.createOscillator();
      const bg = ctx.createGain();
      bloom.type = "sine";
      bloom.frequency.setValueAtTime(261.63, now + 0.06);
      bg.gain.setValueAtTime(0.0001, now + 0.06);
      bg.gain.linearRampToValueAtTime(0.07, now + 0.24);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
      bloom.connect(bg);
      bg.connect(this.sfxGain);
      bloom.start(now + 0.06);
      bloom.stop(now + 1.15);
    }
  }

  playNeedleDrop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.24);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const spike = Math.random() < 0.015 ? (Math.random() * 2 - 1) * 0.8 : (Math.random() * 2 - 1) * 0.1;
      ch[i] = spike * Math.exp(-i / (len * 0.65));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  playSlideClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.045);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playCardFlip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.14);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  playMatchStrike() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.24);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = i < len * 0.35 ? i / (len * 0.35) : Math.exp(-(i - len * 0.35) / (len * 0.3));
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(620, now + 0.22);
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  playIgnite(candleIndex = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.18);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(380, now + 0.16);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
    noise.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);

    const chimeNotes = [349.23, 392.0, 440.0, 523.25, 659.25];
    const hz = chimeNotes[Math.min(candleIndex - 1, chimeNotes.length - 1)] || 659.25;
    const osc = ctx.createOscillator();
    const cg = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(hz, now + 0.03);
    cg.gain.setValueAtTime(0.0001, now + 0.03);
    cg.gain.linearRampToValueAtTime(0.11, now + 0.06);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    osc.connect(cg);
    cg.connect(this.sfxGain);
    osc.start(now + 0.03);
    osc.stop(now + 0.9);
  }

  playBlowOut() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.55);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(620, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    noise.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);

    // Warm Dmaj9 shimmer bridging cleanly into Track B
    [293.66, 369.99, 440.0, 554.37, 659.25].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const cg = ctx.createGain();
      const start = now + 0.16 + idx * 0.075;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, start);
      cg.gain.setValueAtTime(0.0001, start);
      cg.gain.linearRampToValueAtTime(0.085, start + 0.04);
      cg.gain.exponentialRampToValueAtTime(0.0001, start + 1.85);
      osc.connect(cg);
      cg.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 1.9);
    });
  }
}

window.BirthdayAudio = BirthdayAudio;
