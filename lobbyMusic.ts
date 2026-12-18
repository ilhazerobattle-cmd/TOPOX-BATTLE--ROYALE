import { DEFAULT_LOBBY_TRACK, type AiLobbyTrack } from './lobbyMusicTypes.ts';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function degreeToMidi(track: AiLobbyTrack, degree: number, octaveOffset = 0): number {
  const scale = track.scale.length > 0 ? track.scale : [0, 2, 3, 5, 7, 8, 10];
  const len = scale.length;
  const normalizedOct = Math.floor(degree / len);
  const idx = ((degree % len) + len) % len;
  return track.rootMidi + (octaveOffset + normalizedOct) * 12 + scale[idx];
}

class LobbyMusicPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private track: AiLobbyTrack = DEFAULT_LOBBY_TRACK;
  private inLobby = true;
  private muted = false;
  private enabled = true;
  private volume = 0.36;
  private running = false;
  private timerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;

  private ensureAudioGraph(): boolean {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
    }

    if (!this.masterGain && this.ctx) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.effectiveGain();
      this.masterGain.connect(this.ctx.destination);

      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.27;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.28;

      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2100;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.masterGain);

      // Prebuild crisp noise buffer for snares & hi-hats
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * 0.35), sr);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    return Boolean(this.ctx && this.masterGain);
  }

  private effectiveGain(): number {
    if (!this.inLobby || this.muted || !this.enabled) return 0;
    return Math.max(0, Math.min(1, this.volume)) * 0.65;
  }

  private syncGain(): void {
    if (!this.ctx || !this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(this.effectiveGain(), this.ctx.currentTime, 0.08);
  }

  public unlockAndStart(): void {
    if (!this.ensureAudioGraph() || !this.ctx) return;
    if (this.ctx.state !== 'running') {
      // 'interrupted' também (chat de voz no celular): retoma a música.
      void this.ctx.resume().then(() => {
        this.syncScheduler();
      }).catch(() => {});
    } else {
      this.syncScheduler();
    }
  }

  public setTrack(track: AiLobbyTrack): void {
    this.track = track;
    this.currentStep = 0;
    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
    }
  }

  public getTrack(): AiLobbyTrack {
    return this.track;
  }

  public setInLobby(inLobby: boolean): void {
    this.inLobby = inLobby;
    this.syncGain();
    this.syncScheduler();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncGain();
    this.syncScheduler();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.unlockAndStart();
    }
    this.syncGain();
    this.syncScheduler();
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.syncGain();
  }

  private syncScheduler(): void {
    const shouldRun =
      this.inLobby &&
      !this.muted &&
      this.enabled &&
      Boolean(this.ctx) &&
      this.ctx?.state === 'running';

    if (shouldRun && !this.running) {
      this.running = true;
      this.nextStepTime = (this.ctx?.currentTime ?? 0) + 0.06;
      this.timerId = window.setInterval(() => this.schedulerTick(), 30);
    } else if (!shouldRun && this.running) {
      this.running = false;
      if (this.timerId !== null) {
        window.clearInterval(this.timerId);
        this.timerId = null;
      }
    }
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.running || this.ctx.state !== 'running') return;
    const stepDur = 60 / Math.max(70, Math.min(165, this.track.bpm)) / 4; // 16th note
    const lookahead = 0.14;

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.currentStep, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.currentStep = (this.currentStep + 1) % 64;
    }
  }

  private scheduleStep(step64: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.masterGain) return;
    const step16 = step64 % 16;
    const barIdx = Math.floor(step64 / 16) % Math.max(1, this.track.chordRoots.length);
    const chordDeg = this.track.chordRoots[barIdx] ?? 0;

    // 1. Warm Stereo Pad Chord on downbeat of every 16-step bar
    if (step16 === 0) {
      const chordIntervals = [0, 2, 4];
      const barDur = stepDur * 16;
      for (const offset of chordIntervals) {
        const midi = degreeToMidi(this.track, chordDeg + offset, 1);
        this.playPadVoice(midiToFreq(midi), time, barDur * 0.96);
      }
    }

    // 2. Sub-Bass / 808 Groove
    const bassDeg = this.track.bassSteps[step16] ?? -1;
    if (bassDeg >= 0) {
      const midi = degreeToMidi(this.track, chordDeg + bassDeg, 0);
      this.playBassVoice(midiToFreq(midi), time, stepDur * 2.1);
    }

    // 3. Atmospheric Arpeggiator
    const arpDeg = this.track.arpSteps[step16] ?? -1;
    if (arpDeg >= 0 && step16 % 2 === 0) {
      const midi = degreeToMidi(this.track, chordDeg + arpDeg, 2);
      this.playArpVoice(midiToFreq(midi), time, stepDur * 1.45);
    }

    // 4. Expressive Lead Melody
    const leadDeg = this.track.leadSteps[step16] ?? -1;
    if (leadDeg >= 0) {
      const midi = degreeToMidi(this.track, leadDeg, 2);
      this.playLeadVoice(midiToFreq(midi), time, stepDur * 2.4);
    }

    // 5. Electronic Drum Kit
    if ((this.track.kickSteps[step16] ?? 0) > 0) {
      this.playKick(time);
    }
    if ((this.track.snareSteps[step16] ?? 0) > 0) {
      this.playSnare(time);
    }
    const hatLevel = this.track.hatSteps[step16] ?? 0;
    if (hatLevel > 0) {
      this.playHat(time, hatLevel >= 2);
    }
  }

  private playPadVoice(freq: number, time: number, dur: number): void {
    if (!this.ctx || !this.masterGain) return;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    oscA.type = this.track.synthTone === 'dark_brass' ? 'sawtooth' : 'triangle';
    oscB.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, time);
    oscB.frequency.setValueAtTime(freq * 1.004, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, time);
    filter.frequency.linearRampToValueAtTime(1180, time + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(520, time + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0008, time);
    g.gain.linearRampToValueAtTime(0.055, time + 0.25);
    g.gain.setValueAtTime(0.05, time + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.04);
    oscB.stop(time + dur + 0.04);
  }

  private playBassVoice(freq: number, time: number, dur: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = this.track.vibe === 'synthwave_cyber' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.frequency.exponentialRampToValueAtTime(135, time + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.24, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playArpVoice(freq: number, time: number, dur: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.055, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(g);
    g.connect(this.masterGain);
    if (this.delayNode) g.connect(this.delayNode);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playLeadVoice(freq: number, time: number, dur: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const tone = this.track.synthTone;
    osc.type =
      tone === 'cyber_saw'
        ? 'sawtooth'
        : tone === 'dark_brass'
        ? 'square'
        : tone === 'warm_pad'
        ? 'sine'
        : 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(tone === 'warm_pad' ? 1400 : 2500, time);
    filter.frequency.exponentialRampToValueAtTime(850, time + dur);
    filter.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.095, time + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    if (this.delayNode) g.connect(this.delayNode);

    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  private playKick(time: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.14);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private playSnare(time: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1850, time);
    filter.Q.value = 0.8;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(time);
    src.stop(time + 0.16);
  }

  private playHat(time: number, accent: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7200, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(accent ? 0.075 : 0.038, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + (accent ? 0.065 : 0.035));

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(time);
    src.stop(time + 0.08);
  }

  public dispose(): void {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}

export const lobbyMusicPlayer = new LobbyMusicPlayer();
