/**
 * Pure Web Audio API clean horror sound engine + uploaded intro.mp3 / intro_music.mp3 / bgm.mp3 playback.
 * - ZERO procedural white noise / pink noise / static / hiss / buzz / continuous oscillators!
 * - Pre-decodes all 3 MP3 assets into single cached AudioBuffers (single instance, zero overlap/stutter).
 * - Syncs intro.mp3 (100% gain) and intro_music.mp3 (45% gain) to the exact same AudioContext start timestamp.
 * - Trims the final 2.5 seconds from bgm.mp3 at PCM sample level so the TikTok outro sound NEVER plays.
 * - Keeps ONLY crisp, clean short effects: ECG Heart Monitor Beep, Danger Heartbeat, clean doors/drawers,
 *   clean footsteps, clear hazard/item feedback, and the 3 uploaded MP3 tracks.
 * - Strict `visibilitychange` muting & suspension immediately when hidden.
 */
const INTRO_AUDIO_URL = '/assets/aistudio/playht-1308c958-b02a-41ab-a4d8-9885177c4598_59372b49.mp3';
const INTRO_MUSIC_URL = '/assets/aistudio/VID_________________________________be2deb85.mp3';
const BGM_AUDIO_URL = '/assets/aistudio/267b07feb0f24379e21aa03ad5bd2b2b_________________325a8ca9.mp3';
const INTRO_DURATION_SECONDS = 18.0;
const INTRO_VOICE_GAIN = 1.0;
const INTRO_MUSIC_GAIN = 0.45;
const BGM_TRIM_END_SECONDS = 2.5;

export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private introGain: GainNode | null = null;

  private introBufferCache: AudioBuffer | null = null;
  private introLoadPromise: Promise<AudioBuffer | null> | null = null;
  private introMusicBufferCache: AudioBuffer | null = null;
  private introMusicLoadPromise: Promise<AudioBuffer | null> | null = null;
  private customIntroBuffer: AudioBuffer | null = null;
  private introVoiceSource: AudioBufferSourceNode | null = null;
  private introMusicSource: AudioBufferSourceNode | null = null;
  private introTimers: number[] = [];
  private introIntervalId: number | null = null;
  private introRunId = 0;

  private bgmTrimmedBuffer: AudioBuffer | null = null;
  private bgmLoadPromise: Promise<AudioBuffer | null> | null = null;
  private bgmRequested = false;
  private bgmSource: AudioBufferSourceNode | null = null;

  private masterVolume = 0.85;
  private muted = false;
  private isHidden = false;
  private disposed = false;

  constructor() {
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
    this.handlePageHide = this.handlePageHide.bind(this);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('pagehide', this.handlePageHide);
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.effectiveVolume();
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0;
      this.bgmGain.connect(this.masterGain);

      this.introGain = this.ctx.createGain();
      this.introGain.gain.value = 1;
      this.introGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended' && !this.isHidden) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private effectiveVolume(): number {
    if (this.muted || this.isHidden) return 0;
    return this.masterVolume;
  }

  /**
   * Unlocks AudioContext and eagerly pre-decodes intro.mp3, intro_music.mp3, and trimmed bgm.mp3
   * so playback is instant, synchronized, clean, and stutter-free.
   */
  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    void this.preloadIntroBuffer(ctx);
    void this.preloadIntroMusicBuffer(ctx);
    void this.preloadBgmBuffer(ctx);
  }

  private preloadIntroBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
    if (this.introBufferCache) return Promise.resolve(this.introBufferCache);
    if (this.introLoadPromise) return this.introLoadPromise;
    this.introLoadPromise = (async () => {
      try {
        const res = await fetch(INTRO_AUDIO_URL);
        const ctype = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && !ctype.includes('text/html')) {
          const arr = await res.arrayBuffer();
          if (!this.disposed) {
            this.introBufferCache = await ctx.decodeAudioData(arr);
          }
        }
      } catch {
        // Ignore fetch failure gracefully
      } finally {
        this.introLoadPromise = null;
      }
      return this.introBufferCache;
    })();
    return this.introLoadPromise;
  }

  private preloadIntroMusicBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
    if (this.introMusicBufferCache) return Promise.resolve(this.introMusicBufferCache);
    if (this.introMusicLoadPromise) return this.introMusicLoadPromise;
    this.introMusicLoadPromise = (async () => {
      try {
        const res = await fetch(INTRO_MUSIC_URL);
        const ctype = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && !ctype.includes('text/html')) {
          const arr = await res.arrayBuffer();
          if (!this.disposed) {
            this.introMusicBufferCache = await ctx.decodeAudioData(arr);
          }
        }
      } catch {
        // Ignore fetch failure gracefully
      } finally {
        this.introMusicLoadPromise = null;
      }
      return this.introMusicBufferCache;
    })();
    return this.introMusicLoadPromise;
  }

  private trimBufferEnd(ctx: AudioContext, buf: AudioBuffer, trimSeconds: number): AudioBuffer {
    const targetDuration = Math.max(2, buf.duration - trimSeconds);
    const frameCount = Math.floor(targetDuration * buf.sampleRate);
    const out = ctx.createBuffer(buf.numberOfChannels, frameCount, buf.sampleRate);
    const fadeOutFrames = Math.min(Math.floor(0.14 * buf.sampleRate), Math.floor(frameCount * 0.05));
    const fadeInFrames = Math.min(Math.floor(0.05 * buf.sampleRate), Math.floor(frameCount * 0.02));

    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const src = buf.getChannelData(ch);
      const dst = out.getChannelData(ch);
      dst.set(src.subarray(0, frameCount));
      for (let i = 0; i < fadeOutFrames; i++) {
        dst[frameCount - 1 - i] *= i / fadeOutFrames;
      }
      for (let i = 0; i < fadeInFrames; i++) {
        dst[i] *= i / fadeInFrames;
      }
    }
    return out;
  }

  private preloadBgmBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
    if (this.bgmTrimmedBuffer) return Promise.resolve(this.bgmTrimmedBuffer);
    if (this.bgmLoadPromise) return this.bgmLoadPromise;
    this.bgmLoadPromise = (async () => {
      try {
        const res = await fetch(BGM_AUDIO_URL);
        const ctype = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && !ctype.includes('text/html')) {
          const arr = await res.arrayBuffer();
          if (!this.disposed) {
            const raw = await ctx.decodeAudioData(arr);
            // Permanently strip the last 2.5s (TikTok outro sound) from the decoded PCM buffer!
            this.bgmTrimmedBuffer = this.trimBufferEnd(ctx, raw, BGM_TRIM_END_SECONDS);
          }
        }
      } catch {
        // Ignore fetch failure gracefully
      } finally {
        this.bgmLoadPromise = null;
      }
      return this.bgmTrimmedBuffer;
    })();
    return this.bgmLoadPromise;
  }

  setVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.effectiveVolume(), this.ctx.currentTime, 0.04);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.effectiveVolume(), this.ctx.currentTime, 0.03);
    }
  }

  async setCustomIntroFile(file: File): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      const arrayBuf = await file.arrayBuffer();
      this.customIntroBuffer = await ctx.decodeAudioData(arrayBuf);
      return true;
    } catch {
      return false;
    }
  }

  private handleVisibilityChange(): void {
    this.isHidden = document.hidden;
    if (!this.ctx || !this.masterGain) return;
    if (this.isHidden) {
      // Stop both intro tracks immediately when minimized so they never play out-of-sync on return
      this.stopIntroAudioNodes();
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.ctx.suspend().catch(() => {});
    } else if (!this.disposed) {
      this.ctx
        .resume()
        .then(() => {
          if (this.ctx && this.masterGain && !this.isHidden) {
            this.masterGain.gain.setTargetAtTime(this.effectiveVolume(), this.ctx.currentTime, 0.08);
          }
        })
        .catch(() => {});
    }
  }

  private handlePageHide(): void {
    this.silenceImmediately();
  }

  silenceImmediately(): void {
    this.stopIntroSequence();
    this.stopGameplayBGM();
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
  }

  /**
   * Starts the clean continuous bgm.mp3 soundtrack with last 2.5 seconds removed.
   * Uses a single cached AudioBuffer & single AudioBufferSourceNode to prevent overlap or stutter.
   */
  async startGameplayBGM(): Promise<void> {
    // Guarantee both intro tracks are stopped before starting gameplay BGM
    this.stopIntroSequence();
    this.bgmRequested = true;
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmGain || this.disposed) return;

    if (this.bgmSource) {
      this.bgmGain.gain.setTargetAtTime(0.72, ctx.currentTime, 0.6);
      return;
    }

    const buf = await this.preloadBgmBuffer(ctx);
    if (this.disposed || !this.bgmRequested || !buf || this.bgmSource) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = buf.duration;

    this.bgmGain.gain.cancelScheduledValues(ctx.currentTime);
    this.bgmGain.gain.setValueAtTime(0.001, ctx.currentTime);
    this.bgmGain.gain.linearRampToValueAtTime(0.72, ctx.currentTime + 1.8);

    src.connect(this.bgmGain);
    src.start(ctx.currentTime);
    this.bgmSource = src;
  }

  stopGameplayBGM(): void {
    this.bgmRequested = false;
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
        this.bgmSource.disconnect();
      } catch {
        // stopped
      }
      this.bgmSource = null;
    }
    if (this.ctx && this.bgmGain) {
      this.bgmGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.bgmGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
  }

  /**
   * Kept as clean no-ops so callers never trigger any static/white noise background loops.
   */
  setZone(_zone: 'hospital' | 'basement' | 'courtyard'): void {
    // Clean silence between bgm.mp3 & crisp foley — zero background noise!
  }

  startAmbience(_menuMode = false): void {
    // Intentionally silent of procedural white/pink noise static or continuous oscillators.
    // Preloads all 3 uploaded audio buffers cleanly when invoked.
    const ctx = this.ensureContext();
    if (ctx) {
      void this.preloadIntroBuffer(ctx);
      void this.preloadIntroMusicBuffer(ctx);
      void this.preloadBgmBuffer(ctx);
    }
  }

  stopAmbience(): void {
    // No procedural noise loops running.
  }

  updateWaterFlow(_factor: number): void {
    // Disabled procedural white-noise water hiss for clean horror audio.
  }

  private stopIntroAudioNodes(): void {
    if (this.introVoiceSource) {
      try {
        this.introVoiceSource.stop();
        this.introVoiceSource.disconnect();
      } catch {
        // stopped
      }
      this.introVoiceSource = null;
    }

    if (this.introMusicSource) {
      try {
        this.introMusicSource.stop();
        this.introMusicSource.disconnect();
      } catch {
        // stopped
      }
      this.introMusicSource = null;
    }

    if (this.ctx && this.introGain) {
      this.introGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.introGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
  }

  stopIntroSequence(): void {
    this.introRunId++;
    if (this.introIntervalId !== null) {
      window.clearInterval(this.introIntervalId);
      this.introIntervalId = null;
    }
    for (const id of this.introTimers) window.clearTimeout(id);
    this.introTimers = [];
    this.stopIntroAudioNodes();
  }

  /**
   * Plays intro.mp3 (100% gain) and intro_music.mp3 (45% gain) in exact sample-accurate
   * synchronization via Web Audio API AudioBufferSourceNodes starting at the same timestamp.
   * Stops both immediately at 18.0s, on skip, on visibilitychange, or before bgm.mp3 begins.
   */
  async startIntroSequence(
    onTickTime: (elapsedSec: number) => void,
    onBlackoutSilence: () => void,
    onIntroComplete: () => void,
  ): Promise<void> {
    this.stopGameplayBGM();
    this.stopIntroSequence();
    const runId = this.introRunId;

    const ctx = this.ensureContext();
    if (!ctx || !this.introGain || !this.masterGain) return;

    this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
    this.masterGain.gain.setValueAtTime(this.effectiveVolume(), ctx.currentTime);
    this.introGain.gain.cancelScheduledValues(ctx.currentTime);
    this.introGain.gain.setValueAtTime(1.0, ctx.currentTime);

    // Pre-decode bgm.mp3 in parallel during intro so awakening transition is instantaneous!
    void this.preloadBgmBuffer(ctx);

    // Load both intro narration & intro background music in parallel BEFORE starting either
    let voiceBuffer: AudioBuffer | null = null;
    let musicBuffer: AudioBuffer | null = null;
    try {
      [voiceBuffer, musicBuffer] = await Promise.all([
        this.customIntroBuffer ? Promise.resolve(this.customIntroBuffer) : this.preloadIntroBuffer(ctx),
        this.preloadIntroMusicBuffer(ctx),
      ]);
    } catch {
      voiceBuffer = null;
      musicBuffer = null;
    }
    if (this.disposed || runId !== this.introRunId || this.isHidden) return;

    const now = ctx.currentTime;
    const endTime = INTRO_DURATION_SECONDS;

    // 1. Voice Narration (intro.mp3) at crisp 100% gain
    if (voiceBuffer) {
      try {
        const vSrc = ctx.createBufferSource();
        vSrc.buffer = voiceBuffer;
        const vGain = ctx.createGain();
        vGain.gain.setValueAtTime(0.001, now);
        vGain.gain.linearRampToValueAtTime(INTRO_VOICE_GAIN, now + 0.04);
        vGain.gain.setValueAtTime(INTRO_VOICE_GAIN, now + endTime - 0.25);
        vGain.gain.linearRampToValueAtTime(0, now + endTime);
        vSrc.connect(vGain);
        vGain.connect(this.introGain);
        vSrc.start(now);
        vSrc.stop(now + Math.min(voiceBuffer.duration, endTime));
        this.introVoiceSource = vSrc;
      } catch {
        this.introVoiceSource = null;
      }
    }

    // 2. Dramatic Background Music (intro_music.mp3) at balanced 45% gain, exact same start timestamp
    if (musicBuffer) {
      try {
        const mSrc = ctx.createBufferSource();
        mSrc.buffer = musicBuffer;
        const mGain = ctx.createGain();
        mGain.gain.setValueAtTime(0.001, now);
        mGain.gain.linearRampToValueAtTime(INTRO_MUSIC_GAIN, now + 0.06);
        mGain.gain.setValueAtTime(INTRO_MUSIC_GAIN, now + endTime - 0.45);
        mGain.gain.linearRampToValueAtTime(0, now + endTime);
        mSrc.connect(mGain);
        mGain.connect(this.introGain);
        mSrc.start(now);
        mSrc.stop(now + Math.min(musicBuffer.duration, endTime));
        this.introMusicSource = mSrc;
      } catch {
        this.introMusicSource = null;
      }
    }

    const audioStart = now;
    this.introIntervalId = window.setInterval(() => {
      if (this.disposed || runId !== this.introRunId) {
        if (this.introIntervalId !== null) {
          window.clearInterval(this.introIntervalId);
          this.introIntervalId = null;
        }
        return;
      }
      const el = Math.max(0, ctx.currentTime - audioStart);
      onTickTime(el);
      if (el >= endTime && this.introIntervalId !== null) {
        window.clearInterval(this.introIntervalId);
        this.introIntervalId = null;
      }
    }, 35);

    this.introTimers.push(
      window.setTimeout(() => {
        if (this.disposed || runId !== this.introRunId) return;
        this.stopIntroAudioNodes();
        onBlackoutSilence();
      }, Math.floor(endTime * 1000)),
    );

    this.introTimers.push(
      window.setTimeout(() => {
        // CRITICAL: check runId BEFORE stopIntroSequence() increments introRunId!
        if (this.disposed || runId !== this.introRunId) return;
        this.stopIntroSequence();
        onIntroComplete();
      }, Math.floor((endTime + 2.0) * 1000)),
    );
  }

  // === CLEAN, ZERO-STATIC FOLEY & HORROR CUES ===

  playECGBeep(distanceFactor: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.isHidden || this.muted || distanceFactor <= 0.04) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    const g = ctx.createGain();
    const vol = 0.048 * distanceFactor;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.006);
    g.gain.setValueAtTime(vol, now + 0.052);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.088);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playDangerHeartbeat(intensity: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.isHidden || this.muted || intensity <= 0.05) return;
    const now = ctx.currentTime;
    const amp = Math.min(0.48, 0.1 + intensity * 0.36);
    const beat = (off: number, f0: number, mul: number) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, now + off);
      osc.frequency.exponentialRampToValueAtTime(30, now + off + 0.13);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + off);
      g.gain.linearRampToValueAtTime(amp * mul, now + off + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.17);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + off);
      osc.stop(now + off + 0.19);
    };
    beat(0, 72, 1.0);
    beat(0.18, 56, 0.74);
  }

  playFootstep(
    mode: 'walk' | 'crouch' | 'sprint',
    surface: 'tile' | 'wet_tile' | 'wood' | 'asphalt' | 'concrete' | 'gravel' = 'tile',
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const volume = mode === 'sprint' ? 0.24 : mode === 'crouch' ? 0.08 : 0.15;
    const baseFreq =
      surface === 'wood'
        ? 112
        : surface === 'wet_tile'
          ? 168
          : surface === 'asphalt'
            ? 84
            : surface === 'concrete'
              ? 76
              : surface === 'gravel'
                ? 68
                : mode === 'sprint'
                  ? 124
                  : 94;

    const thud = ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(baseFreq + (Math.random() - 0.5) * 14, now);
    thud.frequency.exponentialRampToValueAtTime(36, now + 0.07);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = surface === 'wet_tile' ? 680 : 340;
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.linearRampToValueAtTime(volume, now + 0.008);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    thud.connect(lp);
    lp.connect(tg);
    tg.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.095);
  }

  playEnemyFootstep(distanceFactor: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.isHidden || this.muted || distanceFactor <= 0.04) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(66, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.13);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.36 * distanceFactor, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playDoorCreak(opening: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    // Clean wooden door latch + smooth low creak
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 138 : 168, now);
    osc.frequency.linearRampToValueAtTime(opening ? 176 : 112, now + 0.34);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  playCabinetCreak(opening: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 220 : 260, now);
    osc.frequency.linearRampToValueAtTime(opening ? 290 : 180, now + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playDrawerSlide(opening: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(opening ? 145 : 185, now);
    osc.frequency.linearRampToValueAtTime(opening ? 210 : 120, now + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playSheetRustle(): void {
    // Clean soft low thump when rising/lying on bed (zero static hiss!)
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playHidingBreath(): void {
    // Removed noise-based breathing hiss.
  }

  playFlickerSnap(): void {
    // Removed white-noise flicker crackle.
  }

  playFlashlightClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(820, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.035);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playItemPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playItemDrop(metallic = true): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    for (const [delay, gain, mul] of [
      [0, 0.22, 1.0],
      [0.11, 0.1, 1.2],
    ]) {
      const thud = ctx.createOscillator();
      thud.type = metallic ? 'triangle' : 'sine';
      thud.frequency.setValueAtTime((metallic ? 240 : 120) * mul, now + delay);
      thud.frequency.exponentialRampToValueAtTime(48, now + delay + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, now + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.11);
      thud.connect(g);
      g.connect(this.masterGain);
      thud.start(now + delay);
      thud.stop(now + delay + 0.12);
    }
  }

  playItemDropByType(kind: 'heavy_metal' | 'key' | 'plastic' | 'paper' | 'soft'): void {
    if (kind === 'key') {
      this.playKeyTurn();
      this.playItemDrop(true);
      return;
    }
    this.playItemDrop(kind !== 'paper' && kind !== 'soft');
  }

  playKeyTurn(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    for (const [off, freq] of [
      [0, 1280],
      [0.13, 980],
    ]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + off);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.06, now + off);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.06);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.065);
    }
  }

  playBatteryReload(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playKeypadBeep(freq = 640): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playLockedRattle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    for (const off of [0, 0.085]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now + off);
      osc.frequency.exponentialRampToValueAtTime(70, now + off + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.15, now + off);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.06);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.07);
    }
  }

  playPaperRustle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playUiTick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playHoldScrape(): void {
    // Clean no-op (instant single-tap interactions enabled)
  }

  playVictoryChord(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    for (const f of [220.0, 277.18, 329.63, 440.0]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 3.3);
    }
  }

  playGlassShatter(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const off = i * 0.045;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2800 + Math.random() * 2400, now + off);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.075 * (1 - i / 8), now + off);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.14);
      osc.connect(sg);
      sg.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.16);
    }
  }

  playWoodBreak(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    for (const [off, f0] of [
      [0, 145],
      [0.06, 180],
      [0.14, 110],
    ]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0, now + off);
      osc.frequency.exponentialRampToValueAtTime(42, now + off + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now + off);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.18);
    }
  }

  playChainCut(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playGeneratorStart(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(38, now);
    osc.frequency.exponentialRampToValueAtTime(84, now + 1.2);
    osc.frequency.exponentialRampToValueAtTime(58, now + 2.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.6);
  }

  playTrapSnap(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const clang = ctx.createOscillator();
    clang.type = 'triangle';
    clang.frequency.setValueAtTime(420, now);
    clang.frequency.exponentialRampToValueAtTime(84, now + 0.18);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.32, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    clang.connect(cg);
    cg.connect(this.masterGain);
    clang.start(now);
    clang.stop(now + 0.24);
  }

  playWeaponHit(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playDogBark(distanceFactor = 1.0): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.isHidden || this.muted || distanceFactor <= 0.05) return;
    const now = ctx.currentTime;
    for (const off of [0, 0.22]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280 + Math.random() * 35, now + off);
      osc.frequency.exponentialRampToValueAtTime(115, now + off + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + off);
      g.gain.linearRampToValueAtTime(0.28 * distanceFactor, now + off + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.18);
    }
  }

  playSnakeHiss(): void {
    // Clean high-pitched reptile rattle alert (zero static noise!)
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const off = i * 0.07;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1950 - i * 120, now + off);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.06, now + off);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.055);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.065);
    }
  }

  playCrowScare(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    for (const off of [0, 0.24]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(740, now + off);
      osc.frequency.linearRampToValueAtTime(510, now + off + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + off);
      g.gain.linearRampToValueAtTime(0.16, now + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.19);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.21);
    }
  }

  playOwlHoot(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    const hoot = (off: number, dur: number, f0: number, f1: number, amp: number) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, now + off);
      osc.frequency.exponentialRampToValueAtTime(f1, now + off + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + off);
      g.gain.linearRampToValueAtTime(amp, now + off + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + dur);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + off);
      osc.stop(now + off + dur + 0.05);
    };
    hoot(0, 0.34, 410, 340, 0.09);
    hoot(0.42, 0.56, 360, 275, 0.11);
  }

  playCaughtJumpscare(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.isHidden || this.muted) return;
    const now = ctx.currentTime;
    // Clean dramatic horror slam chord (zero white noise static!)
    for (const f of [92, 110, 116.5, 220, 233]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.68, now + 0.9);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.98);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.02);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.silenceImmediately();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('pagehide', this.handlePageHide);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
