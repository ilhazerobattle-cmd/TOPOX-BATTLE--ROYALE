export interface VoiceRtcSignal {
  sdp?: { type: string; sdp?: string };
  candidate?: { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
}

interface VoiceCallCallbacks {
  sendSignal: (targetId: string, signal: VoiceRtcSignal) => void;
  onMicChanged: (enabled: boolean, error?: string | null) => void;
  onSpeakingChanged: (talking: boolean) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

export class VoiceCallManager {
  private callbacks: VoiceCallCallbacks;
  private localStream: MediaStream | null = null;
  private micEnabled = false;
  private speakerEnabled = true;
  private selfId = '';
  private knownPeers = new Set<string>();
  private peers = new Map<string, RTCPeerConnection>();
  private audioElements = new Map<string, HTMLAudioElement>();

  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private meterData: Uint8Array<ArrayBuffer> | null = null;
  private meterTimer = 0;
  private lastTalking = false;

  constructor(callbacks: VoiceCallCallbacks) {
    this.callbacks = callbacks;
  }

  public isMicAvailable(): boolean {
    return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
  }

  public isMicEnabled(): boolean {
    return this.micEnabled;
  }

  public isSpeakerEnabled(): boolean {
    return this.speakerEnabled;
  }

  public setSpeakerEnabled(enabled: boolean): void {
    this.speakerEnabled = enabled;
    for (const audio of this.audioElements.values()) {
      audio.muted = !enabled;
    }
  }

  public async toggleMic(): Promise<void> {
    if (this.micEnabled) {
      this.disableMic();
      return;
    }
    await this.enableMic();
  }

  public async enableMic(): Promise<void> {
    if (!this.isMicAvailable()) {
      this.callbacks.onMicChanged(false, 'Navegador sem suporte a microfone');
      return;
    }
    try {
      if (!this.localStream) {
        // Captura CRUA de propósito (2026-12-11, bug do Gilberto: "o chat
        // de voz tá tirando o som do jogo"). Com echoCancellation/
        // noiseSuppression/autoGainControl ligados, o Android trata a
        // captura como chamada de voz (fonte VOICE_COMMUNICATION): o
        // aparelho entra em modo de comunicação, o som do jogo é abaixado/
        // desviado para o alto-falante de ouvido e parece que o jogo ficou
        // mudo. Com os três desligados a captura é de microfone comum e o
        // som do jogo continua no volume/rota normais. Troca aceita: se um
        // dia houver colega real no alto-falante, pode dar um pouco de eco.
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            channelCount: 1,
          },
          video: false,
        });
      }
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = true;
      }
      this.micEnabled = true;
      this.setAudioSessionType('play-and-record');
      this.attachLocalTracksToAllPeers();
      this.startSpeakingDetector();
      this.callbacks.onMicChanged(true, null);
    } catch {
      this.micEnabled = false;
      this.callbacks.onMicChanged(false, 'Permissão de microfone negada ou indisponível');
    }
  }

  public disableMic(): void {
    this.micEnabled = false;
    // Solta o microfone DE VERDADE (2026-12-11): antes era só
    // track.enabled = false e a captura continuava viva para sempre — o
    // Android ficava em modo de comunicação e o som do jogo continuava
    // morto mesmo depois de desligar a voz. Parar as tracks encerra a
    // captura e devolve o áudio do aparelho ao normal. Ligar de novo
    // pede um stream novo (enableMic já trata localStream nulo).
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    this.stopSpeakingDetector();
    this.setAudioSessionType('playback');
    if (this.lastTalking) {
      this.lastTalking = false;
      this.callbacks.onSpeakingChanged(false);
    }
    this.callbacks.onMicChanged(false, null);
  }

  // Audio Session API (Safari/iOS): com o microfone ligado a sessão é
  // play-and-record; desligado, volta a playback para o som do jogo
  // recuperar rota/volume normais. No Android/Chrome não existe — o
  // try/catch deixa passar sem efeito.
  private setAudioSessionType(type: 'playback' | 'play-and-record'): void {
    try {
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = type;
    } catch {
      // Sem suporte: ignora.
    }
  }

  private stopSpeakingDetector(): void {
    if (this.meterTimer) {
      clearInterval(this.meterTimer);
      this.meterTimer = 0;
    }
    this.analyser = null;
    this.meterData = null;
    if (this.audioCtx) {
      const ctx = this.audioCtx;
      this.audioCtx = null;
      void ctx.close().catch(() => {});
    }
  }

  public syncPeers(selfId: string, peerIds: string[]): void {
    this.selfId = selfId;
    const next = new Set(peerIds.filter((id) => id && id !== selfId));
    this.knownPeers = next;

    // Remove departed peers
    for (const id of Array.from(this.peers.keys())) {
      if (!next.has(id)) {
        this.closePeer(id);
      }
    }

    // Create connections for new peers (deterministic initiator: lexicographically smaller id)
    if (typeof RTCPeerConnection === 'undefined') return;
    for (const peerId of next) {
      if (!this.peers.has(peerId)) {
        const isInitiator = this.selfId < peerId;
        void this.ensurePeer(peerId, isInitiator);
      }
    }
  }

  public async handleSignal(fromId: string, signal: VoiceRtcSignal): Promise<void> {
    if (!fromId || typeof RTCPeerConnection === 'undefined') return;
    this.knownPeers.add(fromId);
    const pc = await this.ensurePeer(fromId, false);

    try {
      if (signal.sdp) {
        const desc = new RTCSessionDescription({
          type: signal.sdp.type as RTCSdpType,
          sdp: signal.sdp.sdp,
        });
        await pc.setRemoteDescription(desc);
        if (desc.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (pc.localDescription) {
            this.callbacks.sendSignal(fromId, {
              sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
            });
          }
        }
      } else if (signal.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      }
    } catch {
      // Ignore transient WebRTC negotiation races
    }
  }

  private async ensurePeer(peerId: string, createOfferNow: boolean): Promise<RTCPeerConnection> {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peers.set(peerId, pc);

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    } else {
      // Ensure audio transceiver is ready to receive remote call audio even before local mic is enabled
      pc.addTransceiver('audio', { direction: 'sendrecv' });
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.callbacks.sendSignal(peerId, {
          candidate: {
            candidate: ev.candidate.candidate,
            sdpMid: ev.candidate.sdpMid,
            sdpMLineIndex: ev.candidate.sdpMLineIndex,
          },
        });
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0] || new MediaStream([ev.track]);
      let audio = this.audioElements.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        this.audioElements.set(peerId, audio);
      }
      audio.muted = !this.speakerEnabled;
      audio.srcObject = stream;
      void audio.play().catch(() => {
        // Autoplay policy will resume once user clicks/touches
      });
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.closePeer(peerId);
      }
    };

    if (createOfferNow) {
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (pc.localDescription) {
          this.callbacks.sendSignal(peerId, {
            sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
          });
        }
      } catch {
        // Ignore offer errors
      }
    }

    return pc;
  }

  private attachLocalTracksToAllPeers(): void {
    if (!this.localStream) return;
    const tracks = this.localStream.getAudioTracks();
    if (tracks.length === 0) return;

    for (const [peerId, pc] of this.peers.entries()) {
      const senders = pc.getSenders();
      const audioSender = senders.find((s) => s.track?.kind === 'audio' || s.track === null);
      if (audioSender) {
        void audioSender.replaceTrack(tracks[0]).catch(() => {});
      } else {
        pc.addTrack(tracks[0], this.localStream);
      }

      if (this.selfId < peerId) {
        void pc
          .createOffer()
          .then((offer) => pc.setLocalDescription(offer))
          .then(() => {
            if (pc.localDescription) {
              this.callbacks.sendSignal(peerId, {
                sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
              });
            }
          })
          .catch(() => {});
      }
    }
  }

  private startSpeakingDetector(): void {
    if (!this.localStream || this.meterTimer) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.audioCtx = new AudioCtx();
      const source = this.audioCtx.createMediaStreamSource(this.localStream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      source.connect(this.analyser);
      const buf = new ArrayBuffer(this.analyser.frequencyBinCount);
      this.meterData = new Uint8Array(buf);

      this.meterTimer = window.setInterval(() => {
        if (!this.micEnabled || !this.analyser || !this.meterData) {
          if (this.lastTalking) {
            this.lastTalking = false;
            this.callbacks.onSpeakingChanged(false);
          }
          return;
        }
        this.analyser.getByteFrequencyData(this.meterData);
        let sum = 0;
        for (let i = 0; i < this.meterData.length; i++) sum += this.meterData[i];
        const avg = sum / this.meterData.length;
        const talkingNow = avg > 14;
        if (talkingNow !== this.lastTalking) {
          this.lastTalking = talkingNow;
          this.callbacks.onSpeakingChanged(talkingNow);
        }
      }, 120);
    } catch {
      // Ignore analyzer errors
    }
  }

  private closePeer(peerId: string): void {
    const pc = this.peers.get(peerId);
    if (pc) {
      pc.close();
      this.peers.delete(peerId);
    }
    const audio = this.audioElements.get(peerId);
    if (audio) {
      audio.srcObject = null;
      this.audioElements.delete(peerId);
    }
  }

  public dispose(): void {
    this.disableMic(); // para tracks + detector e restaura a sessão de áudio
    for (const peerId of Array.from(this.peers.keys())) {
      this.closePeer(peerId);
    }
    this.knownPeers.clear();
  }
}
