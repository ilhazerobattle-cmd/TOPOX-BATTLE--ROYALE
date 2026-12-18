import type { WeaponId, WeatherType } from './protocol.ts';
import type { FootstepSurface } from './worldData.ts';

// Sons de tiro realistas (2026-12-09): gravações reais de armas de fogo,
// CC0 1.0, do repositório efoltyn/gta6 no GitHub
// (assets/audio/guns/, originais da FreeFirearmsSFXLibrary de buddingmonkey).
// Um arquivo por arma do jogo + um tiro distante abafado para tiros longe.
const GUNSHOT_FILES: Record<WeaponId, string> = {
  p18c: '/audio/pistol.m4a', // Walther PPQ 9mm
  m416: '/audio/rifle.m4a', // AR-15 5.56
  akm: '/audio/ak47.m4a', // AK-47 7.62x39
  vector: '/audio/smg.m4a', // Carl Gustav M45 9mm
  spas12: '/audio/shotgun.m4a', // Mossberg 12ga
  awm: '/audio/sniper.m4a', // Mosin-Nagant 7.62x54R
};
const GUNSHOT_DISTANT_FILE = '/audio/distant.m4a'; // tiro longe, abafado

class TacticalAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private gunshotBuffers = new Map<string, AudioBuffer>();
  private gunshotLoading: Promise<void> | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private heliOsc: OscillatorNode | null = null;
  private heliLfo: OscillatorNode | null = null;
  private heliGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private weatherSrc: AudioBufferSourceNode | null = null;
  private weatherFilter: BiquadFilterNode | null = null;
  private weatherGain: GainNode | null = null;
  private weatherHighFilter: BiquadFilterNode | null = null;
  private weatherHighGain: GainNode | null = null;
  private weatherLfo: OscillatorNode | null = null;
  private weatherLfoDepth: GainNode | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        // Chat de voz x som do jogo (2026-12-11): ligar o microfone pode
        // suspender/interromper este contexto no celular; se ele cair para
        // suspended/interrupted com a página visível, retoma sozinho para
        // o som do jogo não morrer com a voz ligada.
        this.ctx.addEventListener('statechange', () => {
          if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed' &&
              typeof document !== 'undefined' && document.visibilityState === 'visible') {
            void this.ctx.resume().catch(() => {});
          }
        });
      }
    }
    if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      void this.ctx.resume().catch(() => {});
    }
    // Carrega os tiros gravados em segundo plano (não trava o jogo);
    // se falhar, playGunshot usa o som sintetizado antigo.
    void this.preloadGunshots();
  }

  // Baixa e decodifica os 7 tiros gravados (um por arma + distante).
  // Roda uma só vez; erros são ignorados (fallback sintetizado).
  private preloadGunshots(): Promise<void> {
    if (this.gunshotLoading) return this.gunshotLoading;
    if (!this.ctx) return Promise.resolve();
    const ctx = this.ctx;
    this.gunshotLoading = (async () => {
      const files = [...new Set([...Object.values(GUNSHOT_FILES), GUNSHOT_DISTANT_FILE])];
      await Promise.all(
        files.map(async (url) => {
          if (this.gunshotBuffers.has(url)) return;
          try {
            const res = await fetch(url, { cache: 'force-cache' });
            if (!res.ok) return;
            const data = await res.arrayBuffer();
            const buf = await ctx.decodeAudioData(data);
            this.gunshotBuffers.set(url, buf);
          } catch {
            // Sem tiro gravado para este arquivo: fallback sintetizado.
          }
        })
      );
    })();
    return this.gunshotLoading;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (m && this.ctx) {
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      if (this.heliGain) {
        this.heliGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      if (this.windGain) {
        this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      if (this.weatherGain) {
        this.weatherGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      if (this.weatherHighGain) {
        this.weatherHighGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // Tiro realista: toca a gravação da arma (ou o tiro distante abafado
  // quando o atirador está longe). Se a gravação ainda não carregou ou
  // falhou, cai no som sintetizado antigo (playGunshotSynth).
  public playGunshot(weaponId: WeaponId, distance = 0): void {
    if (this.muted || !this.ctx) return;
    const url = distance > 40 ? GUNSHOT_DISTANT_FILE : GUNSHOT_FILES[weaponId];
    const buffer = this.gunshotBuffers.get(url);
    if (!buffer) {
      void this.preloadGunshots();
      this.playGunshotSynth(weaponId, distance);
      return;
    }
    const atten = Math.max(0.04, 1 - distance / 130);
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    // Pequena variação de tom a cada tiro, para não soar repetido.
    src.playbackRate.value = 0.97 + Math.random() * 0.06;
    const gain = this.ctx.createGain();
    const vol =
      (distance > 40 ? 0.55 : weaponId === 'awm' ? 0.95 : 0.85) * atten;
    gain.gain.setValueAtTime(vol, now);
    src.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  // Som de tiro sintetizado antigo (WebAudio): fallback quando a gravação
  // ainda não carregou ou o arquivo não está disponível.
  private playGunshotSynth(weaponId: WeaponId, distance = 0): void {
    if (this.muted || !this.ctx) return;
    const atten = Math.max(0.04, 1 - distance / 130);
    const now = this.ctx.currentTime;

    // Noise burst for propellant crack
    const duration = weaponId === 'awm' ? 0.28 : weaponId === 'spas12' ? 0.22 : weaponId === 'vector' ? 0.07 : 0.13;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, weaponId === 'awm' ? 1.8 : 2.8);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      weaponId === 'awm' ? 680 : weaponId === 'vector' ? 1850 : weaponId === 'spas12' ? 520 : 1200,
      now
    );
    filter.Q.value = 0.85;

    const gain = this.ctx.createGain();
    const vol = (weaponId === 'awm' ? 0.42 : weaponId === 'spas12' ? 0.38 : 0.26) * atten;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);

    // Low punch oscillator
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = weaponId === 'awm' ? 140 : weaponId === 'akm' ? 175 : 210;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(0.28 * atten, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playReload(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(660, now + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playHitmarker(killed: boolean, headshot = false, shieldBreak = false): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Base crisp impact tick
    const osc = this.ctx.createOscillator();
    osc.type = headshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(headshot ? 1680 : killed ? 1180 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 940 : killed ? 1620 : 590, now + 0.075);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(headshot ? 0.21 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);

    // Iconic metallic "CAPA" headshot harmonic ping
    if (headshot) {
      const ping = this.ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(2560, now);
      ping.frequency.exponentialRampToValueAtTime(1920, now + 0.11);
      const pGain = this.ctx.createGain();
      pGain.gain.setValueAtTime(0.14, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      ping.connect(pGain);
      pGain.connect(this.ctx.destination);
      ping.start(now);
      ping.stop(now + 0.13);
    }

    // Crystalline EVO shield shatter cue
    if (shieldBreak) {
      const freqs = [2420, 1860, 1340];
      freqs.forEach((f, idx) => {
        if (!this.ctx) return;
        const sOsc = this.ctx.createOscillator();
        sOsc.type = 'sawtooth';
        const t = now + idx * 0.022;
        sOsc.frequency.setValueAtTime(f, t);
        sOsc.frequency.exponentialRampToValueAtTime(f * 0.42, t + 0.12);
        const sGain = this.ctx.createGain();
        sGain.gain.setValueAtTime(0.065, t);
        sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        sOsc.connect(sGain);
        sGain.connect(this.ctx.destination);
        sOsc.start(t);
        sOsc.stop(t + 0.14);
      });
    }
  }

  public playKillChime(headshot = false, multiKill = 1, firstBlood = false): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Punchy sub-bass kill slam
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(headshot ? 165 : 138, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.26, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.25);

    // Rising metallic chord that escalates with Multi-Kill (1..5+)
    const tier = Math.max(1, Math.min(5, multiKill));
    const chordMap: Record<number, number[]> = {
      1: [587.3, 880],
      2: [659.3, 987.8, 1318.5],
      3: [740.0, 1108.7, 1480.0],
      4: [784.0, 1174.7, 1568.0, 1975.5],
      5: [880.0, 1318.5, 1760.0, 2217.5, 2637.0],
    };
    const notes = firstBlood ? [659.3, 880, 1174.7, 1760] : chordMap[tier];

    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.048;
      const osc = this.ctx.createOscillator();
      osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * (headshot ? 1.06 : 1), t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (i === notes.length - 1 ? 0.36 : 0.2));
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });

    // High shimmer snap on Headshot or Ace
    if (headshot || tier >= 4) {
      const snap = this.ctx.createOscillator();
      snap.type = 'sine';
      snap.frequency.setValueAtTime(3120, now + 0.03);
      snap.frequency.exponentialRampToValueAtTime(2080, now + 0.19);
      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(0.075, now + 0.03);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      snap.connect(sGain);
      sGain.connect(this.ctx.destination);
      snap.start(now + 0.03);
      snap.stop(now + 0.21);
    }
  }

  public playPickup(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playWeaponSwitch(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.setValueAtTime(920, now + 0.035);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playIceDeploy(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1280, now + 0.18);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playIceShatter(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.22);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.2);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  }

  public playRadioCall(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.setValueAtTime(1320, now + 0.06);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playVictoryFanfare(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [
      { freq: 523.25, at: 0.0, dur: 0.16, vol: 0.14 },
      { freq: 659.25, at: 0.12, dur: 0.16, vol: 0.14 },
      { freq: 783.99, at: 0.24, dur: 0.18, vol: 0.15 },
      { freq: 1046.5, at: 0.38, dur: 0.65, vol: 0.19 },
      { freq: 783.99, at: 0.38, dur: 0.65, vol: 0.1 },
      { freq: 659.25, at: 0.38, dur: 0.65, vol: 0.09 },
    ];
    for (const n of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.at);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + n.at);
      gain.gain.linearRampToValueAtTime(n.vol, now + n.at + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.at + n.dur);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + n.at);
      osc.stop(now + n.at + n.dur + 0.02);
    }
  }

  public playCrystalEarned(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = [880, 1174.66, 1567.98];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.055 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.24);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.26);
    });
  }

  public playFootstep(
    surface: FootstepSurface,
    distance = 0,
    sprinting = false,
    crouching = false
  ): void {
    if (this.muted || !this.ctx) return;
    if (distance > 38) return;

    const atten = distance <= 0.5 ? 1 : Math.max(0.06, Math.pow(1 - distance / 38, 1.55));
    const posture = sprinting ? 1.18 : crouching ? 0.52 : 0.88;
    const pitchJitter = 0.92 + Math.random() * 0.16;
    const vol = atten * posture;
    const now = this.ctx.currentTime;

    const playNoiseBurst = (
      dur: number,
      filterType: BiquadFilterType,
      freq: number,
      q: number,
      gainVal: number,
      delay = 0,
      endFreq?: number
    ) => {
      if (!this.ctx) return;
      const bufSize = Math.max(128, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        const t = i / bufSize;
        const attack = Math.min(1, t / 0.12);
        const decay = Math.pow(1 - t, surface === 'grass' || surface === 'sand' ? 1.6 : 2.5);
        data[i] = (Math.random() * 2 - 1) * attack * decay;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq * pitchJitter, now + delay);
      if (endFreq) {
        filter.frequency.exponentialRampToValueAtTime(endFreq * pitchJitter, now + delay + dur);
      }
      filter.Q.value = q;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.002, gainVal * vol), now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.ctx.destination);
      src.start(now + delay);
    };

    const playBodyThud = (
      type: OscillatorType,
      startFreq: number,
      endFreq: number,
      dur: number,
      gainVal: number,
      delay = 0
    ) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq * pitchJitter, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, endFreq * pitchJitter), now + delay + dur);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.002, gainVal * vol), now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);

      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.01);
    };

    if (surface === 'asphalt') {
      // Hard pavement: crisp boot tap + tight urban impact
      playNoiseBurst(0.036, 'bandpass', 2050, 1.4, 0.14);
      playBodyThud('triangle', 190, 74, 0.045, 0.14);
    } else if (surface === 'grass') {
      // Turf/grass: soft organic swish + muted soil thud
      playNoiseBurst(0.075, 'bandpass', 2850, 0.75, 0.11);
      playBodyThud('sine', 105, 52, 0.055, 0.065);
    } else if (surface === 'wood') {
      // House wood planks: warm hollow knock + resonant plank overtone
      playNoiseBurst(0.052, 'bandpass', 690, 1.25, 0.12);
      playBodyThud('triangle', 220, 118, 0.085, 0.16);
      playBodyThud('sine', 345, 190, 0.07, 0.075, 0.005);
    } else if (surface === 'indoor_concrete') {
      // House concrete/barracks floor: crisp tap + subtle indoor room slapback
      playNoiseBurst(0.032, 'bandpass', 1420, 1.35, 0.13);
      playBodyThud('triangle', 158, 70, 0.05, 0.13);
      playNoiseBurst(0.045, 'bandpass', 1100, 1.1, 0.04, 0.048);
    } else if (surface === 'sand') {
      // Coastal beach sand: granular gritty crunch
      playNoiseBurst(0.078, 'highpass', 2300, 0.9, 0.1);
      playBodyThud('sine', 92, 48, 0.05, 0.055);
    } else {
      // Shallow water: wet splash + droplet tone
      playNoiseBurst(0.115, 'bandpass', 920, 0.95, 0.16, 0, 2150);
      playBodyThud('sine', 340, 540, 0.065, 0.05, 0.01);
    }
  }

  public updateVehicleEngine(active: boolean, speed: number): void {
    if (!this.ctx || this.muted) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      return;
    }

    if (active && !this.engineOsc) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 58;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 210;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
    }

    if (this.engineOsc && this.engineGain) {
      const now = this.ctx.currentTime;
      if (active) {
        const rpmFreq = 54 + Math.min(95, Math.abs(speed) * 3.1);
        this.engineOsc.frequency.setTargetAtTime(rpmFreq, now, 0.08);
        this.engineGain.gain.setTargetAtTime(0.055, now, 0.08);
      } else {
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }
  }

  public updateHelicopter(active: boolean, distance: number): void {
    if (!this.ctx || this.muted) {
      if (this.heliGain && this.ctx) {
        this.heliGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }

    if (active && !this.heliOsc) {
      this.heliOsc = this.ctx.createOscillator();
      this.heliOsc.type = 'sawtooth';
      this.heliOsc.frequency.value = 38;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 165;

      const chopGain = this.ctx.createGain();
      chopGain.gain.value = 0.55;

      this.heliLfo = this.ctx.createOscillator();
      this.heliLfo.type = 'sine';
      this.heliLfo.frequency.value = 11.5;

      const lfoDepth = this.ctx.createGain();
      lfoDepth.gain.value = 0.45;
      this.heliLfo.connect(lfoDepth);
      lfoDepth.connect(chopGain.gain);

      this.heliGain = this.ctx.createGain();
      this.heliGain.gain.value = 0;

      this.heliOsc.connect(filter);
      filter.connect(chopGain);
      chopGain.connect(this.heliGain);
      this.heliGain.connect(this.ctx.destination);

      this.heliOsc.start();
      this.heliLfo.start();
    }

    if (this.heliGain) {
      const now = this.ctx.currentTime;
      if (active && distance < 270) {
        const atten = Math.max(0, 1 - distance / 270);
        this.heliGain.gain.setTargetAtTime(0.085 * atten * atten, now, 0.12);
      } else {
        this.heliGain.gain.setTargetAtTime(0, now, 0.12);
      }
    }
  }

  public playParachuteOpen(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 0.34;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const t = i / bufSize;
      const snap = Math.exp(-t * 8) * 0.9 + Math.sin(t * Math.PI) * 0.55;
      data[i] = (Math.random() * 2 - 1) * snap;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1150, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(420, now + dur);
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);

    const thump = this.ctx.createOscillator();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(145, now);
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.12);
    const tGain = this.ctx.createGain();
    tGain.gain.setValueAtTime(0.18, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    thump.connect(tGain);
    tGain.connect(this.ctx.destination);
    thump.start(now);
    thump.stop(now + 0.14);
  }

  public updateWindRush(active: boolean, intensity: number): void {
    if (!this.ctx || this.muted) {
      if (this.windGain && this.ctx) {
        this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }

    if (active && !this.windSource) {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        prev = prev * 0.92 + white * 0.08;
        data[i] = prev * 3.5;
      }

      this.windSource = this.ctx.createBufferSource();
      this.windSource.buffer = buf;
      this.windSource.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 550;
      this.windFilter.Q.value = 0.7;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;

      this.windSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.ctx.destination);
      this.windSource.start();
    }

    if (this.windGain && this.windFilter) {
      const now = this.ctx.currentTime;
      if (active) {
        const clamped = Math.max(0.2, Math.min(1.4, intensity));
        this.windFilter.frequency.setTargetAtTime(340 + clamped * 480, now, 0.1);
        this.windGain.gain.setTargetAtTime(0.045 * clamped, now, 0.1);
      } else {
        this.windGain.gain.setTargetAtTime(0, now, 0.1);
      }
    }
  }

  public playWallImpact(distance = 0): void {
    if (this.muted || !this.ctx || distance > 75) return;
    const atten = Math.max(0.08, 1 - distance / 75);
    const now = this.ctx.currentTime;

    const dur = 0.085;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 3.0);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650 + Math.random() * 650, now);
    filter.Q.value = 1.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11 * atten, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);

    // Subtle crisp ricochet zing on close impacts
    if (distance < 34 && Math.random() < 0.45) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200 + Math.random() * 900, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
      const oGain = this.ctx.createGain();
      oGain.gain.setValueAtTime(0.038 * atten, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(oGain);
      oGain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  }

  public playThunder(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 2.4;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufSize; i++) {
      const t = i / bufSize;
      const white = Math.random() * 2 - 1;
      last = last * 0.96 + white * 0.04;
      const swell = Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5) * Math.pow(1 - t, 1.35);
      const crackle = t < 0.18 ? (Math.random() * 2 - 1) * 0.25 * (1 - t / 0.18) : 0;
      data[i] = (last * 4.2 * swell + crackle) * 0.9;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(95, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  public updateWeatherAudio(weather: WeatherType, active: boolean, indoors = false): void {
    if (!this.ctx || this.muted || !active || weather === 'clear') {
      if (this.ctx) {
        const now = this.ctx.currentTime;
        if (this.weatherGain) this.weatherGain.gain.setTargetAtTime(0, now, 0.28);
        if (this.weatherHighGain) this.weatherHighGain.gain.setTargetAtTime(0, now, 0.28);
      }
      return;
    }

    if (!this.weatherSrc) {
      const len = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      // Pink-ish smooth noise buffer
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 1.15));
      }

      this.weatherSrc = this.ctx.createBufferSource();
      this.weatherSrc.buffer = buf;
      this.weatherSrc.loop = true;

      this.weatherFilter = this.ctx.createBiquadFilter();
      this.weatherFilter.type = 'lowpass';
      this.weatherFilter.frequency.value = 950;
      this.weatherFilter.Q.value = 0.8;

      this.weatherGain = this.ctx.createGain();
      this.weatherGain.gain.value = 0;

      this.weatherHighFilter = this.ctx.createBiquadFilter();
      this.weatherHighFilter.type = 'bandpass';
      this.weatherHighFilter.frequency.value = 2600;
      this.weatherHighFilter.Q.value = 0.7;

      this.weatherHighGain = this.ctx.createGain();
      this.weatherHighGain.gain.value = 0;

      this.weatherLfo = this.ctx.createOscillator();
      this.weatherLfo.type = 'sine';
      this.weatherLfo.frequency.value = 0.22;

      this.weatherLfoDepth = this.ctx.createGain();
      this.weatherLfoDepth.gain.value = 140;

      this.weatherLfo.connect(this.weatherLfoDepth);
      this.weatherLfoDepth.connect(this.weatherFilter.frequency);

      this.weatherSrc.connect(this.weatherFilter);
      this.weatherFilter.connect(this.weatherGain);
      this.weatherGain.connect(this.ctx.destination);

      this.weatherSrc.connect(this.weatherHighFilter);
      this.weatherHighFilter.connect(this.weatherHighGain);
      this.weatherHighGain.connect(this.ctx.destination);

      this.weatherSrc.start();
      this.weatherLfo.start();
    }

    const now = this.ctx.currentTime;
    const shelterMul = indoors ? 0.42 : 1.0;

    if (weather === 'rain') {
      this.weatherFilter!.type = 'lowpass';
      this.weatherFilter!.frequency.setTargetAtTime(indoors ? 420 : 1250, now, 0.35);
      this.weatherFilter!.Q.setTargetAtTime(0.6, now, 0.35);
      this.weatherLfo!.frequency.setTargetAtTime(0.18, now, 0.35);
      this.weatherLfoDepth!.gain.setTargetAtTime(110, now, 0.35);
      this.weatherGain!.gain.setTargetAtTime(0.068 * shelterMul, now, 0.35);

      this.weatherHighFilter!.frequency.setTargetAtTime(indoors ? 1200 : 3200, now, 0.35);
      this.weatherHighGain!.gain.setTargetAtTime(indoors ? 0.01 : 0.042, now, 0.35);
    } else if (weather === 'fog') {
      this.weatherFilter!.type = 'lowpass';
      this.weatherFilter!.frequency.setTargetAtTime(indoors ? 180 : 280, now, 0.45);
      this.weatherFilter!.Q.setTargetAtTime(1.1, now, 0.45);
      this.weatherLfo!.frequency.setTargetAtTime(0.12, now, 0.45);
      this.weatherLfoDepth!.gain.setTargetAtTime(65, now, 0.45);
      this.weatherGain!.gain.setTargetAtTime(0.036 * shelterMul, now, 0.45);
      this.weatherHighGain!.gain.setTargetAtTime(0.003, now, 0.45);
    } else if (weather === 'sandstorm') {
      this.weatherFilter!.type = 'bandpass';
      this.weatherFilter!.frequency.setTargetAtTime(indoors ? 290 : 520, now, 0.3);
      this.weatherFilter!.Q.setTargetAtTime(1.85, now, 0.3);
      this.weatherLfo!.frequency.setTargetAtTime(0.28, now, 0.3);
      this.weatherLfoDepth!.gain.setTargetAtTime(indoors ? 90 : 230, now, 0.3);
      this.weatherGain!.gain.setTargetAtTime(0.088 * shelterMul, now, 0.3);

      this.weatherHighFilter!.frequency.setTargetAtTime(indoors ? 1400 : 2750, now, 0.3);
      this.weatherHighGain!.gain.setTargetAtTime(indoors ? 0.008 : 0.048, now, 0.3);
    }
  }

  public playSlide(): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const dur = 0.58;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1450, now);
      filter.frequency.exponentialRampToValueAtTime(340, now + dur);
      filter.Q.value = 1.25;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
    } catch {
      // Ignore audio errors
    }
  }

  public playJumpPad(): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.36);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, now);
      filter.frequency.exponentialRampToValueAtTime(3200, now + 0.28);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.17, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.46);

      // Air burst
      const sub = this.ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(190, now);
      sub.frequency.exponentialRampToValueAtTime(55, now + 0.22);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.24, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      sub.connect(sg);
      sg.connect(this.ctx.destination);
      sub.start(now);
      sub.stop(now + 0.26);
    } catch {
      // Ignore audio errors
    }
  }

  public playGrenadeThrow(): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch {
      // Ignore audio errors
    }
  }

  public playExplosion(distance: number, heavy = false): void {
    if (this.muted || !this.ctx) return;
    const maxRange = heavy ? 175 : 120;
    if (distance > maxRange) return;
    try {
      const att = Math.pow(1 - distance / maxRange, 1.45);
      const now = this.ctx.currentTime;
      const dur = heavy ? 1.15 : 0.78;

      // Low shockwave punch
      const sub = this.ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(heavy ? 95 : 120, now);
      sub.frequency.exponentialRampToValueAtTime(24, now + dur * 0.72);
      const subGain = this.ctx.createGain();
      subGain.gain.setValueAtTime((heavy ? 0.55 : 0.42) * att, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.78);
      sub.connect(subGain);
      subGain.connect(this.ctx.destination);
      sub.start(now);
      sub.stop(now + dur * 0.8);

      // Blast roar noise
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.35);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(heavy ? 1100 : 1850, now);
      lp.frequency.exponentialRampToValueAtTime(140, now + dur);

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime((heavy ? 0.46 : 0.34) * att, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.ctx.destination);
      src.start(now);
    } catch {
      // Ignore audio errors
    }
  }

  public playSmokeHiss(distance: number): void {
    if (this.muted || !this.ctx || distance > 85) return;
    try {
      const att = Math.max(0.08, 1 - distance / 85);
      const now = this.ctx.currentTime;
      const dur = 0.95;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2400, now);
      hp.frequency.exponentialRampToValueAtTime(980, now + dur);
      hp.Q.value = 0.8;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16 * att, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(hp);
      hp.connect(g);
      g.connect(this.ctx.destination);
      src.start(now);
    } catch {
      // Ignore audio errors
    }
  }

  public playUavPing(): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const freqs = [880, 1320];
      freqs.forEach((f, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.09);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now + idx * 0.09);
        g.gain.linearRampToValueAtTime(0.11, now + idx * 0.09 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.34);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.36);
      });
    } catch {
      // Ignore audio errors
    }
  }

  public playArmorPlate(): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      [320, 480, 660].forEach((f, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.055);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.1, now + i * 0.055);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.1);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.11);
      });
    } catch {
      // Ignore audio errors
    }
  }

  public playEvoUpgrade(): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      [440, 554.37, 659.25, 880].forEach((f, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.075);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now + i * 0.075);
        g.gain.linearRampToValueAtTime(0.14, now + i * 0.075 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.36);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now + i * 0.075);
        osc.stop(now + i * 0.075 + 0.38);
      });
    } catch {
      // Ignore audio errors
    }
  }

  public playRedZoneSiren(): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.linearRampToValueAtTime(590, now + 0.55);
      osc.frequency.linearRampToValueAtTime(310, now + 1.1);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 950;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.18);
    } catch {
      // Ignore audio errors
    }
  }
}

export const tacticalAudio = new TacticalAudio();
