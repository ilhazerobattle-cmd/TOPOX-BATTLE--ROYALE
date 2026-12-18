import { useEffect, useRef, useState } from 'react';
import { Ban, Crown, RefreshCw, X } from 'lucide-react';
import { GameHud } from './GameHud.tsx';
import { LobbyOverlay } from './LobbyOverlay.tsx';
import { MobileHudEditorModal } from './MobileHudEditorModal.tsx';
import { OwnerPanelModal } from './OwnerPanelModal.tsx';
import { PasseRupturaOverlay, type LobbyJumpTarget } from './PasseRupturaOverlay.tsx';
import { PcControlsModal } from './PcControlsModal.tsx';
import {
  auth,
  isVerifiedOwnerUser,
  onAuthStateChanged,
  signInOwnerWithGoogle,
  type User,
} from './firebase.ts';
import { tacticalAudio } from './audio.ts';
import { lobbyMusicPlayer } from './lobbyMusic.ts';
import { tacticalHaptics } from './haptics.ts';
import {
  DEFAULT_LOBBY_TRACK,
  type AiLobbyTrack,
  type LobbyMusicVibe,
} from './lobbyMusicTypes.ts';
import {
  BattleRoyaleEngine,
  type LocalHudState,
  type MissionGameplayEvent,
} from './engine.ts';
import {
  DEFAULT_APPEARANCE,
  normalizeCharacterGlb,
  type CharacterAppearance,
  type ControlScheme,
  type GraphicsQuality,
  type MsiResolutionId,
  type OnlinePlayerInfo,
  type ServerMessage,
  type SquadInvite,
  type SquadState,
  type TargetFps,
  type TeamMode,
} from './protocol.ts';
import {
  PERF_TIERS,
  clearManualPerfTier,
  loadManualPerfTier,
  perfTierForQuality,
  resolveInitialPerfTier,
  saveManualPerfTier,
  type PerfTier,
} from './perfTiers.ts';
import {
  LEVEL_BUY_PRICE_DIAMONDS,
  MAX_PASS_LEVEL,
  PASSE_RUPTURA_TIERS,
  PASS_PRICE_DIAMONDS,
  XP_PER_LEVEL,
  getPassLevelInfo,
  type MissionDefinition,
  type PassReward,
} from './battlePass.ts';
import {
  SHOP_ITEMS,
  loadStoreProfile,
  saveStoreProfile,
  todayDayKey,
  type PlayerStoreProfile,
  type ShopItem,
} from './shopCatalog.ts';
import {
  MASTER_POINTS,
  MASTER_SHIRT_ITEM_ID,
  applyRankedDelta,
  calculateRankedPoints,
  compareRankLabels,
  getRankInfo,
  type LastRankedResult,
  type RankedMatchResult,
} from './ranked.ts';
import { GamepadConfigModal } from './GamepadConfigModal.tsx';
import {
  loadGamepadControls,
  loadMobileHudLayout,
  loadPcControls,
  saveGamepadControls,
  saveMobileHudLayout,
  savePcControls,
  type GamepadControlsConfig,
  type MobileHudLayout,
  type PcControlsConfig,
} from './controlsConfig.ts';
import {
  loadSocialProfile,
  sanitizeUid,
  saveSocialProfile,
  type LocalSocialProfile,
} from './socialStorage.ts';
import {
  applyNickChange,
  loadNickState,
  saveNickState,
  type NickChangeResult,
  type NickState,
} from './nickChange.ts';

const INITIAL_HUD: LocalHudState = {
  connected: false,
  inLobby: true,
  characterGlbFailed: false,
  pointerLocked: false,
  playerId: '',
  playerName: 'Operador_BR',
  alive: true,
  dropPhase: 'landed',
  altitude: 0,
  dropSpeedKmh: 0,
  hp: 100,
  maxHp: 100,
  armor: 50,
  maxArmor: 50,
  armorPlates: 2,
  evoTier: 1,
  vestLevel: 0,
  helmetLevel: 0,
  damageDealt: 0,
  evoNextDamage: 120,
  sliding: false,
  canRedeployChute: false,
  kills: 0,
  streak: 0,
  medkits: 2,
  barricades: 2,
  fragGrenades: 2,
  smokeGrenades: 2,
  uavCharges: 1,
  uavActive: false,
  uavSecondsLeft: 0,
  activeSlot: 0,
  weapons: [],
  reloading: false,
  inVehicleId: null,
  vehicleName: null,
  vehicleSpeedKmh: 0,
  vehicleHp: 0,
  vehicleMaxHp: 1,
  nearbyPrompt: null,
  aliveCount: 0,
  teamMode: 'solo',
  totalCount: 0,
  mapId: 'ilha_aurora',
  phase: 'active',
  winnerName: null,
  victoryEmote: 'champion',
  zonePhase: 1,
  zoneShrinking: false,
  zoneNextIn: 25,
  outsideZone: false,
  killFeed: [],
  leaderboard: [],
  lastKillBanner: null,
  crystalBonusBanner: null,
  callFeed: [],
  spectating: false,
  spectateTarget: null,
  hitmarkerAt: 0,
  hitKilled: false,
  hitHeadshot: false,
  hitShieldBreak: false,
  damagePopups: [],
  damageFlashAt: 0,
  minimapPlayers: [],
  minimapVehicles: [],
  minimapBarricades: [],
  minimapCalls: [],
  minimapHelicopter: null,
  minimapAirdrops: [],
  minimapJumpPads: [],
  minimapUavEnemies: [],
  redZone: null,
  inRedZone: false,
  shelteredFromRedZone: false,
  evoUpgradeBanner: null,
  playerPos: { x: 0, z: 28 },
  zoneInfo: { x: 0, z: 0, r: 215, tx: 0, tz: 0, tr: 135 },
  fps: 60,
  effectiveQuality: 'medium',
  graphicsDynamicScale: 1,
  isSoftwareGl: false,
  adsActive: false,
  activeScope: 'red_dot',
  playerYaw: 0,
  scopeTarget: null,
  micEnabled: false,
  micAvailable: false,
  micError: null,
  speakerEnabled: true,
  talkingNames: [],
  voicePeerCount: 0,
  weather: { type: 'clear', intensity: 0, nextChangeIn: 0, locked: true },
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BattleRoyaleEngine | null>(null);

  const [hud, setHud] = useState<LocalHudState>(INITIAL_HUD);
  // Nick travado (2026-12-09): a 1ª vez é grátis, depois cada troca custa
  // 99 Rubis (Dimas). O nick salvo volta a ser o nome do jogador no reload.
  const [nickState, setNickState] = useState<NickState>(() => loadNickState());
  const [playerName, setPlayerName] = useState(
    () => loadNickState().nick || 'Operador_BR'
  );
  const [roomId, setRoomId] = useState('BR-ALPHA');
  // Modo de equipe (2026-12-09, 30 bots em todo modo): Solo 31 FFA / Dupla 16x2 / Trio 10x3 / Esquadrão 8x4.
  // Salvo no navegador junto com as outras configurações do lobby.
  const [teamMode, setTeamMode] = useState<TeamMode>(() => {
    if (typeof window === 'undefined') return 'solo';
    const saved = window.localStorage.getItem('apex-team-mode');
    return saved === 'duo' || saved === 'trio' || saved === 'squad' ? saved : 'solo';
  });
  const [resolutionId, setResolutionId] = useState<MsiResolutionId>('msi_fhd');
  // Níveis de Desempenho (perfTiers.ts, 2026-12-09): o nível inicial é a
  // escolha MANUAL salva no navegador, se houver; senão, a detecção
  // automática (núcleos, RAM, tela, GPU — Adreno 610 do Moto G9 →
  // Equilibrado). O jogador troca no lobby quando quiser.
  const [perfInit] = useState(() => resolveInitialPerfTier());
  const [manualPerfTier, setManualPerfTier] = useState<PerfTier | null>(() =>
    loadManualPerfTier()
  );
  const [quality, setQuality] = useState<GraphicsQuality>(() => {
    // Ultra/Realista são escolhas manuais acima do Alto: sem guardar a
    // qualidade exata, reabrir o jogo caía de Ultra para Alto (o nível
    // salvo era só 'alto'). A qualidade exata fica em chave própria e
    // só vale junto de uma escolha manual — Auto continua detectando
    // (Moto G9 → Equilibrado, nunca Ultra sozinho).
    try {
      const savedQuality = window.localStorage.getItem('apex-graphics-quality-v1');
      if (
        loadManualPerfTier() &&
        (savedQuality === 'ultra' || savedQuality === 'realistic' ||
          savedQuality === 'high' || savedQuality === 'medium' || savedQuality === 'low')
      ) {
        return savedQuality;
      }
    } catch {
      // localStorage indisponível — segue o nível resolvido.
    }
    return PERF_TIERS[perfInit.tier].quality;
  });
  // Escolha manual no lobby: salva no navegador e prevalece sobre a
  // detecção na próxima abertura.
  const handleQualityChange = (q: GraphicsQuality) => {
    const tier = perfTierForQuality(q);
    saveManualPerfTier(tier);
    try {
      window.localStorage.setItem('apex-graphics-quality-v1', q);
    } catch {
      // Sem persistência — a escolha vale só nesta sessão.
    }
    setManualPerfTier(tier);
    setQuality(q);
    // Aplica na hora no engine (inclusive reclicar na mesma qualidade
    // depois que o Auto FPS rebaixou o efetivo na partida).
    engineRef.current?.applyChosenQuality(q);
  };
  // Volta ao automático: limpa a escolha manual e usa o nível detectado.
  const handleResetPerfTierAuto = () => {
    clearManualPerfTier();
    try {
      window.localStorage.removeItem('apex-graphics-quality-v1');
    } catch {
      // Nada a fazer.
    }
    setManualPerfTier(null);
    const detectedQuality = PERF_TIERS[perfInit.detected.tier].quality;
    setQuality(detectedQuality);
    // Entrega o nível detectado ao Auto FPS na hora (antes só mudava o
    // estado: o engine seguia com a escolha manual antiga até o efeito
    // de setSettings rodar — e sem saber que tinha voltado ao Auto).
    engineRef.current?.applyAutoQuality(detectedQuality);
  };
  const [targetFps, setTargetFps] = useState<TargetFps>(240);
  const [autoOptimize, setAutoOptimize] = useState(true);
  const [controlScheme, setControlScheme] = useState<ControlScheme>(() =>
    typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
      ? 'mobile'
      : 'emulator'
  );
  // Migração (2026-12-11): seleção salva de um personagem removido
  // (Rogue/Soldado/Bárbaro/Mago) vira Paraquedista.
  const [appearance, setAppearance] = useState<CharacterAppearance>(() => ({
    ...DEFAULT_APPEARANCE,
    characterGlb: normalizeCharacterGlb(DEFAULT_APPEARANCE.characterGlb),
  }));
  const [storeProfile, setStoreProfile] = useState<PlayerStoreProfile>(() => loadStoreProfile());
  /** Resultado da última partida ranqueada (mostrado no lobby e na tela
   *  de vitória). null = nenhuma partida ranqueada desde que abriu. */
  const [lastRanked, setLastRanked] = useState<LastRankedResult | null>(null);
  const [pcControls, setPcControls] = useState<PcControlsConfig>(() => loadPcControls());
  const [gamepadControls, setGamepadControls] = useState<GamepadControlsConfig>(() =>
    loadGamepadControls()
  );
  const [gamepadModalOpen, setGamepadModalOpen] = useState(false);
  const [mobileHudLayout, setMobileHudLayout] = useState<MobileHudLayout>(() =>
    loadMobileHudLayout()
  );
  const [pcModalOpen, setPcModalOpen] = useState(false);
  const [mobileHudModalOpen, setMobileHudModalOpen] = useState(false);
  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [ownerUser, setOwnerUser] = useState<User | null>(null);
  const [ownerZipBusy, setOwnerZipBusy] = useState(false);
  const [ownerZipNotice, setOwnerZipNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [banNotice, setBanNotice] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  // Atualização automática (2026-12-08): o servidor responde GET /version
  // com o hash do build que está no ar. O jogo confere a cada 60 s:
  // se a versão mudar, aparece o aviso no LOBBY ("Nova atualização
  // disponível" + botão "Atualizar agora") e a página recarrega sozinha
  // em 10 s, se o jogador não clicar antes. Na PARTIDA nada acontece —
  // o aviso e a contagem só valem no lobby, para não interromper o
  // jogo no meio. As configurações do lobby ficam salvas no navegador
  // (localStorage), então o reload não perde nome, sala, aparência, etc.
  const [loadedVersion, setLoadedVersion] = useState<string | null>(null);
  const [serverVersion, setServerVersion] = useState<string | null>(null);
  const [updateCountdown, setUpdateCountdown] = useState<number | null>(null);
  const [updateDismissedFor, setUpdateDismissedFor] = useState<string | null>(null);
  const loadedVersionRef = useRef<string | null>(null);
  const updateAvailable =
    serverVersion !== null &&
    loadedVersion !== null &&
    serverVersion !== loadedVersion &&
    updateDismissedFor !== serverVersion;

  useEffect(() => {
    let stopped = false;
    const checkVersion = async () => {
      try {
        const res = await fetch('/version', { cache: 'no-store' });
        if (!res.ok || stopped) return;
        const data = await res.json();
        const v = typeof data?.version === 'string' ? data.version : '';
        if (!v || stopped) return;
        if (!loadedVersionRef.current) {
          // Primeira leitura: é a versão que esta página carregou.
          loadedVersionRef.current = v;
          setLoadedVersion(v);
          return;
        }
        if (v !== loadedVersionRef.current) setServerVersion(v);
      } catch {
        // Servidor antigo sem /version, ou sem rede no momento: ignora
        // em silêncio e tenta de novo na próxima verificação.
      }
    };
    void checkVersion();
    const id = window.setInterval(checkVersion, 60000);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, []);

  // Contagem de 10 s para recarregar sozinho — só no lobby.
  useEffect(() => {
    if (!updateAvailable || !hud.inLobby) return;
    setUpdateCountdown(10);
    const id = window.setInterval(() => {
      setUpdateCountdown((c) => {
        if (c === null || c <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [updateAvailable, hud.inLobby]);

  useEffect(() => {
    if (updateCountdown === 0 && updateAvailable && hud.inLobby) {
      window.location.reload();
    }
  }, [updateCountdown, updateAvailable, hud.inLobby]);
  const [vibrationEnabled, setVibrationEnabled] = useState(() => tacticalHaptics.isEnabled());
  const [lobbyTrack, setLobbyTrack] = useState<AiLobbyTrack>(DEFAULT_LOBBY_TRACK);
  const [lobbyMusicEnabled, setLobbyMusicEnabled] = useState(true);
  const [lobbyMusicVolume, setLobbyMusicVolume] = useState(0.36);
  const [lobbyMusicGenerating, setLobbyMusicGenerating] = useState(false);
  const [lobbyMusicError, setLobbyMusicError] = useState<string | null>(null);
  const [passOverlaySection, setPassOverlaySection] = useState<'passe' | 'missoes' | null>(null);
  const [previewAppearancePatch, setPreviewAppearancePatch] =
    useState<Partial<CharacterAppearance> | null>(null);
  const [lobbyJumpTarget, setLobbyJumpTarget] = useState<(LobbyJumpTarget & { seq: number }) | null>(
    null
  );

  // Lobby Friends & Squad Real-Time Social State
  const [socialProfile, setSocialProfile] = useState<LocalSocialProfile>(() => loadSocialProfile());
  const [socialConnected, setSocialConnected] = useState(false);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerInfo[]>([]);
  const [squad, setSquad] = useState<SquadState | null>(null);
  const [incomingInvites, setIncomingInvites] = useState<SquadInvite[]>([]);
  const [socialFeedback, setSocialFeedback] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const socialWsRef = useRef<WebSocket | null>(null);
  const latestMatchRef = useRef({
    playerName,
    roomId,
    appearance,
    controlScheme,
    inLobby: hud.inLobby,
    uid: socialProfile.uid,
    teamMode,
  });
  latestMatchRef.current = {
    playerName,
    roomId,
    appearance,
    controlScheme,
    inLobby: hud.inLobby,
    uid: socialProfile.uid,
    teamMode,
  };

  useEffect(() => {
    try {
      window.localStorage.setItem('apex-team-mode', teamMode);
    } catch {
      // Sem localStorage: o modo volta para Solo no próximo carregamento.
    }
  }, [teamMode]);

  useEffect(() => {
    saveStoreProfile(storeProfile);
  }, [storeProfile]);

  useEffect(() => {
    saveNickState(nickState);
  }, [nickState]);

  useEffect(() => {
    saveSocialProfile(socialProfile);
  }, [socialProfile]);

  useEffect(() => {
    savePcControls(pcControls);
    engineRef.current?.setPcControls(pcControls);
  }, [pcControls]);

  useEffect(() => {
    saveGamepadControls(gamepadControls);
    engineRef.current?.setGamepadControls(gamepadControls);
  }, [gamepadControls]);

  useEffect(() => {
    saveMobileHudLayout(mobileHudLayout);
  }, [mobileHudLayout]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setOwnerUser(u);
    });
    return () => unsub();
  }, []);

  // Load any previously generated AI lobby track & unlock WebAudio on first user gesture
  useEffect(() => {
    let cancelled = false;
    fetch('/api/lobby-music')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { track?: AiLobbyTrack | null } | null) => {
        if (!cancelled && data?.track) {
          setLobbyTrack(data.track);
          lobbyMusicPlayer.setTrack(data.track);
        }
      })
      .catch(() => {
        // Keep default lobby theme if offline
      });

    const unlockLobbyAudio = () => {
      lobbyMusicPlayer.unlockAndStart();
    };
    window.addEventListener('pointerdown', unlockLobbyAudio, { passive: true });
    window.addEventListener('keydown', unlockLobbyAudio, { passive: true });
    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', unlockLobbyAudio);
      window.removeEventListener('keydown', unlockLobbyAudio);
      lobbyMusicPlayer.dispose();
    };
  }, []);

  useEffect(() => {
    lobbyMusicPlayer.setTrack(lobbyTrack);
  }, [lobbyTrack]);

  useEffect(() => {
    lobbyMusicPlayer.setInLobby(hud.inLobby);
    lobbyMusicPlayer.setMuted(muted);
    lobbyMusicPlayer.setEnabled(lobbyMusicEnabled);
    lobbyMusicPlayer.setVolume(lobbyMusicVolume);
  }, [hud.inLobby, muted, lobbyMusicEnabled, lobbyMusicVolume]);

  // Persistent Lobby WebSocket for Real-Time Friends Presence & Squad Invites
  useEffect(() => {
    let disposed = false;
    let bannedBlocked = false;
    let reconnectTimer: number | null = null;
    let feedbackTimer: number | null = null;

    const showFeedback = (kind: 'info' | 'error', text: string) => {
      setSocialFeedback({ kind, text });
      if (feedbackTimer !== null) window.clearTimeout(feedbackTimer);
      feedbackTimer = window.setTimeout(() => setSocialFeedback(null), 4000);
    };

    const sendRegister = (ws: WebSocket) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      const cur = latestMatchRef.current;
      ws.send(
        JSON.stringify({
          type: 'lobby_register',
          uid: cur.uid,
          name: cur.playerName,
          status: cur.inLobby ? 'lobby' : 'in_match',
          roomId: cur.roomId,
          helmetColor: cur.appearance.helmetColor,
          suitColor: cur.appearance.suitColor,
        })
      );
    };

    const connectSocial = () => {
      if (disposed || bannedBlocked) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      socialWsRef.current = ws;

      ws.onopen = () => {
        setSocialConnected(true);
        sendRegister(ws);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string) as ServerMessage;
          if (msg.type === 'lobby_state') {
            setBanNotice(null);
            setOnlinePlayers(msg.onlinePlayers);
            setSquad(msg.squad);
            setIncomingInvites(msg.incomingInvites);
            if (msg.squad) {
              setRoomId(msg.squad.roomId);
            }
            if (msg.notice) {
              showFeedback('info', msg.notice);
            }
          } else if (msg.type === 'lobby_error') {
            showFeedback('error', msg.message);
          } else if (msg.type === 'banned') {
            bannedBlocked = true;
            setBanNotice(msg.reason || 'Banido pelo dono do jogo.');
            engineRef.current?.leaveToLobby();
            ws.close();
          } else if (msg.type === 'squad_launch') {
            const cur = latestMatchRef.current;
            setPassOverlaySection(null);
            setPreviewAppearancePatch(null);
            setRoomId(msg.roomId);
            engineRef.current?.connectOnline(
              cur.playerName,
              msg.roomId,
              cur.appearance,
              msg.squadId,
              cur.uid,
              msg.mapId,
              cur.teamMode
            );
            if (cur.controlScheme === 'emulator') {
              setTimeout(() => {
                engineRef.current?.requestPointerLock();
              }, 150);
            }
          }
        } catch {
          // Ignore malformed lobby packet
        }
      };

      ws.onclose = () => {
        setSocialConnected(false);
        if (!disposed && !bannedBlocked) {
          reconnectTimer = window.setTimeout(connectSocial, 2000);
        }
      };
    };

    connectSocial();
    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (feedbackTimer !== null) window.clearTimeout(feedbackTimer);
      socialWsRef.current?.close();
      socialWsRef.current = null;
    };
  }, []);

  // Re-sync lobby presence whenever name, status, room, or outfit changes
  useEffect(() => {
    const ws = socialWsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(
      JSON.stringify({
        type: 'lobby_register',
        uid: socialProfile.uid,
        name: playerName,
        status: hud.inLobby ? 'lobby' : 'in_match',
        roomId,
        helmetColor: appearance.helmetColor,
        suitColor: appearance.suitColor,
      })
    );
  }, [
    socialProfile.uid,
    playerName,
    hud.inLobby,
    roomId,
    appearance.helmetColor,
    appearance.suitColor,
  ]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = new BattleRoyaleEngine(
      mount,
      (nextHud) => {
        setHud(nextHud);
      },
      (reward) => {
        setStoreProfile((prev) => ({
          ...prev,
          coins: prev.coins + reward.coins,
          crystals: prev.crystals + reward.crystals,
          unlockedIds: prev.unlockedIds,
          totalKills: prev.totalKills + reward.kills,
          totalWins: prev.totalWins + reward.wins,
        }));
      },
      (reason) => {
        setBanNotice(reason);
      },
      (event: MissionGameplayEvent) => {
        setStoreProfile((prev) => {
          const day = todayDayKey();
          const daily = { ...prev.dailyMissionProgress };
          const season = { ...prev.seasonMissionProgress };
          let xpGain = 0;

          if (event.type === 'match_join') {
            daily.matches += 1;
            season.matches += 1;
            xpGain = 120;
          } else if (event.type === 'kill') {
            daily.kills += 1;
            season.kills += 1;
            xpGain = 150;
            if (event.headshot) {
              daily.headshots += 1;
              season.headshots += 1;
              xpGain += 50;
            }
          } else if (event.type === 'airdrop') {
            daily.airdrops += 1;
            season.airdrops += 1;
            xpGain = 200;
          } else if (event.type === 'gelo') {
            daily.barricades += 1;
            season.barricades += 1;
            xpGain = 40;
          } else if (event.type === 'win') {
            daily.wins += 1;
            season.wins += 1;
            xpGain = 500;
          }

          return {
            ...prev,
            passXp: Math.min((MAX_PASS_LEVEL - 1) * XP_PER_LEVEL + XP_PER_LEVEL, prev.passXp + xpGain),
            dailyMissionProgress: daily,
            seasonMissionProgress: season,
            lastMissionResetDay: prev.lastMissionResetDay || day,
          };
        });
      },
      // Ranqueada: fim da partida (vitória ou derrota). O servidor manda
      // colocação + abates; os PR são calculados aqui com ranked.ts
      // (fonte única da tabela) e guardados no perfil do jogador.
      (result: RankedMatchResult) => {
        let computed: LastRankedResult | null = null;
        let unlockShirt = false;
        setStoreProfile((prev) => {
          const bd = calculateRankedPoints(result.placement, result.kills, result.totalPlayers, prev.rankedPoints);
          const oldPoints = prev.rankedPoints;
          const newPoints = applyRankedDelta(oldPoints, bd.total);
          const oldInfo = getRankInfo(oldPoints);
          const newInfo = getRankInfo(newPoints);
          const promoted = newInfo.tier.minPoints > oldInfo.tier.minPoints;
          const unlockedMasterShirt =
            oldPoints < MASTER_POINTS &&
            newPoints >= MASTER_POINTS &&
            !prev.unlockedIds.includes(MASTER_SHIRT_ITEM_ID);
          if (unlockedMasterShirt) unlockShirt = true;
          computed = {
            ...result,
            pointsDelta: bd.total,
            placementPoints: bd.placementPoints,
            killPoints: bd.killPoints,
            winBonus: bd.winBonus,
            oldPoints,
            newPoints,
            oldLabel: oldInfo.label,
            newLabel: newInfo.label,
            promoted,
            unlockedMasterShirt,
          };
          return {
            ...prev,
            rankedPoints: newPoints,
            rankedMatches: prev.rankedMatches + 1,
            rankedWins: prev.rankedWins + (result.win ? 1 : 0),
            rankedBestTier:
              compareRankLabels(newInfo.label, prev.rankedBestTier) > 0 ? newInfo.label : prev.rankedBestTier,
            unlockedIds: unlockedMasterShirt
              ? [...prev.unlockedIds, MASTER_SHIRT_ITEM_ID]
              : prev.unlockedIds,
          };
        });
        if (computed) setLastRanked(computed);
        if (unlockShirt) {
          // Desbloqueou a Blusa TOPOX: veste na hora.
          const shirt = SHOP_ITEMS.find((it) => it.id === MASTER_SHIRT_ITEM_ID);
          if (shirt) setAppearance((prev) => ({ ...prev, chestBadge: undefined, ...shirt.patch }));
        }
      },
      // Auto-degrade de nível (perfTiers.ts): o engine avisa quando baixa
      // o nível EFETIVO por FPS baixo durante a partida. A escolha do
      // jogador (estado `quality` + localStorage) NÃO é sobrescrita —
      // antes este callback fazia setQuality(nível rebaixado) e o seletor
      // do lobby "voltava pro normal" sozinho segundos depois do clique.
      // O engine restaura a escolha ao voltar ao lobby / nova partida.
      () => {},
      // Otimização (2026-12-09): qualidade inicial para o engine decidir
      // o MSAA na criação do renderer (Leve = sem MSAA). O useEffect roda
      // uma vez, então é o nível resolvido na abertura que vale aqui.
      quality,
      // Escolha manual salva trava o nível desde a abertura (manual é
      // absoluto: Auto FPS nunca desce o nível clicado).
      manualPerfTier !== null
    );
    engineRef.current = engine;
    engine.setPcControls(pcControls);
    engine.setGamepadControls(gamepadControls);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setSettings(
      resolutionId,
      quality,
      controlScheme,
      targetFps,
      autoOptimize,
      manualPerfTier !== null
    );
  }, [resolutionId, quality, controlScheme, targetFps, autoOptimize, manualPerfTier]);

  useEffect(() => {
    const effective = previewAppearancePatch
      ? { ...appearance, ...previewAppearancePatch }
      : appearance;
    engineRef.current?.setCharacterAppearance(effective);
  }, [appearance, previewAppearancePatch]);

  useEffect(() => {
    engineRef.current?.setLobbyPassMode(Boolean(hud.inLobby && passOverlaySection));
  }, [hud.inLobby, passOverlaySection]);

  const handleBuyShopItem = (item: ShopItem) => {
    // Ranqueada: item com patente mínima (Blusa TOPOX = Mestre)
    // não pode ser comprado antes de alcançar a patente — ele desbloqueia
    // grátis ao chegar lá, nunca é vendido.
    if (item.rankRequiredPoints && storeProfile.rankedPoints < item.rankRequiredPoints) return;
    const currency = item.currency ?? 'coins';
    let purchased = false;
    setStoreProfile((prev) => {
      if (prev.unlockedIds.includes(item.id)) return prev;
      if (currency === 'crystals') {
        if (prev.crystals < item.price) return prev;
        purchased = true;
        return {
          ...prev,
          crystals: prev.crystals - item.price,
          unlockedIds: [...prev.unlockedIds, item.id],
        };
      }
      if (prev.coins < item.price) return prev;
      purchased = true;
      return {
        ...prev,
        coins: prev.coins - item.price,
        unlockedIds: [...prev.unlockedIds, item.id],
      };
    });
    if (purchased && currency === 'crystals') {
      tacticalAudio.unlock();
      tacticalAudio.playCrystalEarned();
    }
    // Trocar de roupa tira o selo do peito, salvo se a roupa nova tiver o
    // próprio selo (Blusa TOPOX). Sem isso o selo ficava para sempre.
    setAppearance((prev) => ({ ...prev, chestBadge: undefined, ...item.patch }));
  };

  const handleEquipShopItem = (item: ShopItem) => {
    setAppearance((prev) => ({ ...prev, chestBadge: undefined, ...item.patch }));
  };

  // Troca de nick travada (2026-12-09): 1ª vez grátis, depois 99 Rubis.
  // O desconto só acontece quando a troca é válida; sem saldo, nada muda.
  // O nick novo vira o playerName — aparece no lobby e nas partidas.
  const handleChangeNick = (rawNick: string): NickChangeResult => {
    const result = applyNickChange(nickState, rawNick, storeProfile.crystals);
    if (!result.ok) return result;
    if (result.charged > 0) {
      setStoreProfile((prev) => ({ ...prev, crystals: prev.crystals - result.charged }));
    }
    if (result.state.nick !== nickState.nick) {
      setNickState(result.state);
      setPlayerName(result.state.nick);
    }
    return result;
  };

  const handleClaimDailyCrystals = () => {
    const day = todayDayKey();
    let claimed = false;
    setStoreProfile((prev) => {
      if (prev.lastCrystalClaimDay === day) return prev;
      claimed = true;
      return {
        ...prev,
        crystals: prev.crystals + 10,
        lastCrystalClaimDay: day,
      };
    });
    if (claimed) {
      tacticalAudio.unlock();
      tacticalAudio.playCrystalEarned();
    }
  };

  const handleConvertCoinsToCrystals = () => {
    let converted = false;
    setStoreProfile((prev) => {
      if (prev.coins < 100) return prev;
      converted = true;
      return {
        ...prev,
        coins: prev.coins - 100,
        crystals: prev.crystals + 5,
      };
    });
    if (converted) {
      tacticalAudio.unlock();
      tacticalAudio.playCrystalEarned();
    }
  };

  const applyPassRewardToProfile = (
    prev: PlayerStoreProfile,
    reward: PassReward
  ): { next: PlayerStoreProfile; equipPatch?: Partial<CharacterAppearance> } => {
    let coins = prev.coins;
    let crystals = prev.crystals;
    const unlocked = new Set(prev.unlockedIds);
    let equipPatch: Partial<CharacterAppearance> | undefined;

    if (reward.kind === 'coins' && reward.amount) {
      coins += reward.amount;
    } else if (reward.kind === 'diamonds' && reward.amount) {
      crystals += reward.amount;
    } else if (reward.cosmeticId) {
      unlocked.add(reward.cosmeticId);
      if (reward.cosmeticPatch) {
        equipPatch = reward.cosmeticPatch;
      }
    }

    return {
      next: {
        ...prev,
        coins,
        crystals,
        unlockedIds: Array.from(unlocked),
      },
      equipPatch,
    };
  };

  const handleBuyPass = () => {
    let bought = false;
    setStoreProfile((prev) => {
      if (prev.passPremium || prev.crystals < PASS_PRICE_DIAMONDS) return prev;
      bought = true;
      return {
        ...prev,
        crystals: prev.crystals - PASS_PRICE_DIAMONDS,
        passPremium: true,
      };
    });
    if (bought) {
      tacticalAudio.unlock();
      tacticalAudio.playCrystalEarned();
    }
  };

  const handleBuyPassLevel = () => {
    let upgraded = false;
    setStoreProfile((prev) => {
      const info = getPassLevelInfo(prev.passXp);
      if (info.isMax || prev.crystals < LEVEL_BUY_PRICE_DIAMONDS) return prev;
      upgraded = true;
      return {
        ...prev,
        crystals: prev.crystals - LEVEL_BUY_PRICE_DIAMONDS,
        passXp: Math.min((MAX_PASS_LEVEL - 1) * XP_PER_LEVEL + XP_PER_LEVEL, prev.passXp + XP_PER_LEVEL),
      };
    });
    if (upgraded) {
      tacticalAudio.unlock();
      tacticalAudio.playCrystalEarned();
    }
  };

  const handleClaimTierReward = (level: number, track: 'free' | 'premium') => {
    const tier = PASSE_RUPTURA_TIERS.find((t) => t.level === level);
    if (!tier) return;
    let claimed = false;
    let patchToEquip: Partial<CharacterAppearance> | undefined;

    setStoreProfile((prev) => {
      const info = getPassLevelInfo(prev.passXp);
      if (level > info.level) return prev;
      if (track === 'free') {
        if (prev.claimedFreeLevels.includes(level)) return prev;
        const applied = applyPassRewardToProfile(prev, tier.free);
        claimed = true;
        patchToEquip = applied.equipPatch;
        return {
          ...applied.next,
          claimedFreeLevels: [...applied.next.claimedFreeLevels, level],
        };
      } else {
        if (!prev.passPremium || prev.claimedPremiumLevels.includes(level)) return prev;
        const applied = applyPassRewardToProfile(prev, tier.premium);
        claimed = true;
        patchToEquip = applied.equipPatch;
        return {
          ...applied.next,
          claimedPremiumLevels: [...applied.next.claimedPremiumLevels, level],
        };
      }
    });

    if (claimed) {
      tacticalAudio.unlock();
      tacticalAudio.playCrystalEarned();
      if (patchToEquip) {
        setPreviewAppearancePatch(null);
        setAppearance((prev) => ({ ...prev, ...patchToEquip }));
      }
    }
  };

  const handleClaimAllPassRewards = () => {
    let anyClaimed = false;
    let latestPatch: Partial<CharacterAppearance> | undefined;

    setStoreProfile((prev) => {
      const info = getPassLevelInfo(prev.passXp);
      let next = prev;
      const freeSet = new Set(prev.claimedFreeLevels);
      const premSet = new Set(prev.claimedPremiumLevels);

      for (const tier of PASSE_RUPTURA_TIERS) {
        if (tier.level > info.level) break;
        if (!freeSet.has(tier.level)) {
          const applied = applyPassRewardToProfile(next, tier.free);
          next = applied.next;
          if (applied.equipPatch) latestPatch = applied.equipPatch;
          freeSet.add(tier.level);
          anyClaimed = true;
        }
        if (next.passPremium && !premSet.has(tier.level)) {
          const applied = applyPassRewardToProfile(next, tier.premium);
          next = applied.next;
          if (applied.equipPatch) latestPatch = applied.equipPatch;
          premSet.add(tier.level);
          anyClaimed = true;
        }
      }

      if (!anyClaimed) return prev;
      return {
        ...next,
        claimedFreeLevels: Array.from(freeSet),
        claimedPremiumLevels: Array.from(premSet),
      };
    });

    if (anyClaimed) {
      tacticalAudio.unlock();
      tacticalAudio.playCrystalEarned();
      if (latestPatch) {
        setPreviewAppearancePatch(null);
        setAppearance((prev) => ({ ...prev, ...latestPatch }));
      }
    }
  };

  const handleClaimMission = (mission: MissionDefinition) => {
    let claimed = false;
    setStoreProfile((prev) => {
      if (prev.claimedMissionIds.includes(mission.id)) return prev;
      const progressMap =
        mission.scope === 'diaria'
          ? prev.dailyMissionProgress
          : prev.seasonMissionProgress;
      if ((progressMap[mission.metric] ?? 0) < mission.target) return prev;

      claimed = true;
      return {
        ...prev,
        crystals: prev.crystals + mission.rewardDiamonds,
        coins: prev.coins + (mission.rewardCoins ?? 0),
        passXp: Math.min(
          (MAX_PASS_LEVEL - 1) * XP_PER_LEVEL + XP_PER_LEVEL,
          prev.passXp + mission.rewardPassXp
        ),
        claimedMissionIds: [...prev.claimedMissionIds, mission.id],
      };
    });
    if (claimed) {
      tacticalAudio.unlock();
      tacticalAudio.playCrystalEarned();
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    tacticalAudio.setMuted(next);
    lobbyMusicPlayer.setMuted(next);
    if (!next && hud.inLobby) {
      lobbyMusicPlayer.unlockAndStart();
    }
  };

  const handleToggleLobbyMusic = () => {
    const next = !lobbyMusicEnabled;
    setLobbyMusicEnabled(next);
    lobbyMusicPlayer.setEnabled(next);
    if (next) {
      lobbyMusicPlayer.unlockAndStart();
    }
  };

  const handleGenerateAiLobbyMusic = async (vibe: LobbyMusicVibe, customPrompt: string) => {
    setLobbyMusicGenerating(true);
    setLobbyMusicError(null);
    lobbyMusicPlayer.unlockAndStart();
    try {
      const res = await fetch('/api/lobby-music/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vibe, customPrompt }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        track?: AiLobbyTrack;
        error?: string;
      };
      if (!res.ok || !data.track) {
        setLobbyMusicError(data.error || 'Falha ao criar música do lobby com IA.');
        return;
      }
      setLobbyTrack(data.track);
      setLobbyMusicEnabled(true);
      lobbyMusicPlayer.setTrack(data.track);
      lobbyMusicPlayer.setEnabled(true);
      lobbyMusicPlayer.unlockAndStart();
    } catch {
      setLobbyMusicError('Erro de conexão com o servidor ao gerar música IA.');
    } finally {
      setLobbyMusicGenerating(false);
    }
  };

  const handleToggleVibration = () => {
    const next = !vibrationEnabled;
    setVibrationEnabled(next);
    tacticalHaptics.setEnabled(next);
  };

  const sendSocial = (payload: object) => {
    const ws = socialWsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const handleAddFriend = (uid: string, name?: string) => {
    const cleanUid = sanitizeUid(uid);
    if (!cleanUid || cleanUid === socialProfile.uid) return;
    setSocialProfile((prev) => {
      if (prev.friends.some((f) => f.uid === cleanUid)) return prev;
      return {
        ...prev,
        friends: [
          {
            uid: cleanUid,
            name: (name || cleanUid).trim().slice(0, 18) || cleanUid,
            addedAt: Date.now(),
          },
          ...prev.friends,
        ],
      };
    });
    setSocialFeedback({ kind: 'info', text: `Amigo ${name || cleanUid} adicionado à lista.` });
  };

  const handleRemoveFriend = (uid: string) => {
    setSocialProfile((prev) => ({
      ...prev,
      friends: prev.friends.filter((f) => f.uid !== uid),
    }));
  };

  const handleInvitePlayer = (targetUid: string) => {
    sendSocial({ type: 'lobby_invite', targetUid, roomId });
  };

  const handleRespondInvite = (inviteId: string, accept: boolean) => {
    sendSocial({ type: 'lobby_invite_respond', inviteId, accept });
  };

  const handleLeaveSquad = () => {
    sendSocial({ type: 'lobby_squad_leave' });
  };

  const handleKickMember = (targetUid: string) => {
    sendSocial({ type: 'lobby_squad_kick', targetUid });
  };

  const handleToggleReady = (ready: boolean) => {
    sendSocial({ type: 'lobby_squad_ready', ready });
  };

  const handleSquadRoomChange = (nextRoomId: string) => {
    if (squad && squad.leaderUid === socialProfile.uid) {
      sendSocial({ type: 'lobby_squad_room', roomId: nextRoomId });
    }
  };

  const handleStartMatch = () => {
    if (banNotice) return;
    setPassOverlaySection(null);
    setPreviewAppearancePatch(null);
    if (squad && squad.leaderUid === socialProfile.uid) {
      sendSocial({ type: 'lobby_squad_launch' });
      return;
    }
    engineRef.current?.connectOnline(
      playerName,
      roomId,
      appearance,
      squad?.id || null,
      socialProfile.uid,
      'ilha_aurora',
      teamMode
    );
    if (controlScheme === 'emulator') {
      setTimeout(() => {
        engineRef.current?.requestPointerLock();
      }, 150);
    }
  };

  const handleLeaveMatch = () => {
    engineRef.current?.leaveToLobby();
  };

  const handleSignInAsOwner = async () => {
    if (isVerifiedOwnerUser(ownerUser)) {
      setOwnerModalOpen(true);
      return;
    }
    try {
      const signedUser = await signInOwnerWithGoogle();
      setOwnerUser(signedUser);
      setOwnerModalOpen(true);
    } catch {
      setOwnerModalOpen(true);
    }
  };

  const showOwnerZipNotice = (kind: 'ok' | 'err', text: string) => {
    setOwnerZipNotice({ kind, text });
    window.setTimeout(() => {
      setOwnerZipNotice((curr) => (curr?.text === text ? null : curr));
    }, 5200);
  };

  const handleQuickOwnerZip = async () => {
    if (!ownerUser || !isVerifiedOwnerUser(ownerUser)) {
      setOwnerModalOpen(true);
      return;
    }
    setOwnerZipBusy(true);
    setOwnerZipNotice(null);
    try {
      const token = await ownerUser.getIdToken();
      const res = await fetch('/api/owner/download-zip', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        showOwnerZipNotice('err', 'Faça login como dono no painel para baixar o ZIP.');
        setOwnerModalOpen(true);
        return;
      }
      const countHeader = res.headers.get('X-Zip-File-Count');
      const fileCount = countHeader ? Number(countHeader) : 0;
      const blob = await res.blob();
      if (!blob.size) {
        showOwnerZipNotice('err', 'O arquivo ZIP gerado veio vazio.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'apex-drop-br.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      const kb = (blob.size / 1024).toFixed(0);
      showOwnerZipNotice(
        'ok',
        fileCount > 0
          ? `ZIP baixado com ${fileCount} arquivos direto na raiz (${kb} KB)!`
          : `ZIP completo baixado direto na raiz (${kb} KB)!`
      );
    } catch {
      showOwnerZipNotice('err', 'Erro de conexão ao gerar o ZIP.');
      setOwnerModalOpen(true);
    } finally {
      setOwnerZipBusy(false);
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090c10]">
      {/* Isolated WebGL mount container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {hud.inLobby ? (
        <>
          {updateAvailable && (
            <div
              role="status"
              className="pointer-events-auto fixed left-1/2 top-3 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl border border-amber-400/60 bg-[#171204]/95 px-4 py-3 shadow-2xl backdrop-blur-md"
            >
              <p className="flex items-center gap-2 text-sm font-bold text-amber-200">
                <RefreshCw className="h-4 w-4 shrink-0" />
                Nova atualização disponível!
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Uma versão nova do TOPOX chegou. Atualize para jogar com as novidades
                {updateCountdown !== null && updateCountdown > 0
                  ? ` — atualizando sozinho em ${updateCountdown}s.`
                  : '.'}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow hover:brightness-110 transition cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Atualizar agora
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (serverVersion) setUpdateDismissedFor(serverVersion);
                    setUpdateCountdown(null);
                  }}
                  className="flex items-center gap-1 rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Depois
                </button>
              </div>
            </div>
          )}
          {ownerZipNotice && (
            <div
              role="status"
              className={`pointer-events-none fixed top-16 right-4 z-50 rounded-lg border px-3.5 py-2 text-xs font-semibold shadow-xl backdrop-blur-md ${
                ownerZipNotice.kind === 'ok'
                  ? 'border-emerald-400/55 bg-[#0b1815]/95 text-emerald-200'
                  : 'border-rose-400/55 bg-[#1b0e12]/95 text-rose-200'
              }`}
            >
              {ownerZipNotice.text}
            </div>
          )}
          <LobbyOverlay
            playerName={playerName}
            setPlayerName={setPlayerName}
            nickState={nickState}
            onChangeNick={handleChangeNick}
            roomId={roomId}
            setRoomId={setRoomId}
            resolutionId={resolutionId}
            setResolutionId={setResolutionId}
            quality={quality}
            setQuality={handleQualityChange}
            detectedPerfTier={perfInit.detected.tier}
            manualPerfTier={manualPerfTier}
            onResetPerfTierAuto={handleResetPerfTierAuto}
            targetFps={targetFps}
            setTargetFps={setTargetFps}
            autoOptimize={autoOptimize}
            setAutoOptimize={setAutoOptimize}
            controlScheme={controlScheme}
            setControlScheme={setControlScheme}
            appearance={appearance}
            setAppearance={setAppearance}
            storeProfile={storeProfile}
            onBuyShopItem={handleBuyShopItem}
            onEquipShopItem={handleEquipShopItem}
            onClaimDailyCrystals={handleClaimDailyCrystals}
            onConvertCoinsToCrystals={handleConvertCoinsToCrystals}
            onRotateCharacter={(dx) => engineRef.current?.rotateLobbyCharacter(dx)}
            onOpenPcControls={() => setPcModalOpen(true)}
            onOpenMobileHudEditor={() => setMobileHudModalOpen(true)}
            pcControls={pcControls}
            onPcControlsChange={setPcControls}
            onOpenGamepadControls={() => setGamepadModalOpen(true)}
            muted={muted}
            onToggleMute={handleToggleMute}
            vibrationEnabled={vibrationEnabled}
            onToggleVibration={handleToggleVibration}
            onStartMatch={handleStartMatch}
            characterGlbFailed={hud.characterGlbFailed}
            teamMode={teamMode}
            onTeamModeChange={setTeamMode}
            selfUid={socialProfile.uid}
            friends={socialProfile.friends}
            onlinePlayers={onlinePlayers}
            squad={squad}
            incomingInvites={incomingInvites}
            socialConnected={socialConnected}
            socialFeedback={socialFeedback}
            onAddFriend={handleAddFriend}
            onRemoveFriend={handleRemoveFriend}
            onInvitePlayer={handleInvitePlayer}
            onRespondInvite={handleRespondInvite}
            onLeaveSquad={handleLeaveSquad}
            onKickMember={handleKickMember}
            onToggleReady={handleToggleReady}
            onSquadRoomChange={handleSquadRoomChange}
            isOwnerSignedIn={isVerifiedOwnerUser(ownerUser)}
            ownerZipBusy={ownerZipBusy}
            onOpenOwnerPanel={() => setOwnerModalOpen(true)}
            onSignInAsOwner={() => void handleSignInAsOwner()}
            onQuickOwnerZip={() => void handleQuickOwnerZip()}
            onOpenPass={(sec) => setPassOverlaySection(sec)}
            jumpTarget={lobbyJumpTarget}
            lobbyTrack={lobbyTrack}
            lobbyMusicEnabled={lobbyMusicEnabled}
            lobbyMusicVolume={lobbyMusicVolume}
            lobbyMusicGenerating={lobbyMusicGenerating}
            lobbyMusicError={lobbyMusicError}
            onToggleLobbyMusic={handleToggleLobbyMusic}
            onChangeLobbyMusicVolume={setLobbyMusicVolume}
            onGenerateAiLobbyMusic={handleGenerateAiLobbyMusic}
            lastRanked={lastRanked}
            onDismissRankedResult={() => setLastRanked(null)}
          />

          {passOverlaySection && (
            <PasseRupturaOverlay
              initialSection={passOverlaySection}
              storeProfile={storeProfile}
              appearance={appearance}
              onClose={() => {
                setPreviewAppearancePatch(null);
                setPassOverlaySection(null);
              }}
              onJumpToLobby={(target) => {
                setPreviewAppearancePatch(null);
                setPassOverlaySection(null);
                setLobbyJumpTarget({ ...target, seq: Date.now() });
              }}
              onBuyPass={handleBuyPass}
              onBuyLevel={handleBuyPassLevel}
              onClaimTierReward={handleClaimTierReward}
              onClaimAllAvailable={handleClaimAllPassRewards}
              onClaimMission={handleClaimMission}
              onClaimDailyCrystals={handleClaimDailyCrystals}
              onEquipCosmeticPatch={(patch) => {
                setPreviewAppearancePatch(null);
                setAppearance((prev) => ({ ...prev, chestBadge: undefined, ...patch }));
              }}
              onPreviewAppearanceChange={(patch) => setPreviewAppearancePatch(patch)}
              onRotateCharacter={(dx) => engineRef.current?.rotateLobbyCharacter(dx)}
            />
          )}
        </>
      ) : (
        <GameHud
          engine={engineRef.current}
          hud={hud}
          resolutionId={resolutionId}
          setResolutionId={setResolutionId}
          quality={quality}
          setQuality={handleQualityChange}
          targetFps={targetFps}
          setTargetFps={setTargetFps}
          autoOptimize={autoOptimize}
          setAutoOptimize={setAutoOptimize}
          controlScheme={controlScheme}
          setControlScheme={setControlScheme}
          pcControls={pcControls}
          mobileHudLayout={mobileHudLayout}
          onOpenPcControls={() => {
            if (document.pointerLockElement) document.exitPointerLock?.();
            setPcModalOpen(true);
          }}
          onOpenMobileHudEditor={() => setMobileHudModalOpen(true)}
          muted={muted}
          onToggleMute={handleToggleMute}
          vibrationEnabled={vibrationEnabled}
          onToggleVibration={handleToggleVibration}
          onLeaveMatch={handleLeaveMatch}
          rankedResult={lastRanked}
        />
      )}

      {banNotice && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/50 bg-[#0d1017] p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-rose-500/40 bg-rose-500/15">
              <Ban className="h-6 w-6 text-rose-400" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-rose-200">
                Conta Banida do TOPOX
              </h2>
              <p className="mt-2 rounded-xl border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-100">
                Motivo: {banNotice}
              </p>
              <p className="mt-2 font-mono-hud text-[11px] text-slate-400">
                Operador: {socialProfile.uid} · Nick: {playerName}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-xl border border-white/15 bg-[#151b26] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-white/30 cursor-pointer"
              >
                Tentar Reconectar
              </button>
              <button
                type="button"
                onClick={() => setOwnerModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>Acesso Dono</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <PcControlsModal
        open={pcModalOpen}
        config={pcControls}
        onChange={setPcControls}
        onClose={() => setPcModalOpen(false)}
      />

      <GamepadConfigModal
        open={gamepadModalOpen}
        config={gamepadControls}
        onChange={setGamepadControls}
        onClose={() => setGamepadModalOpen(false)}
      />

      <MobileHudEditorModal
        open={mobileHudModalOpen}
        layout={mobileHudLayout}
        onChange={setMobileHudLayout}
        onClose={() => setMobileHudModalOpen(false)}
      />

      <OwnerPanelModal
        open={ownerModalOpen}
        onClose={() => setOwnerModalOpen(false)}
      />
    </div>
  );
}
