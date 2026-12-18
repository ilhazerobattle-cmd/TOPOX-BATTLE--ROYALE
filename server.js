// TOPOX — servidor de partida com BOTS (só bots, sem jogadores reais).
// Mesmo processo, mesma porta ($PORT) do Render. Node + pacote "ws".
// - Serve os arquivos do jogo (pasta dist/), /health = ok, /api = 404 limpo.
// - /ws aceita duas coisas no mesmo caminho:
//   (a) lobby: lobby_register / lobby_invite / lobby_squad_* / clan_*
//       -> responde lobby_state (sem banir ninguém, sem esquadrão real).
//   (b) partida: join -> cria uma sala só para esse jogador, com 30 bots,
//       envia 'welcome' + MatchSnapshot e depois 'snapshot' a ~10 Hz.
// O botão "Entrar na Partida Online" chama engine.connectOnline(),
// que só sai do lobby quando recebe 'welcome' — era isso que faltava.
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { groundHeightAt, HOUSES, getMapHouses, isLandPoint, nearestLandPoint, resolveCircleWallCollision, resolveCircleBarricades, isInsideHousePad, rayHouseStructureIntersect } from './terrain.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT) || 4173;

// ---------------------------------------------------------------- versão do build
// Atualização automática (2026-12-08): GET /version devolve um identificador
// do build que MUDA em todo deploy com código novo. Fonte, nesta ordem:
//   1. BUILD_ID ou RENDER_GIT_COMMIT, se o ambiente definir;
//   2. hash SHA-256 do conteúdo de dist/ + server.js + terrain.js.
// De propósito NÃO usamos a hora de início do processo: o Render reinicia
// instâncias grátis quando elas dormem, e a hora mudaria a cada reinício
// mesmo sem nada novo — o jogo pediria atualização toda hora à toa.
// O hash é calculado uma vez na subida (dist tem poucos MB, é rápido).
function computeBuildVersion() {
  const hash = crypto.createHash('sha256');
  const addFile = (p) => { try { hash.update(fs.readFileSync(p)); } catch { /* falta: ignora */ } };
  const addDir = (dir) => {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) addDir(p);
      else if (e.isFile()) { hash.update(e.name); addFile(p); }
    }
  };
  addDir(DIST);
  addFile(path.join(__dirname, 'server.js'));
  addFile(path.join(__dirname, 'terrain.js'));
  return hash.digest('hex').slice(0, 12);
}
let APP_VERSION = '1.0.0';
try { APP_VERSION = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf-8')).version || APP_VERSION; } catch { /* usa 1.0.0 */ }
const BUILD_VERSION = process.env.BUILD_ID || process.env.RENDER_GIT_COMMIT || computeBuildVersion();
const BUILD_VERSION_SOURCE = (process.env.BUILD_ID || process.env.RENDER_GIT_COMMIT) ? 'env' : 'content-hash';
const TICK_MS = 100; // 10 Hz
// FÍSICA (17/12) — mesmos valores de apexUpgrade.ts > PHYS no cliente.
// Ajuste nos dois lugares. Gravidade única do jogo: 18,5 m/s².
const PHYS = {
  gravity: 18.5,
  terminalSkydive: -16.5,
  terminalParachute: -8.5,
  iceFriction: 0.08,
  awmMuzzleVelocity: 650,
};
// Queda do projétil da AWM (balística): drop = 0,5*g*(dist/vel)^2
function awmBulletDrop(distance) {
  const t = distance / PHYS.awmMuzzleVelocity;
  return 0.5 * PHYS.gravity * t * t;
}
// 30 BOTS EM TODOS OS MODOS (2026-12-09): todo modo tem ~30 bots, não só o
// Solo. Times: Solo = 31 jogadores FFA (você + 30 bots); Dupla = 16 times
// de 2 (você + 31 bots = 32); Trio = 10 times de 3 (você + 29 bots = 30);
// Esquadrão = 8 times de 4 (você + 31 bots = 32). Time do jogador = 'T0',
// os demais 'T1'...'T15'. Vitória = ÚLTIMO TIME EM PÉ (seu time sobrevive,
// mesmo que você caia — a lógica de vitória já era genérica: inimigos vivos
// = todos fora do seu time, time vivo = seu time; ver onTick, fim).
// Sem fogo amigo; no máximo 3 bots atacando o jogador por vez (MAX_ATTACKERS).
const TEAM_TOTAL = { solo: 31, duo: 32, trio: 30, squad: 32 }; // jogadores por partida
const BOT_COUNT = 30; // Solo: 1 jogador + 30 bots (os demais modos usam TEAM_TOTAL - 1)
// Modos de equipe (2026-12-09, GitHub: surviv-io-clone Solo/Duo/Trio/Squad
// + overrun 2v2v2v2/4v4 — modo = pacote de regras: tamanho do time, quem
// pode machucar quem, o que termina a partida). Em equipe o jogador ganha
// bots companheiros (time T0) e enfrenta N times de bots inimigos (T1...):
// Dupla 16x2, Trio 10x3, Esquadrão 8x4. Sem fogo amigo.
// Avião (GitHub: ZONEFALL — avião cruza o mapa a 400 m, jogadores mergulham,
// caem em queda livre e abrem o paraquedas; ZombsClone — avião + paraquedas
// direcionável, sem atirar até pousar; gripforge drop.parachute — avião,
// pulo com tecla, paraquedas automático perto do chão, pouso).
const TEAM_SIZE = { solo: 1, duo: 2, trio: 3, squad: 4 };
const PLANE_ALTITUDE = 90; // altura do avião (ZONEFALL usa 400 m; 90 m cabe no mapa de 400 m)
const PLANE_DURATION_MS = 14000; // o avião cruza o mapa em ~14 s
const AIRDROP_TIMES_S = [60, 150]; // airdrops da partida (s após o início)
const AIRDROP_FALL_SPEED = 8; // m/s, com paraquedas
// Dificuldade (ajustada 2026-12-08 a pedido do Gilberto):
// - FFA: cada bot ataca o INIMIGO VIVO MAIS PRÓXIMO (jogador ou outro bot),
//   por isso os bots lutam entre si (mecânica "nearest living enemy" do
//   js13k-battlegrounds no GitHub + FFA do coworld-battle-royale).
// - SÓ 1 bot ataca o JOGADOR por vez; os outros lutam entre si.
// - Tiro mais rápido e esperto: reação 0,5–1 s, rajadas a cada 2,5–4,5 s,
//   primeiro tiro da rajada não erra sempre (chance pela metade).
// - Dano e precisão NÃO subiram: continua 3–6 de dano, 0,35/0,20/0,10.
// Ataque coordenado (2026-12-08): quando um bot vê o jogador E atira, os
// bots perto entram junto — no MÁXIMO 3 atacando o jogador por vez (não os 30).
// Dano/precisão contra o jogador NÃO mudam (3–6, 0,35/0,20/0,10).
const MAX_ATTACKERS = 3;
const ALERT_JOIN_RADIUS = 45; // bots até 45 m do jogador podem entrar no ataque
const ALERT_DURATION_MS = 5000; // alerta dura 5 s (renovado a cada rajada)
// Gelo do bot (2026-12-08): bot que leva dano levanta uma barricada de gelo
// entre ele e quem atirou. Limites para não virar muralha infinita.
const ICE_COOLDOWN_MS = 12000;
const ICE_MAX_PER_BOT = 2;
const MAX_BARRICADES = 24;
const DETECT_BASE = 40, DETECT_HIDDEN = 25, DETECT_LOUD = 55, DETECT_AUTO = 12;
const COMBAT_RANGE = 35, DISENGAGE_DIST = 55, DISENGAGE_LOS_MS = 3000;
const ALERT_RADIUS = 25;
const BOT_DMG_MIN = 3, BOT_DMG_MAX = 6;
// Colete / capacete (proteção real, não só visual):
// vest reduz dano no corpo, capacete reduz dano de headshot.
// Nível 1/2/3. Escudo EVO (armor) continua absorvendo primeiro.
const VEST_REDUCTION = [0, 0.15, 0.25, 0.35];
const HELMET_REDUCTION = [0, 0.20, 0.35, 0.50];

// Pontos de Ranqueada (MANTER IGUAL a ranked.ts): colocação vale mais que
// abates. 1º +30, 2-3 +22, 4-5 +17, 6-10 +12, 11-15 +8, 16-20 +4, 21-25 0,
// 26+ -6; +2 por abate (máx +10); vitória +5. A regra "Bronze/Prata não
// perde ponto" e o piso do tier são aplicadas no cliente (ranked.ts),
// que conhece os pontos guardados do jogador.
function rankedPointsFor(placement, kills) {
  const placementPoints = placement <= 1 ? 30 : placement <= 3 ? 22 : placement <= 5 ? 17
    : placement <= 10 ? 12 : placement <= 15 ? 8 : placement <= 20 ? 4
    : placement <= 25 ? 0 : -6;
  const killPoints = Math.min(10, Math.max(0, kills) * 2);
  const winBonus = placement <= 1 ? 5 : 0;
  return { placementPoints, killPoints, winBonus, total: placementPoints + killPoints + winBonus };
}
const BURST_INTERVAL_MIN = 2500, BURST_INTERVAL_MAX = 4500;
const REACTION_DELAY_MIN = 500, REACTION_DELAY_MAX = 1000;

// ---------------------------------------------------------------- dados
const WEAPONS = {
  p18c: { name: 'P18C Tática', damage: 18, magSize: 15, reloadMs: 1350, range: 85 },
  m416: { name: 'M416 Carabina', damage: 25, magSize: 30, reloadMs: 1900, range: 175 },
  akm: { name: 'AKM 7.62', damage: 34, magSize: 30, reloadMs: 2100, range: 165 },
  vector: { name: 'Vector .45', damage: 17, magSize: 28, reloadMs: 1550, range: 105 },
  spas12: { name: 'SPAS-12 Tática', damage: 17, magSize: 8, reloadMs: 2200, range: 42 },
  awm: { name: 'AWM .338 Magnum', damage: 88, magSize: 5, reloadMs: 2600, range: 280 },
};
const VEHICLE_MAX_HP = { suv: 600, sedan: 420, buggy: 340, jeep: 650, sport: 380, pickup: 560 };
const VEHICLE_MAX_SPEED = { suv: 10.4, sedan: 11.1, buggy: 10.8, jeep: 10.0, sport: 12.2, pickup: 10.6 };
const DEFAULT_APPEARANCE = {
  helmetStyle: 'tactical_nvg', helmetColor: '#d6c4a0', visorColor: '#1a3b5c',
  maskStyle: 'v_respirator', scarfColor: '#d94e28', suitColor: '#baa382',
  vestColor: '#c4832b', gloveColor: '#c87d2e', backpackStyle: 'assault',
  holsters: true, weaponFinish: 'classic', previewWeapon: 'm416',
  barricadeSkin: 'apex_ice', scopeId: 'red_dot',
  // 2026-12-11: personagem padrão é o Paraquedista (humano realista);
  // Rogue/Soldado/Bárbaro/Mago saíram do jogo.
  characterGlb: 'paratrooper',
};
const BOT_NAMES = ['Viper_BR', 'Shadow_FF', 'Ghost_07', 'Falcao_BR', 'Tigre_99', 'Lobo_Solitario', 'Capitao_BR', 'Sniper_X', 'Raptor_77', 'Ninja_BR', 'Touro_01', 'Fenix_22', 'Corvo_13', 'Jaguar_BR', 'Maverick_5', 'Onix_BR', 'Trovao_09', 'Puma_21', 'Cobra_31', 'Leao_08', 'Gaviao_17', 'Bison_03', 'Pantera_26', 'Tubarao_12', 'Escorpiao_6', 'Fera_44', 'Relampago_2', 'Condor_19', 'Lobo_28', 'Tigre_33'];
const BOT_SUIT_COLORS = ['#3a4a3f', '#4a3a3a', '#333a4a', '#4a4433', '#37474f', '#5d4037'];
const LOOT_LABELS = {
  weapon: (w) => (WEAPONS[w] ? WEAPONS[w].name : 'Arma'),
  medkit: () => 'Kit Médico', armor: () => 'Placa de Armadura', ammo: () => 'Munição',
  gelo: () => 'Barricada de Gelo', frag: () => 'Granada Frag', smoke: () => 'Granada de Fumaça',
  uav: () => 'UAV',
  vest: () => 'Colete', helmet: () => 'Capacete',
  scope: (s) => (SCOPE_NAMES[s] || 'Mira'),
};
// Nomes das miras (espelho de SCOPES em protocol.ts — server.js é JS puro).
const SCOPE_NAMES = {
  scope_1x: 'Mira 1x Leve', red_dot: 'Red Dot Holográfica', scope_2x: 'Mira 2x Ciano Tática',
  scope_3x: 'Mira 3x Caçadora', scope_4x: 'Mira 4x Mil-Dot Sniper', scope_5x: 'Mira 5x Dourada',
  scope_6x: 'Mira 6x Precisão', scope_thermal: 'Mira 6x Térmica Ruptura', scope_awm: 'Mira AWM 8x',
};
// Loot / veículos da Ilha Aurora (copiados de worldData.ts — mapa ilha_aurora).
const LOOT_DEFS = [{"id": "loot_1", "x": -19, "z": 9, "kind": "weapon", "weaponId": "m416"}, {"id": "loot_2", "x": -13, "z": 12, "kind": "medkit", "weaponId": null}, {"id": "loot_3", "x": -15, "z": 7, "kind": "armor", "weaponId": null}, {"id": "loot_gelo_1", "x": -18, "z": 12, "kind": "gelo", "weaponId": null}, {"id": "loot_frag_1", "x": -12, "z": 9, "kind": "frag", "weaponId": null}, {"id": "loot_4", "x": 16, "z": -13, "kind": "weapon", "weaponId": "spas12"}, {"id": "loot_5", "x": 21, "z": -10, "kind": "weapon", "weaponId": "vector"}, {"id": "loot_6", "x": 18, "z": -14, "kind": "ammo", "weaponId": null}, {"id": "loot_smoke_1", "x": 15, "z": -10, "kind": "smoke", "weaponId": null}, {"id": "loot_uav_1", "x": 20, "z": -14, "kind": "uav", "weaponId": null}, {"id": "loot_7", "x": -8, "z": -108, "kind": "weapon", "weaponId": "akm"}, {"id": "loot_8", "x": 0, "z": -108, "kind": "weapon", "weaponId": "awm"}, {"id": "loot_9", "x": -4, "z": -105, "kind": "armor", "weaponId": null}, {"id": "loot_10", "x": -4, "z": -111, "kind": "medkit", "weaponId": null}, {"id": "loot_gelo_2", "x": -1, "z": -111, "kind": "gelo", "weaponId": null}, {"id": "loot_frag_2", "x": -8, "z": -105, "kind": "frag", "weaponId": null}, {"id": "loot_uav_2", "x": 1, "z": -105, "kind": "uav", "weaponId": null}, {"id": "loot_11", "x": 13, "z": 116, "kind": "weapon", "weaponId": "m416"}, {"id": "loot_12", "x": 19, "z": 118, "kind": "weapon", "weaponId": "spas12"}, {"id": "loot_13", "x": 16, "z": 113, "kind": "medkit", "weaponId": null}, {"id": "loot_14", "x": 18, "z": 113, "kind": "armor", "weaponId": null}, {"id": "loot_smoke_2", "x": 13, "z": 119, "kind": "smoke", "weaponId": null}, {"id": "loot_15", "x": -114, "z": -14, "kind": "weapon", "weaponId": "akm"}, {"id": "loot_16", "x": -109, "z": -12, "kind": "armor", "weaponId": null}, {"id": "loot_17", "x": -111, "z": -16, "kind": "medkit", "weaponId": null}, {"id": "loot_gelo_3", "x": -114, "z": -11, "kind": "gelo", "weaponId": null}, {"id": "loot_frag_3", "x": -109, "z": -16, "kind": "frag", "weaponId": null}, {"id": "loot_18", "x": 110, "z": 18, "kind": "weapon", "weaponId": "vector"}, {"id": "loot_19", "x": 114, "z": 20, "kind": "medkit", "weaponId": null}, {"id": "loot_20", "x": 112, "z": 16, "kind": "ammo", "weaponId": null}, {"id": "loot_smoke_3", "x": 115, "z": 16, "kind": "smoke", "weaponId": null}, {"id": "loot_uav_3", "x": 109, "z": 20, "kind": "uav", "weaponId": null}, {"id": "loot_21", "x": 78, "z": -86, "kind": "weapon", "weaponId": "awm"}, {"id": "loot_22", "x": 75, "z": -84, "kind": "medkit", "weaponId": null}, {"id": "loot_gelo_4", "x": 80, "z": -88, "kind": "gelo", "weaponId": null}, {"id": "loot_frag_4", "x": 76, "z": -88, "kind": "frag", "weaponId": null}, {"id": "loot_23", "x": 8, "z": -48, "kind": "weapon", "weaponId": "vector"}, {"id": "loot_24", "x": -52, "z": 6, "kind": "weapon", "weaponId": "m416"}, {"id": "loot_25", "x": 54, "z": -6, "kind": "medkit", "weaponId": null}, {"id": "loot_26", "x": -8, "z": 58, "kind": "armor", "weaponId": null}, {"id": "loot_27", "x": -64, "z": -62, "kind": "weapon", "weaponId": "akm"}, {"id": "loot_28", "x": 64, "z": 62, "kind": "weapon", "weaponId": "spas12"}, {"id": "loot_gelo_5", "x": 5, "z": 6, "kind": "gelo", "weaponId": null}, {"id": "loot_frag_5", "x": -6, "z": -8, "kind": "frag", "weaponId": null}, {"id": "loot_smoke_4", "x": 42, "z": 42, "kind": "smoke", "weaponId": null}, {"id": "loot_uav_4", "x": -46, "z": 46, "kind": "uav", "weaponId": null}, {"id": "loot_29", "x": -60, "z": -58, "kind": "weapon", "weaponId": "akm"}, {"id": "loot_30", "x": -56, "z": -56, "kind": "medkit", "weaponId": null}, {"id": "loot_31", "x": 26, "z": 34, "kind": "weapon", "weaponId": "vector"}, {"id": "loot_32", "x": 30, "z": 36, "kind": "armor", "weaponId": null}, {"id": "loot_gelo_6", "x": 29, "z": 32, "kind": "gelo", "weaponId": null}, {"id": "loot_33", "x": 56, "z": 52, "kind": "weapon", "weaponId": "m416"}, {"id": "loot_34", "x": 60, "z": 54, "kind": "ammo", "weaponId": null}, {"id": "loot_35", "x": -74, "z": 66, "kind": "weapon", "weaponId": "spas12"}, {"id": "loot_36", "x": -70, "z": 68, "kind": "medkit", "weaponId": null}, {"id": "loot_37", "x": 50, "z": -58, "kind": "weapon", "weaponId": "awm"}, {"id": "loot_38", "x": 54, "z": -56, "kind": "armor", "weaponId": null}, {"id": "loot_39", "x": -90, "z": -62, "kind": "weapon", "weaponId": "m416"}, {"id": "loot_40", "x": -86, "z": -60, "kind": "medkit", "weaponId": null}, {"id": "loot_41", "x": 86, "z": 78, "kind": "weapon", "weaponId": "vector"}, {"id": "loot_gelo_7", "x": 90, "z": 80, "kind": "gelo", "weaponId": null}, {"id": "loot_42", "x": -54, "z": 52, "kind": "weapon", "weaponId": "akm"}, {"id": "loot_43", "x": -50, "z": 54, "kind": "armor", "weaponId": null}, {"id": "loot_44", "x": 60, "z": 88, "kind": "weapon", "weaponId": "m416"}, {"id": "loot_45", "x": 64, "z": 90, "kind": "medkit", "weaponId": null}, {"id": "loot_46", "x": 116, "z": -52, "kind": "weapon", "weaponId": "vector"}, {"id": "loot_47", "x": 120, "z": -50, "kind": "medkit", "weaponId": null}, {"id": "loot_48", "x": -120, "z": 58, "kind": "weapon", "weaponId": "spas12"}, {"id": "loot_49", "x": -116, "z": 60, "kind": "armor", "weaponId": null}, {"id": "loot_50", "x": 36, "z": -118, "kind": "weapon", "weaponId": "akm"}, {"id": "loot_51", "x": 40, "z": -116, "kind": "ammo", "weaponId": null}, {"id": "loot_52", "x": -130, "z": -78, "kind": "weapon", "weaponId": "awm"}, {"id": "loot_53", "x": -126, "z": -76, "kind": "medkit", "weaponId": null}, {"id": "loot_54", "x": -92, "z": -122, "kind": "weapon", "weaponId": "m416"}, {"id": "loot_55", "x": -88, "z": -120, "kind": "medkit", "weaponId": null}, {"id": "loot_gelo_8", "x": -90, "z": -124, "kind": "gelo", "weaponId": null}, {"id": "loot_56", "x": -42, "z": -140, "kind": "weapon", "weaponId": "akm"}, {"id": "loot_57", "x": -38, "z": -138, "kind": "armor", "weaponId": null}, {"id": "loot_58", "x": 118, "z": -92, "kind": "weapon", "weaponId": "vector"}, {"id": "loot_59", "x": 122, "z": -90, "kind": "ammo", "weaponId": null}, {"id": "loot_60", "x": 148, "z": -14, "kind": "weapon", "weaponId": "spas12"}, {"id": "loot_61", "x": 152, "z": -12, "kind": "medkit", "weaponId": null}, {"id": "loot_62", "x": -142, "z": 20, "kind": "weapon", "weaponId": "awm"}, {"id": "loot_63", "x": -138, "z": 22, "kind": "armor", "weaponId": null}, {"id": "loot_gelo_9", "x": -140, "z": 18, "kind": "gelo", "weaponId": null}, {"id": "loot_64", "x": -42, "z": 140, "kind": "weapon", "weaponId": "m416"}, {"id": "loot_65", "x": -38, "z": 142, "kind": "ammo", "weaponId": null}, {"id": "loot_66", "x": 64, "z": 136, "kind": "weapon", "weaponId": "akm"}, {"id": "loot_67", "x": 68, "z": 138, "kind": "medkit", "weaponId": null}, {"id": "loot_68", "x": -132, "z": -40, "kind": "weapon", "weaponId": "vector"}, {"id": "loot_69", "x": -128, "z": -38, "kind": "armor", "weaponId": null}, {"id": "loot_70", "x": 64, "z": -12, "kind": "weapon", "weaponId": "spas12"}, {"id": "loot_71", "x": 68, "z": -10, "kind": "ammo", "weaponId": null}, {"id": "loot_gelo_10", "x": 66, "z": -14, "kind": "gelo", "weaponId": null}, {"id": "loot_72", "x": 98, "z": 114, "kind": "weapon", "weaponId": "awm"}, {"id": "loot_73", "x": 102, "z": 116, "kind": "medkit", "weaponId": null}]
// Coletes/capacetes e placas de armadura extras (perto dos clusters de loot).
// Total de loot: 46 -> 64 itens. Colete protege o corpo, capacete a cabeça.
const EXTRA_LOOT_DEFS = [
  { id: 'loot_vest_1', x: -16, z: 10, kind: 'vest', weaponId: null, level: 1 },
  { id: 'loot_helm_1', x: -14, z: 11, kind: 'helmet', weaponId: null, level: 1 },
  { id: 'loot_vest_2', x: 17, z: -11, kind: 'vest', weaponId: null, level: 2 },
  { id: 'loot_helm_2', x: 20, z: -12, kind: 'helmet', weaponId: null, level: 1 },
  { id: 'loot_vest_3', x: -6, z: -106, kind: 'vest', weaponId: null, level: 2 },
  { id: 'loot_helm_3', x: 2, z: -107, kind: 'helmet', weaponId: null, level: 2 },
  { id: 'loot_vest_4', x: 15, z: 115, kind: 'vest', weaponId: null, level: 1 },
  { id: 'loot_helm_4', x: 18, z: 116, kind: 'helmet', weaponId: null, level: 2 },
  { id: 'loot_vest_5', x: -112, z: -12, kind: 'vest', weaponId: null, level: 1 },
  { id: 'loot_helm_5', x: -110, z: -15, kind: 'helmet', weaponId: null, level: 1 },
  { id: 'loot_vest_6', x: 111, z: 17, kind: 'vest', weaponId: null, level: 2 },
  { id: 'loot_helm_6', x: 113, z: 19, kind: 'helmet', weaponId: null, level: 2 },
  { id: 'loot_armor_2', x: -17, z: 8, kind: 'armor', weaponId: null },
  { id: 'loot_armor_3', x: 19, z: -13, kind: 'armor', weaponId: null },
  { id: 'loot_armor_4', x: -2, z: -109, kind: 'armor', weaponId: null },
  { id: 'loot_armor_5', x: 17, z: 114, kind: 'armor', weaponId: null },
  { id: 'loot_armor_6', x: -113, z: -13, kind: 'armor', weaponId: null },
  { id: 'loot_armor_7', x: 110, z: 19, kind: 'armor', weaponId: null },
  // Loot das casas novas (2026-12-09: Farmácia, Bombeiros, Igreja e Rádio
  // — Ilha Aurora; mesmos pontos de worldData.ts LOOT_SPAWNS).
  { id: 'loot_farm_1', x: -47, z: -96, kind: 'weapon', weaponId: 'vector' },
  { id: 'loot_farm_2', x: -44, z: -94, kind: 'medkit', weaponId: null },
  { id: 'loot_farm_3', x: -48, z: -98, kind: 'armor', weaponId: null },
  { id: 'loot_bomb_1', x: 94, z: -15, kind: 'weapon', weaponId: 'spas12' },
  { id: 'loot_bomb_2', x: 98, z: -12, kind: 'medkit', weaponId: null },
  { id: 'loot_bomb_3', x: 95, z: -17, kind: 'gelo', weaponId: null },
  { id: 'loot_igreja_1', x: -31, z: 45, kind: 'weapon', weaponId: 'm416' },
  { id: 'loot_igreja_2', x: -28, z: 48, kind: 'ammo', weaponId: null },
  { id: 'loot_radio_1', x: 35, z: -97, kind: 'weapon', weaponId: 'awm' },
  { id: 'loot_radio_2', x: 38, z: -94, kind: 'medkit', weaponId: null },
  // Loot da Base Aérea (2026-12-10: aeroporto militar vinish, Ilha
  // Aurora norte — mesmos pontos de worldData.ts LOOT_SPAWNS; a mira
  // Mira 4x está em SCOPE_LOOT_DEFS como loot_scope_air_1).
  { id: 'loot_air_1', x: 70, z: -164, kind: 'weapon', weaponId: 'm416' },
  { id: 'loot_air_2', x: 38, z: -158, kind: 'weapon', weaponId: 'awm' },
  { id: 'loot_air_3', x: 59, z: -157, kind: 'medkit', weaponId: null },
  { id: 'loot_air_4', x: 73, z: -151, kind: 'armor', weaponId: null },
  { id: 'loot_air_5', x: 36, z: -167, kind: 'gelo', weaponId: null },
  { id: 'loot_air_6', x: 39, z: -161, kind: 'ammo', weaponId: null },
];
LOOT_DEFS.push(...EXTRA_LOOT_DEFS);
// Miras no chão (2026-12-09): 1 mira dentro de cada casa da Ilha Aurora + 6 em
// campo aberto + loot das 8 casas novas do anel. Espelho de LOOT_SPAWNS em
// worldData.ts (a lista do servidor é a autoritativa do loot).
const SCOPE_LOOT_DEFS = [
  {"id": "loot_scope_1", "x": -14, "z": 11, "kind": "scope", "scopeId": "scope_2x"}, {"id": "loot_scope_2", "x": 20, "z": -11, "kind": "scope", "scopeId": "scope_2x"}, {"id": "loot_scope_3", "x": -2, "z": -107, "kind": "scope", "scopeId": "scope_awm"}, {"id": "loot_scope_4", "x": 18, "z": 117, "kind": "scope", "scopeId": "scope_2x"}, {"id": "loot_scope_5", "x": -110, "z": -13, "kind": "scope", "scopeId": "scope_2x"},
  {"id": "loot_scope_6", "x": 114, "z": 19, "kind": "scope", "scopeId": "scope_2x"}, {"id": "loot_scope_7", "x": 80, "z": -85, "kind": "scope", "scopeId": "scope_2x"}, {"id": "loot_scope_8", "x": -56, "z": -57, "kind": "scope", "scopeId": "scope_4x"}, {"id": "loot_scope_9", "x": 30, "z": 35, "kind": "scope", "scopeId": "scope_3x"}, {"id": "loot_scope_10", "x": 60, "z": 53, "kind": "scope", "scopeId": "scope_3x"},
  {"id": "loot_scope_11", "x": -70, "z": 67, "kind": "scope", "scopeId": "scope_4x"}, {"id": "loot_scope_12", "x": 54, "z": -57, "kind": "scope", "scopeId": "scope_5x"}, {"id": "loot_scope_13", "x": -86, "z": -61, "kind": "scope", "scopeId": "scope_1x"}, {"id": "loot_scope_14", "x": 90, "z": 79, "kind": "scope", "scopeId": "scope_3x"}, {"id": "loot_scope_15", "x": -50, "z": 53, "kind": "scope", "scopeId": "scope_3x"},
  {"id": "loot_scope_16", "x": 64, "z": 89, "kind": "scope", "scopeId": "scope_3x"}, {"id": "loot_scope_17", "x": 120, "z": -51, "kind": "scope", "scopeId": "scope_3x"}, {"id": "loot_scope_18", "x": -116, "z": 59, "kind": "scope", "scopeId": "scope_3x"}, {"id": "loot_scope_19", "x": 40, "z": -117, "kind": "scope", "scopeId": "scope_4x"}, {"id": "loot_scope_20", "x": -36, "z": 89, "kind": "scope", "scopeId": "scope_2x"},
  {"id": "loot_scope_21", "x": -126, "z": -77, "kind": "scope", "scopeId": "scope_4x"}, {"id": "loot_scope_22", "x": -88, "z": -121, "kind": "scope", "scopeId": "scope_5x"}, {"id": "loot_scope_23", "x": -38, "z": -139, "kind": "scope", "scopeId": "scope_6x"}, {"id": "loot_scope_24", "x": 122, "z": -91, "kind": "scope", "scopeId": "scope_4x"}, {"id": "loot_scope_25", "x": 152, "z": -13, "kind": "scope", "scopeId": "scope_2x"},
  {"id": "loot_scope_26", "x": -138, "z": 21, "kind": "scope", "scopeId": "scope_2x"}, {"id": "loot_scope_27", "x": -38, "z": 141, "kind": "scope", "scopeId": "scope_3x"}, {"id": "loot_scope_28", "x": 68, "z": 137, "kind": "scope", "scopeId": "scope_2x"}, {"id": "loot_scope_29", "x": -128, "z": -39, "kind": "scope", "scopeId": "scope_4x"}, {"id": "loot_scope_30", "x": 68, "z": -11, "kind": "scope", "scopeId": "scope_5x"},
  {"id": "loot_scope_31", "x": 102, "z": 115, "kind": "scope", "scopeId": "scope_6x"}, {"id": "loot_scope_32", "x": 187, "z": 46, "kind": "scope", "scopeId": "scope_6x"}, {"id": "loot_scope_33", "x": -183, "z": -44, "kind": "scope", "scopeId": "scope_5x"}, {"id": "loot_scope_34", "x": 47, "z": 196, "kind": "scope", "scopeId": "scope_3x"}, {"id": "loot_scope_35", "x": -43, "z": -194, "kind": "scope", "scopeId": "scope_1x"},
  {"id": "loot_scope_36", "x": 152, "z": 136, "kind": "scope", "scopeId": "scope_2x"}, {"id": "loot_scope_37", "x": -148, "z": 136, "kind": "scope", "scopeId": "scope_4x"}, {"id": "loot_scope_38", "x": 137, "z": -164, "kind": "scope", "scopeId": "scope_2x"}, {"id": "loot_scope_39", "x": -163, "z": -134, "kind": "scope", "scopeId": "scope_4x"}, {"id": "loot_scope_open_1", "x": 10, "z": -46, "kind": "scope", "scopeId": "scope_1x"},
  {"id": "loot_scope_open_2", "x": -50, "z": 8, "kind": "scope", "scopeId": "scope_2x"}, {"id": "loot_scope_open_3", "x": 56, "z": -4, "kind": "scope", "scopeId": "scope_1x"}, {"id": "loot_scope_open_4", "x": -6, "z": 60, "kind": "scope", "scopeId": "scope_2x"}, {"id": "loot_scope_open_5", "x": -62, "z": -60, "kind": "scope", "scopeId": "scope_3x"}, {"id": "loot_scope_open_6", "x": 62, "z": 64, "kind": "scope", "scopeId": "scope_1x"}, {"id": "loot_scope_air_1", "x": 65, "z": -154, "kind": "scope", "scopeId": "scope_4x"},
  {"id": "loot_74", "x": 183, "z": 44, "kind": "weapon", "weaponId": "awm"}, {"id": "loot_75", "x": 187, "z": 47, "kind": "medkit"}, {"id": "loot_76", "x": 185, "z": 43, "kind": "armor"}, {"id": "loot_77", "x": -187, "z": -46, "kind": "weapon", "weaponId": "akm"}, {"id": "loot_78", "x": -183, "z": -43, "kind": "medkit"},
  {"id": "loot_79", "x": -185, "z": -47, "kind": "armor"}, {"id": "loot_80", "x": 43, "z": 194, "kind": "weapon", "weaponId": "m416"}, {"id": "loot_81", "x": 47, "z": 197, "kind": "medkit"}, {"id": "loot_82", "x": 45, "z": 193, "kind": "armor"}, {"id": "loot_83", "x": -47, "z": -196, "kind": "weapon", "weaponId": "vector"},
  {"id": "loot_84", "x": -43, "z": -193, "kind": "medkit"}, {"id": "loot_85", "x": -45, "z": -197, "kind": "armor"}, {"id": "loot_86", "x": 148, "z": 134, "kind": "weapon", "weaponId": "spas12"}, {"id": "loot_87", "x": 152, "z": 137, "kind": "medkit"}, {"id": "loot_88", "x": 150, "z": 133, "kind": "armor"},
  {"id": "loot_89", "x": -152, "z": 134, "kind": "weapon", "weaponId": "m416"}, {"id": "loot_90", "x": -148, "z": 137, "kind": "medkit"}, {"id": "loot_91", "x": -150, "z": 133, "kind": "armor"}, {"id": "loot_92", "x": 133, "z": -166, "kind": "weapon", "weaponId": "vector"}, {"id": "loot_93", "x": 137, "z": -163, "kind": "medkit"},
  {"id": "loot_94", "x": 135, "z": -167, "kind": "armor"}, {"id": "loot_95", "x": -167, "z": -136, "kind": "weapon", "weaponId": "akm"}, {"id": "loot_96", "x": -163, "z": -133, "kind": "medkit"}, {"id": "loot_97", "x": -165, "z": -137, "kind": "armor"}
];
LOOT_DEFS.push(...SCOPE_LOOT_DEFS);
// Loot do Cânion Rubro (copiados de worldData.ts — mapa canyon_rubro).
// O servidor escolhe a lista pelo mapId da sala (Ilha usa LOOT_DEFS).
const CANYON_LOOT_DEFS = [{"id": "cloot_1", "x": -17, "z": -18, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_2", "x": -11, "z": -20, "kind": "medkit", "weaponId": null}, {"id": "cloot_3", "x": -13, "z": -15, "kind": "armor", "weaponId": null}, {"id": "cloot_gelo_1", "x": -15, "z": -14, "kind": "gelo", "weaponId": null}, {"id": "cloot_4", "x": 24, "z": 24, "kind": "weapon", "weaponId": "spas12"}, {"id": "cloot_5", "x": 27, "z": 26, "kind": "weapon", "weaponId": "vector"}, {"id": "cloot_6", "x": 21, "z": 22, "kind": "ammo", "weaponId": null}, {"id": "cloot_gelo_2", "x": 23, "z": 27, "kind": "gelo", "weaponId": null}, {"id": "cloot_7", "x": 3, "z": -104, "kind": "weapon", "weaponId": "akm"}, {"id": "cloot_8", "x": 9, "z": -104, "kind": "weapon", "weaponId": "awm"}, {"id": "cloot_9", "x": 6, "z": -101, "kind": "armor", "weaponId": null}, {"id": "cloot_10", "x": 6, "z": -107, "kind": "medkit", "weaponId": null}, {"id": "cloot_gelo_3", "x": 9, "z": -107, "kind": "gelo", "weaponId": null}, {"id": "cloot_11", "x": -12, "z": 112, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_12", "x": -15, "z": 114, "kind": "weapon", "weaponId": "spas12"}, {"id": "cloot_13", "x": -9, "z": 110, "kind": "medkit", "weaponId": null}, {"id": "cloot_14", "x": -14, "z": 109, "kind": "armor", "weaponId": null}, {"id": "cloot_15", "x": 112, "z": -16, "kind": "weapon", "weaponId": "akm"}, {"id": "cloot_16", "x": 115, "z": -14, "kind": "armor", "weaponId": null}, {"id": "cloot_17", "x": 109, "z": -18, "kind": "medkit", "weaponId": null}, {"id": "cloot_gelo_4", "x": 112, "z": -19, "kind": "gelo", "weaponId": null}, {"id": "cloot_18", "x": -110, "z": 16, "kind": "weapon", "weaponId": "vector"}, {"id": "cloot_19", "x": -112, "z": 18, "kind": "medkit", "weaponId": null}, {"id": "cloot_20", "x": -108, "z": 14, "kind": "ammo", "weaponId": null}, {"id": "cloot_21", "x": -82, "z": -78, "kind": "weapon", "weaponId": "awm"}, {"id": "cloot_22", "x": -84, "z": -76, "kind": "medkit", "weaponId": null}, {"id": "cloot_gelo_5", "x": -80, "z": -80, "kind": "gelo", "weaponId": null}, {"id": "cloot_23", "x": 6, "z": -48, "kind": "weapon", "weaponId": "vector"}, {"id": "cloot_24", "x": -52, "z": -6, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_25", "x": 54, "z": 6, "kind": "medkit", "weaponId": null}, {"id": "cloot_26", "x": 8, "z": 58, "kind": "armor", "weaponId": null}, {"id": "cloot_27", "x": 62, "z": -58, "kind": "weapon", "weaponId": "akm"}, {"id": "cloot_28", "x": -62, "z": 62, "kind": "weapon", "weaponId": "spas12"}, {"id": "cloot_gelo_6", "x": -6, "z": 12, "kind": "gelo", "weaponId": null}, {"id": "cloot_frag_1", "x": -12, "z": -17, "kind": "frag", "weaponId": null}, {"id": "cloot_smoke_1", "x": 25, "z": 21, "kind": "smoke", "weaponId": null}, {"id": "cloot_uav_1", "x": 4, "z": -107, "kind": "uav", "weaponId": null}, {"id": "cloot_frag_2", "x": 114, "z": -17, "kind": "frag", "weaponId": null}, {"id": "cloot_smoke_2", "x": -10, "z": 114, "kind": "smoke", "weaponId": null}, {"id": "cloot_uav_2", "x": -83, "z": -80, "kind": "uav", "weaponId": null}, {"id": "cloot_frag_3", "x": 14, "z": -4, "kind": "frag", "weaponId": null}, {"id": "cloot_smoke_3", "x": -34, "z": 28, "kind": "smoke", "weaponId": null}, {"id": "cloot_29", "x": -60, "z": -58, "kind": "weapon", "weaponId": "akm"}, {"id": "cloot_30", "x": -56, "z": -56, "kind": "medkit", "weaponId": null}, {"id": "cloot_31", "x": 32, "z": -40, "kind": "weapon", "weaponId": "vector"}, {"id": "cloot_32", "x": 36, "z": -38, "kind": "armor", "weaponId": null}, {"id": "cloot_gelo_7", "x": 35, "z": -42, "kind": "gelo", "weaponId": null}, {"id": "cloot_33", "x": 68, "z": 20, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_34", "x": 72, "z": 22, "kind": "ammo", "weaponId": null}, {"id": "cloot_35", "x": -74, "z": 66, "kind": "weapon", "weaponId": "spas12"}, {"id": "cloot_36", "x": -70, "z": 68, "kind": "medkit", "weaponId": null}, {"id": "cloot_37", "x": 50, "z": -58, "kind": "weapon", "weaponId": "awm"}, {"id": "cloot_38", "x": 54, "z": -56, "kind": "armor", "weaponId": null}, {"id": "cloot_39", "x": -90, "z": 40, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_40", "x": -86, "z": 42, "kind": "medkit", "weaponId": null}, {"id": "cloot_41", "x": 86, "z": -78, "kind": "weapon", "weaponId": "vector"}, {"id": "cloot_gelo_8", "x": 90, "z": -76, "kind": "gelo", "weaponId": null}, {"id": "cloot_42", "x": -54, "z": 52, "kind": "weapon", "weaponId": "akm"}, {"id": "cloot_43", "x": -50, "z": 54, "kind": "armor", "weaponId": null}, {"id": "cloot_44", "x": 60, "z": -88, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_45", "x": 64, "z": -86, "kind": "medkit", "weaponId": null}, {"id": "cloot_46", "x": -140, "z": -60, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_47", "x": -136, "z": -58, "kind": "medkit", "weaponId": null}, {"id": "cloot_gelo_9", "x": -138, "z": -62, "kind": "gelo", "weaponId": null}, {"id": "cloot_48", "x": -14, "z": 60, "kind": "weapon", "weaponId": "akm"}, {"id": "cloot_49", "x": -10, "z": 62, "kind": "armor", "weaponId": null}, {"id": "cloot_50", "x": 102, "z": 110, "kind": "weapon", "weaponId": "vector"}, {"id": "cloot_51", "x": 106, "z": 112, "kind": "ammo", "weaponId": null}, {"id": "cloot_52", "x": 128, "z": 78, "kind": "weapon", "weaponId": "spas12"}, {"id": "cloot_53", "x": 132, "z": 80, "kind": "medkit", "weaponId": null}, {"id": "cloot_54", "x": -94, "z": 120, "kind": "weapon", "weaponId": "awm"}, {"id": "cloot_55", "x": -90, "z": 122, "kind": "armor", "weaponId": null}, {"id": "cloot_56", "x": 52, "z": -130, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_57", "x": 56, "z": -128, "kind": "ammo", "weaponId": null}, {"id": "cloot_gelo_10", "x": 54, "z": -132, "kind": "gelo", "weaponId": null}, {"id": "cloot_58", "x": -58, "z": -140, "kind": "weapon", "weaponId": "akm"}, {"id": "cloot_59", "x": -54, "z": -138, "kind": "medkit", "weaponId": null}, {"id": "cloot_60", "x": 136, "z": -62, "kind": "weapon", "weaponId": "vector"}, {"id": "cloot_61", "x": 140, "z": -60, "kind": "armor", "weaponId": null}, {"id": "cloot_farm_1", "x": -41, "z": -96, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_farm_2", "x": -38, "z": -94, "kind": "medkit", "weaponId": null}, {"id": "cloot_bomb_1", "x": -97, "z": -27, "kind": "weapon", "weaponId": "akm"}, {"id": "cloot_bomb_2", "x": -94, "z": -24, "kind": "armor", "weaponId": null}, {"id": "cloot_igreja_1", "x": 99, "z": 69, "kind": "weapon", "weaponId": "vector"}, {"id": "cloot_igreja_2", "x": 102, "z": 72, "kind": "medkit", "weaponId": null}, {"id": "cloot_air_1", "x": -40, "z": 186, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_air_2", "x": -72, "z": 192, "kind": "weapon", "weaponId": "awm"}, {"id": "cloot_air_3", "x": -51, "z": 193, "kind": "medkit", "weaponId": null}, {"id": "cloot_air_4", "x": -37, "z": 199, "kind": "armor", "weaponId": null}, {"id": "cloot_air_5", "x": -74, "z": 183, "kind": "gelo", "weaponId": null}, {"id": "cloot_air_6", "x": -71, "z": 189, "kind": "ammo", "weaponId": null}, {"id": "cloot_62", "x": 168, "z": 29, "kind": "weapon", "weaponId": "awm"}, {"id": "cloot_63", "x": 172, "z": 32, "kind": "medkit", "weaponId": null}, {"id": "cloot_64", "x": 170, "z": 28, "kind": "armor", "weaponId": null}, {"id": "cloot_65", "x": -172, "z": -31, "kind": "weapon", "weaponId": "akm"}, {"id": "cloot_66", "x": -168, "z": -28, "kind": "medkit", "weaponId": null}, {"id": "cloot_67", "x": -170, "z": -32, "kind": "armor", "weaponId": null}, {"id": "cloot_68", "x": 28, "z": 179, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_69", "x": 32, "z": 182, "kind": "medkit", "weaponId": null}, {"id": "cloot_70", "x": 30, "z": 178, "kind": "armor", "weaponId": null}, {"id": "cloot_71", "x": -32, "z": -181, "kind": "weapon", "weaponId": "vector"}, {"id": "cloot_72", "x": -28, "z": -178, "kind": "medkit", "weaponId": null}, {"id": "cloot_73", "x": -30, "z": -182, "kind": "armor", "weaponId": null}, {"id": "cloot_74", "x": 123, "z": 134, "kind": "weapon", "weaponId": "spas12"}, {"id": "cloot_75", "x": 127, "z": 137, "kind": "medkit", "weaponId": null}, {"id": "cloot_76", "x": 125, "z": 133, "kind": "armor", "weaponId": null}, {"id": "cloot_77", "x": -127, "z": -136, "kind": "weapon", "weaponId": "m416"}, {"id": "cloot_78", "x": -123, "z": -133, "kind": "medkit", "weaponId": null}, {"id": "cloot_79", "x": -125, "z": -137, "kind": "armor", "weaponId": null}, {"id": "cloot_80", "x": 183, "z": -96, "kind": "weapon", "weaponId": "vector"}, {"id": "cloot_81", "x": 187, "z": -93, "kind": "medkit", "weaponId": null}, {"id": "cloot_82", "x": 185, "z": -97, "kind": "armor", "weaponId": null}, {"id": "cloot_83", "x": -187, "z": 94, "kind": "weapon", "weaponId": "akm"}, {"id": "cloot_84", "x": -183, "z": 97, "kind": "medkit", "weaponId": null}, {"id": "cloot_85", "x": -185, "z": 93, "kind": "armor", "weaponId": null}];
const CANYON_SCOPE_LOOT_DEFS = [{"id": "cloot_scope_1", "x": -12, "z": -17, "kind": "scope", "scopeId": "scope_3x"}, {"id": "cloot_scope_2", "x": 26, "z": 25, "kind": "scope", "scopeId": "scope_3x"}, {"id": "cloot_scope_3", "x": 8, "z": -103, "kind": "scope", "scopeId": "scope_3x"}, {"id": "cloot_scope_4", "x": -10, "z": 113, "kind": "scope", "scopeId": "scope_3x"}, {"id": "cloot_scope_5", "x": 114, "z": -15, "kind": "scope", "scopeId": "scope_awm"}, {"id": "cloot_scope_6", "x": -108, "z": 17, "kind": "scope", "scopeId": "scope_3x"}, {"id": "cloot_scope_7", "x": -80, "z": -77, "kind": "scope", "scopeId": "scope_5x"}, {"id": "cloot_scope_8", "x": -56, "z": -57, "kind": "scope", "scopeId": "scope_6x"}, {"id": "cloot_scope_9", "x": 36, "z": -39, "kind": "scope", "scopeId": "scope_4x"}, {"id": "cloot_scope_10", "x": 72, "z": 21, "kind": "scope", "scopeId": "scope_4x"}, {"id": "cloot_scope_11", "x": -70, "z": 67, "kind": "scope", "scopeId": "scope_4x"}, {"id": "cloot_scope_12", "x": 54, "z": -57, "kind": "scope", "scopeId": "scope_5x"}, {"id": "cloot_scope_13", "x": -86, "z": 41, "kind": "scope", "scopeId": "scope_2x"}, {"id": "cloot_scope_14", "x": 90, "z": -77, "kind": "scope", "scopeId": "scope_2x"}, {"id": "cloot_scope_15", "x": -50, "z": 53, "kind": "scope", "scopeId": "scope_3x"}, {"id": "cloot_scope_16", "x": 64, "z": -87, "kind": "scope", "scopeId": "scope_5x"}, {"id": "cloot_scope_17", "x": -36, "z": 89, "kind": "scope", "scopeId": "scope_3x"}, {"id": "cloot_scope_18", "x": -136, "z": -59, "kind": "scope", "scopeId": "scope_3x"}, {"id": "cloot_scope_19", "x": -10, "z": 61, "kind": "scope", "scopeId": "scope_1x"}, {"id": "cloot_scope_20", "x": 106, "z": 111, "kind": "scope", "scopeId": "scope_4x"}, {"id": "cloot_scope_21", "x": 132, "z": 79, "kind": "scope", "scopeId": "scope_2x"}, {"id": "cloot_scope_22", "x": -90, "z": 121, "kind": "scope", "scopeId": "scope_4x"}, {"id": "cloot_scope_23", "x": 56, "z": -129, "kind": "scope", "scopeId": "scope_4x"}, {"id": "cloot_scope_24", "x": -54, "z": -139, "kind": "scope", "scopeId": "scope_2x"}, {"id": "cloot_scope_25", "x": 140, "z": -61, "kind": "scope", "scopeId": "scope_6x"}, {"id": "cloot_scope_26", "x": 172, "z": 31, "kind": "scope", "scopeId": "scope_6x"}, {"id": "cloot_scope_27", "x": -168, "z": -29, "kind": "scope", "scopeId": "scope_5x"}, {"id": "cloot_scope_28", "x": 32, "z": 181, "kind": "scope", "scopeId": "scope_3x"}, {"id": "cloot_scope_29", "x": -28, "z": -179, "kind": "scope", "scopeId": "scope_1x"}, {"id": "cloot_scope_30", "x": 127, "z": 136, "kind": "scope", "scopeId": "scope_2x"}, {"id": "cloot_scope_31", "x": -123, "z": -134, "kind": "scope", "scopeId": "scope_4x"}, {"id": "cloot_scope_32", "x": 187, "z": -94, "kind": "scope", "scopeId": "scope_2x"}, {"id": "cloot_scope_33", "x": -183, "z": 96, "kind": "scope", "scopeId": "scope_4x"}, {"id": "cloot_scope_open_1", "x": 12, "z": -22, "kind": "scope", "scopeId": "scope_1x"}, {"id": "cloot_scope_open_2", "x": -14, "z": 38, "kind": "scope", "scopeId": "scope_2x"}, {"id": "cloot_scope_open_3", "x": 84, "z": 22, "kind": "scope", "scopeId": "scope_1x"}, {"id": "cloot_scope_open_4", "x": -86, "z": -14, "kind": "scope", "scopeId": "scope_2x"}, {"id": "cloot_scope_open_5", "x": 20, "z": 98, "kind": "scope", "scopeId": "scope_1x"}, {"id": "cloot_scope_open_6", "x": -18, "z": -92, "kind": "scope", "scopeId": "scope_3x"}, {"id": "cloot_scope_air_1", "x": -45, "z": 196, "kind": "scope", "scopeId": "scope_4x"}];
CANYON_LOOT_DEFS.push(...CANYON_SCOPE_LOOT_DEFS);

const VEHICLE_DEFS = [
  { id: 'veh_suv_center', type: 'suv', x: 6, z: 12, yaw: -0.785 },
  { id: 'veh_sedan_north', type: 'sedan', x: -8, z: -84, yaw: Math.PI },
  { id: 'veh_buggy_east', type: 'buggy', x: 88, z: 6, yaw: -1.571 },
  { id: 'veh_jeep_west', type: 'jeep', x: -86, z: -6, yaw: 1.571 },
  { id: 'veh_buggy_south', type: 'buggy', x: -6, z: 96, yaw: 0 },
  // Novos veículos (2026-12-09, Kenney Car Kit 3.1, CC0): esportivo no
  // centro e caminhonete no norte — mesmos pontos de worldData.ts.
  { id: 'veh_sport_center', type: 'sport', x: 40, z: 26, yaw: -1.571 },
  { id: 'veh_pickup_north', type: 'pickup', x: -30, z: -40, yaw: 1.571 },
];

// Altura do chão: fórmula EXATA de worldData.ts, importada de terrain.js.
// A aproximação antiga errava em média 1,32 m (máx. 8,13 m): por isso
// NPCs e carros flutuavam perto de estradas, casas e da costa.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Linha de visão (Free Fire): o segmento entre dois pontos cruza alguma casa?
// Usa o retângulo (x/z) de cada casa de worldData.ts. Sem isso os bots
// atiravam através das paredes.
function losClear(ax, az, bx, bz, houses = HOUSES) {
  for (const h of houses) {
    if (h.style === 'airfield') continue; // Base Aérea é pátio aberto — o retângulo 90×90 não bloqueia a visão (só as construções, via colisores 3D)
    const minX = h.x - h.width / 2, maxX = h.x + h.width / 2;
    const minZ = h.z - h.depth / 2, maxZ = h.z + h.depth / 2;
    const dx = bx - ax, dz = bz - az;
    let tmin = 0, tmax = 1;
    for (const [o, d, mn, mx] of [[ax, dx, minX, maxX], [az, dz, minZ, maxZ]]) {
      if (Math.abs(d) < 1e-9) { if (o < mn || o > mx) { tmin = 1; tmax = 0; break; } }
      else {
        let ta = (mn - o) / d, tb = (mx - o) / d;
        if (ta > tb) [ta, tb] = [tb, ta];
        tmin = Math.max(tmin, ta); tmax = Math.min(tmax, tb);
        if (tmin > tmax) break;
      }
    }
    if (tmin <= tmax) return false; // parede no caminho
  }
  return true;
}

// Gelo bloqueia tiro (2026-12-08, bug: tiro atravessava o gelo e acertava
// quem estava atrás). A barricada é um plano vertical: largura ao longo do
// eixo local X (cos yaw, 0, -sin yaw), normal (sin yaw, 0, cos yaw),
// do chão (b.y) até b.y + height. O raio bate no plano, e só vale se cair
// dentro da largura e da altura do gelo.
function barricadeRayHit(barricades, ox, oy, oz, dx, dy, dz, maxT) {
  let best = null;
  for (const b of barricades) {
    const nx = Math.sin(b.yaw), nz = Math.cos(b.yaw);
    const ux = Math.cos(b.yaw), uz = -Math.sin(b.yaw);
    const denom = dx * nx + dz * nz;
    if (Math.abs(denom) < 1e-9) continue; // raio paralelo ao gelo
    const t = ((b.x - ox) * nx + (b.z - oz) * nz) / denom;
    if (t <= 0 || t > maxT) continue;
    const hx = ox + dx * t, hy = oy + dy * t, hz = oz + dz * t;
    if (hy < b.y || hy > b.y + b.height) continue;
    const lx = (hx - b.x) * ux + (hz - b.z) * uz;
    if (Math.abs(lx) > b.width / 2) continue;
    if (!best || t < best.t) best = { barricade: b, t, x: hx, y: hy, z: hz };
  }
  return best;
}
function damageBarricade(match, b, dmg) {
  b.hp -= dmg;
  if (b.hp <= 0) {
    const i = match.barricades.indexOf(b);
    if (i >= 0) match.barricades.splice(i, 1);
    return true;
  }
  return false;
}
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
let seq = 0;
const nextId = (p) => `${p}_${Date.now().toString(36)}_${(seq++).toString(36)}`;

function makePlayer(id, name, isBot, x, z, appearance, mapId = 'ilha_aurora') {
  const p = {
    id, name, isBot, alive: true,
    x, y: groundHeightAt(x, z, mapId), z,
    yaw: rand(0, Math.PI * 2), pitch: 0, vx: 0, vz: 0,
    hp: 100, maxHp: 100, armor: 0, maxArmor: 50, armorPlates: 1,
    evoTier: 1, damageDealt: 0,
    vestLevel: 0, helmetLevel: 0, // 0 = sem, 1/2/3 = proteção real
    crouching: false, sprinting: false, inVehicleId: null,
    activeSlot: 0,
    // Estilo Free Fire: o jogador humano cai de mãos vazias e pega a
    // arma no chão depois de pousar. Os bots mantêm o loadout inicial
    // porque não pegam loot — sem ele nunca atirariam.
    weapons: isBot
      ? [
          { weaponId: 'm416', ammo: 30, reserve: 90 },
          { weaponId: 'p18c', ammo: 15, reserve: 45 },
        ]
      : [],
    medkits: 1, barricades: 2, fragGrenades: 1, smokeGrenades: 1,
    uavCharges: 1, uavUntil: 0, kills: 0, streak: 0, reloadingUntil: 0,
    teamId: null, dropPhase: 'landed',
    appearance: { ...DEFAULT_APPEARANCE, ...(appearance || {}) },
  };
  // Migração (2026-12-11): seleção salva de um personagem removido
  // (Rogue/Soldado/Bárbaro/Mago) vira Paraquedista. Os bots ganham o
  // personagem sorteado na criação (ver abaixo, perto de BOT_SUIT_COLORS).
  if (!['paratrooper', 'medic', 'infantry'].includes(p.appearance.characterGlb)) {
    p.appearance.characterGlb = 'paratrooper';
  }
  return p;
}

// ---------------------------------------------------------------- partida
class Match {
  constructor(ws, join) {
    this.ws = ws;
    this.roomId = join.roomId || 'BR-ALPHA';
    this.mapId = join.mapId === 'canyon_rubro' ? 'canyon_rubro' : 'ilha_aurora';
    this.playerId = join.uid || nextId('player');
    this.playerName = (join.name || 'Operador_BR').slice(0, 24);
    this.teamMode = ['solo', 'duo', 'trio', 'squad'].includes(join.teamMode) ? join.teamMode : 'solo';
    this.teamSize = TEAM_SIZE[this.teamMode];
    this.playerTeamId = this.teamMode === 'solo' ? (join.teamId || null) : 'T0';
    // Avião da queda inicial (2026-12-09, sem fase dentro do avião): ele
    // só cruza o mapa voando (visual, snapshot.helicopter kind 'plane').
    // Jogador e bots JÁ começam caindo no céu (dropPhase 'skydive'),
    // espalhados ao longo da rota do avião, como no Ilha Zero.
    const planeAngle = Math.random() * Math.PI * 2;
    const pdx = Math.cos(planeAngle), pdz = Math.sin(planeAngle);
    this.plane = {
      startX: -pdx * 265, startZ: -pdz * 265,
      endX: pdx * 265, endZ: pdz * 265,
      dirX: pdx, dirZ: pdz, yaw: Math.atan2(-pdx, -pdz),
    };
    // Ponto de spawn no céu: ao longo da rota do avião (t 0..1) com
    // deslocamento lateral, na altitude do avião. QUEDA NA TERRA
    // (2026-12-10, pedido do Gilberto: "cair na Terra porque tá caindo
    // na água"): o ponto sorteado tem que ser TERRA (isLandPoint) — a
    // rota do avião cruza o mar ao redor da Ilha e o canal do oásis no
    // Cânion, então sortear sem checar caía na água na maioria das
    // vezes. Depois de 16 tentativas, usa a terra mais próxima do meio
    // da rota (centro do mapa).
    const spawnInSky = () => {
      for (let i = 0; i < 16; i++) {
        const t = Math.random();
        const lat = rand(-45, 45);
        const x = this.plane.startX + (this.plane.endX - this.plane.startX) * t + (-pdz) * lat;
        const z = this.plane.startZ + (this.plane.endZ - this.plane.startZ) * t + pdx * lat;
        if (isLandPoint(x, z, this.mapId)) return { x, z };
      }
      return nearestLandPoint(0, 0, this.mapId);
    };
    this.helicopter = {
      id: 'plane_1', kind: 'plane',
      x: this.plane.startX, y: PLANE_ALTITUDE, z: this.plane.startZ,
      yaw: this.plane.yaw, dropX: this.plane.endX, dropZ: this.plane.endZ, dropped: false,
    };
    this.supplyFlight = null; // voo do airdrop em andamento, se houver
    this.airdropsSpawned = 0; // quantos airdrops já caíram nesta partida
    this.tick = 0;
    this.startedAt = Date.now();
    this.phase = 'active';
    this.winnerName = null;
    this.finishedAt = 0;
    this.rewardSent = false;
    this.attackerIds = new Set(); // bots com vaga de atacante contra o jogador (máx. 3)
    this.playerAlertUntil = 0; // até quando vale o alerta "bot atirou no jogador"
    this.lootDirty = true; // loot só vai no snapshot quando muda (otimização)
    this._losCache = new Map(); // linha de visão, por tick
    this._ghCache = new Map(); // altura do chão, por tick (chave exata x|z)
    this.tickMsTotal = 0; this.tickMsMax = 0; // medição de lag (PERF_LOG=1)
    this.killFeed = [];
    this.calls = [];
    this.barricades = [];
    this.grenades = [];
    this.smokeClouds = [];
    this.explosions = [];
    this.airdrops = [];
    this.shots = [];
    this.firstBlood = false;
    this.lastPlayerShotAt = 0; // para os bots 'ouvirem' o tiro do jogador
    this.zone = {
      phase: 0, centerX: 0, centerZ: 0, radius: 230,
      targetCenterX: 0, targetCenterZ: 0, targetRadius: 230,
      nextShrinkIn: 30, shrinking: false, damagePerSec: 2,
    };
    this.weather = { type: 'clear', intensity: 0, nextChangeIn: 45, locked: false };
    // Loot por mapa (2026-12-10, merge final): a sala do Cânion usa os
    // loots do Cânion (cloot_*), a da Ilha usa LOOT_DEFS. Antes o Cânion
    // mostrava o loot da Ilha nas coordenadas erradas.
    const lootDefs = this.mapId === 'canyon_rubro' ? CANYON_LOOT_DEFS : LOOT_DEFS;
    this.loot = lootDefs.map((d) => ({
      id: d.id, kind: d.kind, weaponId: d.weaponId || undefined,
      scopeId: d.scopeId || undefined,
      level: d.level || undefined,
      x: d.x, y: groundHeightAt(d.x, d.z, this.mapId) + 0.4, z: d.z,
      label: d.kind === 'vest' ? `Colete Nv.${d.level || 1}`
        : d.kind === 'helmet' ? `Capacete Nv.${d.level || 1}`
        : d.kind === 'scope' ? (SCOPE_NAMES[d.scopeId] || 'Mira')
        : LOOT_LABELS[d.kind](d.weaponId),
    }));
    this.vehicles = VEHICLE_DEFS.map((v) => ({
      id: v.id, type: v.type, x: v.x, y: groundHeightAt(v.x, v.z, this.mapId), z: v.z,
      yaw: v.yaw, speed: 0, steer: 0, hp: VEHICLE_MAX_HP[v.type],
      maxHp: VEHICLE_MAX_HP[v.type], driverId: null,
    }));
    // Todo mundo começa JÁ CAINDO NO CÉU (dropPhase 'skydive'), espalhado
    // ao longo da rota do avião, na altitude do avião. O paraquedas abre
    // sozinho aos ~20 m do chão (cliente) e a descida leva ~7 s.
    const pSpawn = spawnInSky();
    this.player = makePlayer(this.playerId, this.playerName, false, pSpawn.x, pSpawn.z, join.appearance, this.mapId);
    this.player.teamId = this.playerTeamId;
    this.player.dropPhase = 'skydive';
    this.player.y = PLANE_ALTITUDE;
    this.bots = [];
    // ~30 bots em todo modo: total da partida vem de TEAM_TOTAL; o jogador
    // é o nº 0 do time T0 e cada bot nº n cai no time floor(n / teamSize).
    // Dupla: n=1 -> T0 (companheiro), n=2,3 -> T1 ... n=30,31 -> T15 (16 times).
    // Trio: n=1,2 -> T0, ... n=27,28,29 -> T9 (10 times). Esquadrão: n=1,2,3
    // -> T0, ... n=28..31 -> T7 (8 times). No Solo todos têm teamId null (FFA).
    const botCount = TEAM_TOTAL[this.teamMode] - 1;
    for (let i = 0; i < botCount; i++) {
      const bSpawn = spawnInSky();
      const bot = makePlayer(nextId('bot'), pick(BOT_NAMES) + '_' + (i + 1), true, bSpawn.x, bSpawn.z, null, this.mapId);
      bot.teamId = this.teamMode === 'solo' ? null : ('T' + Math.floor((i + 1) / this.teamSize));
      bot.dropPhase = 'skydive';
      bot.y = PLANE_ALTITUDE;
      // Ponto de pouso na TERRA (2026-12-10, mesmo conserto da queda na
      // água): sorteia perto do spawn até achar terra; se não achar em
      // 12 tentativas, usa a terra mais próxima do spawn. Sem isso o
      // alvo caía no mar (o quadrado ±170 tem ~20% de água na Ilha).
      // O caminho reto spawn -> alvo também tem que ser terra (5 amostras):
      // sem isso o bot cruzaria uma baía e pousaria na água no meio do
      // caminho.
      const landTarget = (() => {
        for (let i = 0; i < 12; i++) {
          const tx = clamp(bSpawn.x + rand(-60, 60), -170, 170);
          const tz = clamp(bSpawn.z + rand(-60, 60), -170, 170);
          if (!isLandPoint(tx, tz, this.mapId)) continue;
          // Não pousa dentro de casa (2026-12-11): o alvo seria dentro do
          // telhado e o bot nasceria grudado na parede.
          if (isInsideHousePad(tx, tz, 2, this.mapId)) continue;
          let pathOk = true;
          for (let s = 1; s <= 5; s++) {
            const px = bSpawn.x + (tx - bSpawn.x) * (s / 6);
            const pz = bSpawn.z + (tz - bSpawn.z) * (s / 6);
            if (!isLandPoint(px, pz, this.mapId)) { pathOk = false; break; }
          }
          if (pathOk) return { x: tx, z: tz };
        }
        return nearestLandPoint(bSpawn.x, bSpawn.z, this.mapId);
      })();
      bot.landX = landTarget.x; // ponto de pouso
      bot.landZ = landTarget.z;
      bot.appearance.suitColor = pick(BOT_SUIT_COLORS);
      bot.appearance.helmetColor = pick(BOT_SUIT_COLORS);
      // 2026-12-11: bots usam só os 3 humanos realistas (sorteio) —
      // Rogue/Soldado/Bárbaro/Mago saíram do jogo.
      bot.appearance.characterGlb = pick(['paratrooper', 'medic', 'infantry']);
      // Bots já entram com colete/capacete fixo (simples, sem loot para bot).
      bot.vestLevel = Math.random() < 0.4 ? 0 : Math.random() < 0.6 ? 1 : Math.random() < 0.8 ? 2 : 3;
      bot.helmetLevel = Math.random() < 0.6 ? 0 : Math.random() < 0.65 ? 1 : Math.random() < 0.85 ? 2 : 3;
      bot.tx = 0; bot.tz = 0; // alvo de patrulha (definido na hora do pulo)
      bot.retargetAt = Date.now() + rand(3000, 8000);
      // IA estilo Free Fire: patrulha -> perseguição -> combate (rajadas)
      // -> fuga com HP baixo -> loot/cobertura quando ocioso.
      bot.state = 'patrol';
      bot.stateUntil = 0;
      bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
      bot.strafeUntil = 0;
      bot.burstLeft = 0;
      bot.nextBurstAt = Date.now() + rand(2000, 6000);
      bot.burstShotAt = 0;
      bot.crouchUntil = 0;
      bot.fleeUntil = 0;
      bot.regenUntil = 0;
      bot.lastSeenAt = 0;
      bot.combatDist = rand(14, 26); // cada bot segura uma distância diferente
      bot.approachAngle = rand(-0.6, 0.6); // cada bot se aproxima por um ângulo diferente
      bot.burstIndex = 0;
      bot.lootPauseUntil = 0;
      bot.idleSince = Date.now();
      bot.lastDamageAt = 0;
      bot.lastIceAt = 0; // última barricada de gelo levantada
      bot.iceUsed = 0; // quantas já levantou nesta partida (máx. 3)
      bot.targetId = null; // alvo atual (jogador ou outro bot) — FFA
      bot.targetIsPlayer = false;
      bot.nextTargetAt = Date.now() + rand(0, 1000); // re-aquisição escalonada
      bot.lastAttackerId = null; // quem atirou nele por último (para revidar)
      bot.lastAttackerAt = 0;
      bot.losLostAt = 0; // quando perdeu a linha de visão do alvo
      this.bots.push(bot);
    }
    this.timer = setInterval(() => {
      const t0 = performance.now();
      this.onTick();
      const dtMs = performance.now() - t0;
      this.tickMsTotal += dtMs;
      if (dtMs > this.tickMsMax) this.tickMsMax = dtMs;
      if (process.env.PERF_LOG && this.tick % 100 === 0) {
        console.log(`[perf] tick=${this.tick} tickMedio=${(this.tickMsTotal / this.tick).toFixed(2)}ms tickMax=${this.tickMsMax.toFixed(2)}ms snapBytes=${this._lastSnapBytes || 0} vivos=${this.aliveCount()}`);
      }
    }, TICK_MS);
  }

  get players() { return [this.player, ...this.bots]; }
  // Altura do chão com cache por tick (mesma coordenada exata pedida várias
  // vezes no mesmo tick: movimento do bot + snapshot). Resultado idêntico.
  gh(x, z) {
    const k = x + '|' + z;
    let v = this._ghCache.get(k);
    if (v === undefined) { v = groundHeightAt(x, z, this.mapId); this._ghCache.set(k, v); }
    return v;
  }
  // Linha de visão com cache por tick (mesmo par bot->alvo testado várias vezes).
  losCached(ax, az, bx, bz) {
    const k = ax + '|' + az + '|' + bx + '|' + bz;
    let v = this._losCache.get(k);
    if (v === undefined) { v = losClear(ax, az, bx, bz, getMapHouses(this.mapId)); this._losCache.set(k, v); }
    return v;
  }
  // Gelo do bot: ao levar dano, levanta uma barricada de gelo entre ele e
  // quem atirou (se tiver carga, se passou o cooldown e se ainda não usou 3).
  // O gelo aparece no snapshot como qualquer barricada — o cliente já renderiza.
  deployBotIce(bot, fromX, fromZ) {
    if (!bot || !bot.alive || bot.barricades <= 0) return false;
    // Só levanta o gelo quando está realmente machucado (HP <= 70): sem
    // isso, cada arranhão de bot-vs-bot virava uma parede e o mapa enchia
    // de gelo (40 paredes em 60 s no teste) — e parede demais pesa no jogo.
    if (bot.hp > 70) return false;
    const now = Date.now();
    if (bot.iceUsed >= ICE_MAX_PER_BOT) return false;
    if (now - bot.lastIceAt < ICE_COOLDOWN_MS) return false;
    const d = Math.hypot(fromX - bot.x, fromZ - bot.z);
    if (d > 45 || d < 1) return false;
    if (this.barricades.length >= MAX_BARRICADES) {
      const idx = this.barricades.findIndex((b) => b.ownerId !== this.playerId);
      if (idx >= 0) this.barricades.splice(idx, 1); else return false;
    }
    const ang = Math.atan2(fromZ - bot.z, fromX - bot.x);
    const bx = clamp(bot.x + Math.cos(ang) * 2.2, -236, 236);
    const bz = clamp(bot.z + Math.sin(ang) * 2.2, -236, 236);
    this.barricades.push({
      id: nextId('bar'), ownerId: bot.id,
      x: bx, y: this.gh(bx, bz), z: bz,
      yaw: Math.atan2(-(fromX - bot.x), -(fromZ - bot.z)),
      width: 3, height: 2.2, hp: 150, maxHp: 150,
      skin: 'apex_ice', createdAt: now,
    });
    bot.barricades -= 1;
    bot.iceUsed += 1;
    bot.lastIceAt = now;
    bot.crouching = true; bot.crouchUntil = now + 1500; // se abaixa atrás do gelo
    return true;
  }
  aliveCount() { return this.players.filter((p) => p.alive).length; }

  snapshot() {
    const now = Date.now();
    // Otimização (2026-12-08): o snapshot antigo mandava ~57 KB por tick
    // (10 Hz = ~570 KB/s por cliente) — cada bot vinha com ~25 campos
    // internos da IA (tx, tz, state, burstLeft...) + a aparência completa
    // (14 campos) repetida 10x por segundo, e o loot inteiro (64 itens)
    // mesmo sem nada mudar. Agora só vão os campos do protocolo, números
    // arredondados em 2 casas, aparência só no 1º snapshot (o cliente já
    // criou o boneco com ela) e loot só quando muda (pegou um item).
    const r2 = (v) => Math.round(v * 100) / 100;
    const includeAppearance = this.tick <= 1;
    const loot = this.lootDirty ? this.loot.map((l) => ({ ...l })) : undefined;
    if (this.lootDirty) this.lootDirty = false;
    return {
      tick: this.tick,
      roomId: this.roomId,
      mapId: this.mapId,
      teamMode: this.teamMode,
      phase: this.phase,
      winnerName: this.winnerName,
      aliveCount: this.aliveCount(),
      totalCount: this.players.length,
      players: this.players.map((p) => {
        const dto = {
          id: p.id, name: p.name, isBot: p.isBot, alive: p.alive,
          x: r2(p.x),
          y: r2(p.dropPhase === 'landed' && !p.inVehicleId ? (p.isBot ? p.y : this.gh(p.x, p.z)) : p.y),
          z: r2(p.z),
          yaw: r2(p.yaw), pitch: r2(p.pitch), vx: r2(p.vx), vz: r2(p.vz),
          hp: Math.round(p.hp), maxHp: p.maxHp,
          armor: Math.round(p.armor), maxArmor: p.maxArmor,
          armorPlates: p.armorPlates, evoTier: p.evoTier,
          vestLevel: p.vestLevel || 0, helmetLevel: p.helmetLevel || 0,
          damageDealt: Math.round(p.damageDealt),
          crouching: p.crouching, sliding: p.sliding || false, sprinting: p.sprinting,
          inVehicleId: p.inVehicleId, activeSlot: p.activeSlot,
          weapons: p.weapons.map((w) => ({ weaponId: w.weaponId, ammo: w.ammo, reserve: w.reserve })),
          medkits: p.medkits, barricades: p.barricades,
          fragGrenades: p.fragGrenades, smokeGrenades: p.smokeGrenades,
          uavCharges: p.uavCharges, uavUntil: p.uavUntil,
          kills: p.kills, streak: p.streak, reloadingUntil: p.reloadingUntil,
          teamId: p.teamId || null, dropPhase: p.dropPhase,
        };
        if (includeAppearance) dto.appearance = p.appearance;
        return dto;
      }),
      vehicles: this.vehicles.map((v) => ({
        id: v.id, type: v.type, x: r2(v.x), y: r2(v.y), z: r2(v.z),
        yaw: r2(v.yaw), speed: r2(v.speed), steer: r2(v.steer || 0),
        hp: Math.round(v.hp), maxHp: v.maxHp, driverId: v.driverId,
      })),
      barricades: this.barricades.map((b) => ({ ...b })),
      ...(loot !== undefined ? { loot } : {}),
      helicopter: this.helicopter ? { ...this.helicopter } : null,
      airdrops: this.airdrops.map((a) => ({ ...a })),
      grenades: this.grenades.map((g) => ({ ...g })),
      smokeClouds: this.smokeClouds.map((sm) => ({ ...sm })),
      explosions: [...this.explosions],
      redZone: null,
      zone: { ...this.zone },
      weather: { ...this.weather },
      killFeed: [...this.killFeed].slice(-12),
      shots: [...this.shots],
      calls: this.calls.filter((c) => c.expiresAt > now),
    };
  }

  send(msg) {
    if (this.ws.readyState === 1) {
      try { this.ws.send(JSON.stringify(msg)); } catch { /* socket fechado */ }
    }
  }
  broadcastSnapshot() {
    const snap = this.snapshot();
    const payload = JSON.stringify({ type: 'snapshot', snapshot: snap });
    this._lastSnapBytes = payload.length;
    if (this.ws.readyState === 1) {
      try { this.ws.send(payload); } catch { /* socket fechado */ }
    }
    this.shots = []; // tracers só no tick em que o tiro aconteceu
    this.explosions = [];
  }

  damagePlayer(p, amount, fromX, fromZ, killerName) {
    if (!p.alive || this.phase !== 'active') return;
    if (p.isBot) p.lastDamageAt = Date.now();
    let remaining = amount;
    if (p.armor > 0) {
      const absorbed = Math.min(p.armor, remaining);
      p.armor -= absorbed; remaining -= absorbed;
    }
    p.hp -= remaining;
    if (p.isBot && killerName && killerName !== 'Zona') {
      // Levou dano de jogador/bot: levanta o gelo (com cooldown e limite).
      this.deployBotIce(p, fromX, fromZ);
    }
    if (p.hp <= 0) {
      p.hp = 0; p.alive = false; p.inVehicleId = null;
      if (p.isBot) {
        this.attackerIds.delete(p.id);
        for (const b of this.bots) {
          if (b.targetId === p.id) { b.targetId = null; b.nextTargetAt = 0; }
        }
      }
      this.killFeed.push({
        id: nextId('kf'), killer: killerName || 'Zona', victim: p.name,
        weapon: 'Zona', timestamp: Date.now(),
      });
    }
  }

  // Inimigo de um bot? No Solo todo mundo é inimigo (FFA). Em equipe só
  // quem está em time diferente — companheiro nunca é alvo, sem fogo amigo.
  isEnemyOf(bot, p) {
    if (this.teamMode === 'solo') return true;
    return p.teamId !== bot.teamId;
  }

  onTick() {
    if (this.ws.readyState !== 1) { this.destroy(); return; }
    this.tick++;
    this._losCache.clear();
    this._ghCache.clear();
    const dt = TICK_MS / 1000;
    const now = Date.now();
    const elapsed = (now - this.startedAt) / 1000;
    const me = this.player;

    // --- AVIÃO da queda inicial: só VISUAL, voa ~14 s cruzando o mapa
    // (snapshot.helicopter kind 'plane'). Ninguém vai dentro dele: jogador
    // e bots já começam em queda livre no céu (dropPhase 'skydive').
    if (this.helicopter && this.helicopter.kind === 'plane') {
      const t = clamp((now - this.startedAt) / PLANE_DURATION_MS, 0, 1);
      const px = this.plane.startX + (this.plane.endX - this.plane.startX) * t;
      const pz = this.plane.startZ + (this.plane.endZ - this.plane.startZ) * t;
      this.helicopter.x = px; this.helicopter.z = pz;
      if (t >= 1) {
        this.helicopter = null;
      }
    }

    // --- Queda dos bots: já começam em queda livre no céu, caem em
    // direção ao ponto de pouso e abrem o paraquedas a 20 m do chão
    // (igual ao jogador: paraquedas automático aos 20 m, estilo
    // Blood Strike; queda -16.5 m/s e paraquedas -8.5 m/s para a descida
    // levar segundos, não um minuto).
    for (const bot of this.bots) {
      if (!bot.alive || bot.dropPhase === 'landed') continue;
      const ground = this.gh(bot.x, bot.z);
      // Desvio para a terra (2026-12-10, queda na água): se o bot estiver
      // sobre a água (o caminho reto spawn -> alvo pode cruzar uma baía),
      // o alvo dele MUDA para a terra mais próxima — e fica mudado (sem
      // voltar ao alvo antigo, senão ele oscila na beira da praia e pousa
      // na água). Assim o pouso é sempre em terra.
      let landX = bot.landX, landZ = bot.landZ;
      if (!isLandPoint(bot.x, bot.z, this.mapId)) {
        const nl = nearestLandPoint(bot.x, bot.z, this.mapId);
        bot.landX = nl.x; bot.landZ = nl.z;
        landX = nl.x; landZ = nl.z;
      }
      if (bot.dropPhase === 'skydive') {
        const dx = landX - bot.x, dz = landZ - bot.z;
        const d = Math.hypot(dx, dz);
        if (d > 2) { bot.x += (dx / d) * 12 * dt; bot.z += (dz / d) * 12 * dt; }
        bot.y += PHYS.terminalSkydive * dt;
        if (bot.y - ground <= 20) bot.dropPhase = 'parachute';
      } else if (bot.dropPhase === 'parachute') {
        const dx = landX - bot.x, dz = landZ - bot.z;
        const d = Math.hypot(dx, dz);
        if (d > 2) { bot.x += (dx / d) * 10 * dt; bot.z += (dz / d) * 10 * dt; }
        bot.y += PHYS.terminalParachute * dt;
        if (bot.y <= ground) {
          bot.y = ground; bot.dropPhase = 'landed';
          bot.state = 'patrol'; bot.retargetAt = now;
        }
      }
    }

    // --- AIRDROP: aos 60 s e 150 s um avião de suprimento cruza o mapa e
    // solta uma caixa com paraquedas (mesma mecânica do FiveM sd-airdrop /
    // Minecraft Airdrop: avião voa até a zona, solta a caixa, ela desce de
    // paraquedas e fica no chão até alguém abrir). A caixa cai perto do
    // jogador para a briga acontecer, e o aviso vai no feed de chamadas.
    if (this.phase === 'active' && this.airdropsSpawned < AIRDROP_TIMES_S.length && elapsed >= AIRDROP_TIMES_S[this.airdropsSpawned] && !this.supplyFlight) {
      // Airdrop também cai em terra (2026-12-10, mesmo conserto da queda
      // na água): sorteia perto do jogador até achar terra; senão, usa
      // a terra mais próxima do jogador.
      let targetX = clamp(me.x + rand(-70, 70), -170, 170);
      let targetZ = clamp(me.z + rand(-70, 70), -170, 170);
      if (!isLandPoint(targetX, targetZ, this.mapId)) {
        const nl = nearestLandPoint(me.x, me.z, this.mapId);
        targetX = nl.x; targetZ = nl.z;
      }
      const ang = Math.random() * Math.PI * 2;
      const dx = Math.cos(ang), dz = Math.sin(ang);
      this.supplyFlight = {
        targetX, targetZ, startX: targetX - dx * 260, startZ: targetZ - dz * 260,
        endX: targetX + dx * 260, endZ: targetZ + dz * 260,
        dirX: dx, dirZ: dz, startAt: now, durationMs: 8000, released: false,
      };
      this.helicopter = {
        id: 'supply_' + this.airdropsSpawned, kind: 'supply',
        x: this.supplyFlight.startX, y: 80, z: this.supplyFlight.startZ,
        yaw: Math.atan2(-dx, -dz), dropX: targetX, dropZ: targetZ, dropped: false,
      };
      this.calls.push({
        id: nextId('call'), senderId: 'airdrop', senderName: 'AIRDROP',
        callType: 'loot', text: 'Airdrop a caminho! Avião de suprimento no céu!',
        x: targetX, y: 80, z: targetZ, expiresAt: now + 8000,
      });
    }
    if (this.supplyFlight) {
      const f = this.supplyFlight;
      const t = clamp((now - f.startAt) / f.durationMs, 0, 1);
      if (this.helicopter && this.helicopter.kind === 'supply') {
        this.helicopter.x = f.startX + (f.endX - f.startX) * t;
        this.helicopter.z = f.startZ + (f.endZ - f.startZ) * t;
      }
      if (!f.released && t >= 0.5) {
        f.released = true;
        this.airdrops.push({
          id: nextId('ad'), x: f.targetX, y: 78, z: f.targetZ,
          landed: false, opened: false, createdAt: now,
          lootLabel: 'Airdrop Tatico — AWM + Colete Nv.3',
        });
        this.airdropsSpawned += 1;
        this.calls.push({
          id: nextId('call'), senderId: 'airdrop', senderName: 'AIRDROP',
          callType: 'loot', text: 'Airdrop caindo de paraquedas! Corre lá!',
          x: f.targetX, y: 78, z: f.targetZ, expiresAt: now + 8000,
        });
      }
      if (t >= 1) { this.supplyFlight = null; if (this.helicopter && this.helicopter.kind === 'supply') this.helicopter = null; }
    }
    // Caixa do airdrop caindo de paraquedas até o chão.
    for (const a of this.airdrops) {
      if (a.landed || a.opened) continue;
      a.y -= AIRDROP_FALL_SPEED * dt;
      const g = this.gh(a.x, a.z);
      if (a.y <= g + 0.5) { a.y = g + 0.5; a.landed = true; }
    }

    // --- zona: encolhe devagar a partir de 30 s, até raio 25.
    if (this.phase === 'active') {
      if (elapsed > 30 && this.zone.radius > 25) {
        this.zone.shrinking = true;
        this.zone.radius = Math.max(25, this.zone.radius - 0.35 * dt); // ~0,35 m/s
        // ~0.35 m/s -> 200 -> 25 em ~8 min; o centro deriva para o jogador
        this.zone.centerX += (me.x - this.zone.centerX) * 0.002;
        this.zone.centerZ += (me.z - this.zone.centerZ) * 0.002;
        this.zone.targetRadius = this.zone.radius;
        this.zone.targetCenterX = this.zone.centerX;
        this.zone.targetCenterZ = this.zone.centerZ;
        this.zone.nextShrinkIn = 0;
      } else {
        this.zone.nextShrinkIn = Math.max(0, 30 - elapsed);
      }
      // dano de zona para quem estiver fora
      for (const p of this.players) {
        if (!p.alive || p.dropPhase !== 'landed') continue; // no avião/queda a zona não morde
        const d = Math.hypot(p.x - this.zone.centerX, p.z - this.zone.centerZ);
        if (d > this.zone.radius) this.damagePlayer(p, this.zone.damagePerSec * dt, this.zone.centerX, this.zone.centerZ, 'Zona');
      }
    }

    // --- bots FFA (free-for-all): cada bot escolhe o INIMIGO VIVO MAIS
    // PRÓXIMO (jogador ou outro bot) — mecânica de "nearest living enemy"
    // do js13k-battlegrounds (github.com/codyebberson/js13k-battlegrounds,
    // função getNearest) e do FFA do coworld-battle-royale (Metta-AI), onde
    // cada assento é seu próprio time e os bots fecham no inimigo mais
    // próximo. Por isso os bots lutam entre si e não focam todos no jogador.
    // A vaga de atacante contra o JOGADOR continua sendo só 1 por vez.
    const playerHidden = me.crouching || me.sliding;
    const playerLoud = me.sprinting || (now - this.lastPlayerShotAt < 3000);
    const detectRange = playerHidden ? DETECT_HIDDEN : playerLoud ? DETECT_LOUD : DETECT_BASE;
    // Distância + linha de visão + campo de visão. Devolve a distância ou 0.
    const canSee = (bot, tx, tz, range) => {
      const d = Math.hypot(tx - bot.x, tz - bot.z);
      if (d >= range) return 0;
      if (!this.losCached(bot.x, bot.z, tx, tz)) return 0;
      const ang = Math.atan2(-(tx - bot.x), -(tz - bot.z));
      let dy = ang - bot.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      if (Math.abs(dy) >= 2.1 && d >= DETECT_AUTO) return 0;
      return d;
    };
    // Escolhe o alvo do bot: inimigo vivo mais próximo que ele consiga ver.
    // Se o mais próximo for o jogador mas a vaga única de atacante já estiver
    // com outro bot, ele luta contra o bot inimigo mais próximo em vez disso.
    const acquireTarget = (bot) => {
      // Retaliação: se alguém acabou de atirar nele, ele revida na hora
      // (não fica parado apanhando) — desde que veja o agressor.
      const retal = bot.lastAttackerId ? this.players.find((p) => p.id === bot.lastAttackerId) : null;
      if (retal && retal.alive && this.isEnemyOf(bot, retal) && now - (bot.lastAttackerAt || 0) < 3000) {
        const isP = retal.id === me.id;
        if (!isP || this.attackerIds.has(bot.id) || this.attackerIds.size < MAX_ATTACKERS) {
          const r = isP ? detectRange : (retal.crouching ? DETECT_HIDDEN : retal.sprinting ? DETECT_LOUD : DETECT_BASE);
          if (canSee(bot, retal.x, retal.z, Math.max(r, 45)) > 0) {
            if (isP) {
              if (this.attackerIds.size >= MAX_ATTACKERS && !this.attackerIds.has(bot.id)) return null;
              this.attackerIds.add(bot.id);
            }
            bot.targetId = retal.id; bot.targetIsPlayer = isP;
            return retal;
          }
        }
      }
      let best = null, bestD = Infinity;
      if (me.alive && me.dropPhase === 'landed' && this.isEnemyOf(bot, me)) {
        // Alerta coordenado: se um bot acabou de atirar no jogador, os bots
        // até 45 m do jogador enxergam ele de mais longe (55 m) e podem
        // entrar no ataque — até 3 no total. Sem alerta, vale a detecção normal.
        const alerted = now < this.playerAlertUntil &&
          Math.hypot(bot.x - me.x, bot.z - me.z) < ALERT_JOIN_RADIUS;
        const playerRange = alerted ? Math.max(detectRange, 55) : detectRange;
        const d = canSee(bot, me.x, me.z, playerRange);
        if (d > 0 && d < bestD) { best = me; bestD = d; }
      }
      for (const o of this.bots) {
        if (o === bot || !o.alive || !this.isEnemyOf(bot, o) || o.dropPhase !== 'landed') continue;
        // bot-vs-bot: enxerga de 55 m (agachado 35 m, correndo 70 m)
        const r = o.crouching ? 35 : o.sprinting ? 70 : 55;
        const d = canSee(bot, o.x, o.z, r);
        if (d > 0 && d < bestD) { best = o; bestD = d; }
      }
      if (!best) return null;
      if (best.id === me.id) {
        if (this.attackerIds.size >= MAX_ATTACKERS && !this.attackerIds.has(bot.id)) {
          let alt = null, altD = Infinity;
          for (const o of this.bots) {
            if (o === bot || !o.alive || !this.isEnemyOf(bot, o) || o.dropPhase !== 'landed') continue;
            const r = o.crouching ? 35 : o.sprinting ? 70 : 55;
            const d = canSee(bot, o.x, o.z, r);
            if (d > 0 && d < altD) { alt = o; altD = d; }
          }
          if (!alt) return null;
          bot.targetId = alt.id; bot.targetIsPlayer = false;
          return alt;
        }
        this.attackerIds.add(bot.id);
      }
      bot.targetId = best.id; bot.targetIsPlayer = best.id === me.id;
      return best;
    };
    for (const bot of this.bots) {
      if (!bot.alive) continue;
      if (bot.dropPhase !== 'landed') continue; // no avião/queda: sem luta nem movimento
      if (this.phase !== 'active') continue;
      // Alvo atual (resolvido todo tick a partir do id guardado).
      let target = bot.targetIsPlayer ? me : this.bots.find((b) => b.id === bot.targetId);
      if (!target || !target.alive || (bot.targetIsPlayer && !me.alive)) {
        bot.targetId = null; bot.nextTargetAt = 0; target = null;
      }
      // Re-aquisição escalonada: ~1x por segundo por bot (30 bots = 30
      // varreduras/s, barato) + imediata quando o alvo morreu. Assim o bot
      // troca de alvo rápido e não fica parado depois de matar alguém.
      if (!target && now >= bot.nextTargetAt) {
        bot.nextTargetAt = now + 900 + rand(0, 300);
        target = acquireTarget(bot);
        if (target && bot.targetIsPlayer && bot.state !== 'combat') {
          bot.nextBurstAt = Math.max(bot.nextBurstAt, now + rand(REACTION_DELAY_MIN, REACTION_DELAY_MAX));
        }
      }
      // Se o alvo deixou de ser o jogador, solta a vaga de atacante.
      if (this.attackerIds.has(bot.id) && (!target || !bot.targetIsPlayer)) this.attackerIds.delete(bot.id);
      const distToTarget = target ? Math.hypot(target.x - bot.x, target.z - bot.z) : Infinity;
      const losT = target ? this.losCached(bot.x, bot.z, target.x, target.z) : false;
      const targetHidden = target ? (target.crouching || target.sliding) : false;
      if (target) bot.lastSeenAt = now;

      // Fuga com HP baixo (Free Fire: bot recua e se cura quando está quase morto)
      // — foge DO ALVO (jogador ou bot), não só do jogador.
      if (bot.hp < 30 && distToTarget < 40 && bot.state !== 'flee' && now > bot.fleeUntil) {
        bot.state = 'flee';
        bot.fleeUntil = now + 3000;
        bot.regenUntil = now + 8000;
        bot.crouching = false;
      }
      if (bot.state === 'flee') {
        if (now > bot.fleeUntil) {
          bot.state = 'patrol';
          bot.retargetAt = now;
        } else {
          // corre para longe do alvo, em direção ao centro da zona
          const fx = target ? target.x : me.x, fz = target ? target.z : me.z;
          const away = Math.atan2(bot.z - fz, bot.x - fx);
          bot.tx = clamp(bot.x + Math.cos(away) * 30, -170, 170);
          bot.tz = clamp(bot.z + Math.sin(away) * 30, -170, 170);
        }
      } else if (bot.hp < 55 && now < bot.regenUntil && now - bot.lastDamageAt > 4000) {
        bot.hp = Math.min(55, bot.hp + 2 * dt); // regenera devagar depois de fugir
      }

      // Transições de estado com base no alvo atual (jogador ou bot).
      if (bot.state !== 'flee') {
        if (!target) {
          if (bot.state === 'combat' || bot.state === 'chase') { bot.state = 'patrol'; bot.idleSince = now; }
        } else if (!losT) {
          if (!bot.losLostAt) bot.losLostAt = now;
          if (now - bot.losLostAt > DISENGAGE_LOS_MS || distToTarget > DISENGAGE_DIST) {
            bot.state = 'patrol'; bot.idleSince = now; bot.targetId = null; bot.nextTargetAt = 0;
          } else bot.state = 'chase'; // vai atrás do último lugar visto
        } else {
          bot.losLostAt = 0;
          if (distToTarget < COMBAT_RANGE) {
            if (bot.state !== 'combat') bot.nextBurstAt = Math.max(bot.nextBurstAt, now + rand(REACTION_DELAY_MIN, REACTION_DELAY_MAX));
            bot.state = 'combat';
          } else if (distToTarget < DISENGAGE_DIST) bot.state = 'chase';
          else { bot.state = 'patrol'; bot.idleSince = now; bot.targetId = null; bot.nextTargetAt = 0; }
        }
      }

      // Alvo de movimento por estado
      if (bot.state === 'combat') {
        // Strafe lateral + mantém distância de combate, agachado ao atirar
        if (now > bot.strafeUntil) {
          bot.strafeUntil = now + rand(900, 2000);
          bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
        }
        const toT = Math.atan2(target.z - bot.z, target.x - bot.x);
        const strafeAng = toT + (Math.PI / 2) * bot.strafeDir;
        const wantDist = bot.combatDist;
        const radial = distToTarget > wantDist + 4 ? 1 : distToTarget < wantDist - 4 ? -1 : 0;
        bot.tx = clamp(bot.x + Math.cos(toT) * radial * 6 + Math.cos(strafeAng) * 7, -170, 170);
        bot.tz = clamp(bot.z + Math.sin(toT) * radial * 6 + Math.sin(strafeAng) * 7, -170, 170);
        bot.crouching = true;
        bot.crouchUntil = now + 900;
      } else if (bot.state === 'chase') {
        const tx = target ? target.x : me.x, tz = target ? target.z : me.z;
        const ang = Math.atan2(tz - bot.z, tx - bot.x) + bot.approachAngle;
        const d = Math.max(18, distToTarget - rand(8, 20));
        bot.tx = clamp(tx - Math.cos(ang) * d, -170, 170);
        bot.tz = clamp(tz - Math.sin(ang) * d, -170, 170);
        bot.crouching = now < bot.crouchUntil;
      } else if (bot.state === 'flee') {
        bot.crouching = false;
      } else {
        // patrulha / loot: vagueia entre pontos de loot e bases de casas, pausa agachado
        bot.crouching = now < bot.lootPauseUntil;
        const distZone = Math.hypot(bot.x - this.zone.centerX, bot.z - this.zone.centerZ);
        if (distZone > this.zone.radius) {
          // fora da zona: anda para o centro em vez de morrer parado
          bot.tx = this.zone.centerX; bot.tz = this.zone.centerZ;
          bot.retargetAt = now + 2000;
        } else if (now > bot.retargetAt) {
          bot.retargetAt = now + rand(4000, 9000);
          if (Math.random() < 0.4) {
            // vai até um ponto de loot / casa e "looteia" agachado por 2,5 s
            const spot = pick(this.loot);
            bot.tx = clamp(spot.x, -170, 170);
            bot.tz = clamp(spot.z, -170, 170);
            bot.lootPauseUntil = now + 2500;
          } else {
            bot.tx = clamp(bot.x + rand(-35, 35), -170, 170);
            bot.tz = clamp(bot.z + rand(-35, 35), -170, 170);
          }
        }
      }
      if (now < bot.lootPauseUntil && bot.state === 'patrol') {
        bot.vx = 0; bot.vz = 0; bot.sprinting = false; bot.crouching = true;
      } else {
        // Deslize por parede (2026-12-11): quando o bot fica travado numa
        // parede (alvo do outro lado), ele segue um ponto lateral por até
        // 2 s para contornar a parede e achar a porta — sem isso ele
        // ficaria grudado na parede para sempre.
        let tx = bot.tx, tz = bot.tz;
        if (bot.slideUntil && now < bot.slideUntil) { tx = bot.slideTx; tz = bot.slideTz; }
        const dx = tx - bot.x, dz = tz - bot.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.5) {
          const speed = bot.state === 'flee' ? 6.2 : bot.state === 'chase' ? 5.6 : bot.state === 'combat' ? 3.0 : 3.4;
          const prevX = bot.x, prevZ = bot.z;
          // Colisão sólida do NPC (2026-12-11, 2ª vez que o Gilberto
          // pede): movimento em SUBPASSOS de no máximo 0,15 m com
          // colisão em cada um — um passo único de 0,62 m (fuga a
          // 6,2 m/s no tick de 100 ms) podia passar do meio da parede
          // fina (0,44 m) e o empurrão jogava o bot para o outro lado.
          // Em cada subpasso: parede (a MESMA do jogador), gelo
          // (barricada — antes o bot atravessava o gelo, o jogador
          // não) e carros estacionados (antes atravessava o carro).
          const stepLen = speed * dt;
          const subSteps = Math.max(1, Math.ceil(stepLen / 0.15));
          let res = { x: bot.x, z: bot.z };
          for (let ss = 0; ss < subSteps; ss++) {
            bot.x += (dx / d) * (stepLen / subSteps);
            bot.z += (dz / d) * (stepLen / subSteps);
            res = resolveCircleWallCollision(bot.x, bot.z, 0.45, false, this.mapId);
            bot.x = res.x; bot.z = res.z;
            if (this.barricades.length) {
              const rb = resolveCircleBarricades(bot.x, bot.z, 0.45, this.barricades);
              bot.x = rb.x; bot.z = rb.z;
            }
            for (const veh of this.vehicles) {
              if (veh.hp <= 0) continue;
              const minDist = 0.45 + (veh.type === 'buggy' ? 1.0 : 1.7);
              const vdx = bot.x - veh.x, vdz = bot.z - veh.z;
              const vdSq = vdx * vdx + vdz * vdz;
              if (vdSq < minDist * minDist && vdSq > 0.0001) {
                const vd = Math.sqrt(vdSq);
                bot.x += (vdx / vd) * (minDist - vd);
                bot.z += (vdz / vd) * (minDist - vd);
              }
            }
            // Empurrão de gelo/carro pode jogar de volta na parede:
            // resolve a parede de novo para fechar o subpasso limpo.
            res = resolveCircleWallCollision(bot.x, bot.z, 0.45, false, this.mapId);
            bot.x = res.x; bot.z = res.z;
          }
          // Travado? O que ele andou é bem menos do que queria andar:
          // marca um ponto de deslize na lateral da parede.
          const moved = Math.hypot(bot.x - prevX, bot.z - prevZ);
          const wanted = speed * dt;
          if (wanted > 0.4 && moved < wanted * 0.3 && (!bot.slideUntil || now >= bot.slideUntil)) {
            const intX = prevX + (dx / d) * speed * dt;
            const intZ = prevZ + (dz / d) * speed * dt;
            const pushX = res.x - intX, pushZ = res.z - intZ;
            const pushLen = Math.hypot(pushX, pushZ);
            if (pushLen > 0.01) {
              // Tangente à parede (perpendicular ao empurrão), para o lado
              // do alvo, para contornar pela porta ou pela quina.
              let tanX = -pushZ / pushLen, tanZ = pushX / pushLen;
              const toTargetX = bot.tx - bot.x, toTargetZ = bot.tz - bot.z;
              if (tanX * toTargetX + tanZ * toTargetZ < 0) { tanX = -tanX; tanZ = -tanZ; }
              bot.slideTx = clamp(bot.x + tanX * 10, -170, 170);
              bot.slideTz = clamp(bot.z + tanZ * 10, -170, 170);
              bot.slideUntil = now + 2000;
            }
          }
          bot.yaw = Math.atan2(-dx, -dz);
          bot.vx = (dx / d) * speed; bot.vz = (dz / d) * speed;
          bot.sprinting = bot.state === 'chase' || bot.state === 'flee';
          bot.y = this.gh(bot.x, bot.z);
        } else { bot.vx = 0; bot.vz = 0; bot.sprinting = false; }
      }
      if (target && distToTarget < 55) bot.yaw = Math.atan2(-(target.x - bot.x), -(target.z - bot.z));

      // Tiro em rajadas no alvo atual (jogador ou outro bot).
      if (bot.state === 'combat' && target && target.alive && losT) {
        if (bot.burstLeft > 0 && now >= bot.burstShotAt) {
          bot.burstLeft -= 1;
          bot.burstShotAt = now + 130;
          bot.crouching = true; bot.crouchUntil = now + 900;
          // Contra outro bot: precisão maior e dano x3 — o duelo precisa
          // terminar (contra o jogador continua 0,35/0,20/0,10 e 3–6 de dano).
          // Gelo no caminho: o tiro bate no gelo, não atravessa para o alvo.
          const _ice = barricadeRayHit(this.barricades,
            bot.x, bot.y + 1.4, bot.z,
            (target.x - bot.x) / distToTarget, ((target.y + 1.2) - (bot.y + 1.4)) / distToTarget,
            (target.z - bot.z) / distToTarget, distToTarget);
          if (_ice) {
            const _bdmg = Math.max(1, Math.round(rand(BOT_DMG_MIN, BOT_DMG_MAX) * (target.isBot ? 3 : 1)));
            damageBarricade(this, _ice.barricade, _bdmg);
            this.shots.push({
              id: nextId('shot'), shooterId: bot.id, weaponId: 'm416',
              originX: bot.x, originY: bot.y + 1.4, originZ: bot.z,
              hitX: _ice.x, hitY: _ice.y, hitZ: _ice.z, hitBarricadeId: _ice.barricade.id,
            });
          } else {
          const hitChance = target.isBot
            ? (distToTarget < 15 ? 0.45 : distToTarget < 30 ? 0.30 : 0.15)
            : (distToTarget < 15 ? 0.35 : distToTarget < 30 ? 0.20 : 0.10);
          const finalChance = hitChance * (targetHidden ? 0.5 : 1) * (target.inVehicleId ? 0.6 : 1);
          // Primeiro tiro da rajada: mira ainda ajustando — chance pela
          // metade (antes errava sempre, por isso demorava tanto a acertar).
          const firstShot = bot.burstIndex === 0;
          bot.burstIndex += 1;
          const chance = firstShot ? finalChance * 0.5 : finalChance;
          if (Math.random() < chance) {
            // Colete do alvo reduz o dano do tiro no corpo.
            const dmg = Math.max(1, Math.round(rand(BOT_DMG_MIN, BOT_DMG_MAX) * (1 - VEST_REDUCTION[target.vestLevel || 0]) * (target.isBot ? 3 : 1)));
            const isPlayerTarget = target.id === me.id;
            const ox = bot.x, oy = bot.y + 1.4, oz = bot.z;
            this.shots.push({
              id: nextId('shot'), shooterId: bot.id, weaponId: 'm416',
              originX: ox, originY: oy, originZ: oz,
              hitX: target.x, hitY: target.y + 1.2, hitZ: target.z, hitPlayerId: target.id,
            });
            if (target.isBot) { target.lastAttackerId = bot.id; target.lastAttackerAt = now; }
            this.damagePlayer(target, dmg, bot.x, bot.z, bot.name);
            if (isPlayerTarget) {
              this.send({ type: 'damaged', amount: dmg, fromX: bot.x, fromZ: bot.z });
            } else if (!target.alive) {
              bot.kills += 1; bot.streak += 1;
            }
          } else {
            // tiro errado: tracer passa perto do alvo
            this.shots.push({
              id: nextId('shot'), shooterId: bot.id, weaponId: 'm416',
              originX: bot.x, originY: bot.y + 1.4, originZ: bot.z,
              hitX: target.x + rand(-3, 3), hitY: target.y + rand(0.5, 2.5), hitZ: target.z + rand(-3, 3),
            });
          }
          }
        } else if (bot.burstLeft === 0 && now >= bot.nextBurstAt) {
          // Começou a atirar no jogador: alerta os bots perto (até 3 juntos).
          if (target.id === me.id) this.playerAlertUntil = now + ALERT_DURATION_MS;
          bot.burstLeft = 3 + Math.floor(Math.random() * 3); // rajada de 3–5 tiros
          bot.burstIndex = 0;
          bot.burstShotAt = now;
          bot.nextBurstAt = now + rand(BURST_INTERVAL_MIN, BURST_INTERVAL_MAX);
        }
      }
    }


    // --- granadas em voo
    for (const g of this.grenades) {
      g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.vy -= PHYS.gravity * dt; // mesma gravidade do personagem
      const gy = this.gh(g.x, g.z);
      if (g.y <= gy || Date.now() > g.detonateAt) {
        g.dead = true;
        if (g.kind === 'frag') {
          this.explosions.push({ id: nextId('exp'), kind: 'frag', x: g.x, y: Math.max(g.y, gy), z: g.z, radius: 6 });
          for (const p of this.players) {
            if (!p.alive || p.id === g.ownerId) continue;
            // Sem fogo amigo: granada não machuca companheiro de time.
            if (this.teamMode !== 'solo' && p.teamId && p.teamId === me.teamId) continue;
            if (Math.hypot(p.x - g.x, p.z - g.z) < 6) this.damagePlayer(p, 45, g.x, g.z, this.player.name);
          }
        } else {
          this.smokeClouds.push({ id: nextId('smoke'), x: g.x, y: gy + 0.5, z: g.z, radius: 6, createdAt: now, expiresAt: now + 15000 });
          this.explosions.push({ id: nextId('exp'), kind: 'smoke_pop', x: g.x, y: gy + 0.5, z: g.z, radius: 6 });
        }
      }
    }
    this.grenades = this.grenades.filter((g) => !g.dead);
    this.smokeClouds = this.smokeClouds.filter((s) => s.expiresAt > now);

    // --- veículos dirigidos por bots? Não. Veículo do jogador segue o jogador.
    const veh = this.vehicles.find((v) => v.driverId === me.id);
    if (veh && me.inVehicleId === veh.id) {
      me.x = veh.x; me.z = veh.z; me.y = veh.y;
    }

    // --- vitória POR TIME = ÚLTIMO TIME EM PÉ (vale para 2 ou N times):
    // Solo = todos os bots mortos. Em equipe = todos os times INIMIGOS mortos
    // (companheiros podem morrer, o time ainda ganha). Derrota = todo o
    // time do jogador morto. Se o jogador morreu mas o time venceu, o nome
    // dele ainda aparece como vencedor (vitória do time).
    const enemiesAlive = this.players.filter((p) => p.alive && p.id !== me.id && (this.teamMode === 'solo' ? p.isBot : p.teamId !== me.teamId)).length;
    const teamAlive = this.players.filter((p) => p.alive && (this.teamMode === 'solo' ? p.id === me.id : p.teamId === me.teamId)).length;
    if (this.phase === 'active' && (enemiesAlive === 0 || teamAlive === 0)) {
      this.phase = 'finished';
      this.winnerName = enemiesAlive === 0 ? me.name : null;
      this.finishedAt = Date.now();
      if (enemiesAlive === 0 && me.alive && !this.rewardSent) {
        this.rewardSent = true;
        this.send({ type: 'match_reward', coinsEarned: 250, crystalsEarned: 40, reason: 'win' });
      }
      // --- Ranqueada: resultado da partida (vitória OU derrota). A
      // colocação é do jogador (Solo) ou do TIME (em equipe). Enviado 1x.
      if (!this.rankedSent) {
        this.rankedSent = true;
        const won = enemiesAlive === 0;
        let placement;
        if (this.teamMode === 'solo') {
          placement = won ? 1 : enemiesAlive + 1;
        } else {
          const aliveEnemyTeams = new Set(
            this.players.filter((p) => p.alive && p.teamId && p.teamId !== me.teamId).map((p) => p.teamId)
          ).size;
          placement = won ? 1 : aliveEnemyTeams + 1;
        }
        const pts = rankedPointsFor(placement, me.kills);
        this.send({
          type: 'ranked_result',
          placement,
          totalPlayers: this.players.length,
          kills: me.kills,
          win: won,
          teamMode: this.teamMode,
          pointsDelta: pts.total,
          placementPoints: pts.placementPoints,
          killPoints: pts.killPoints,
          winBonus: pts.winBonus,
        });
      }
    }
    this.broadcastSnapshot();
  }

  destroy() { clearInterval(this.timer); }

  // --- mensagens do cliente da partida
  handle(msg) {
    try {
      const me = this.player;
      switch (msg.type) {
        case 'state': {
          if (!me.alive || this.phase !== 'active') break;
          // A posição vem do cliente (queda livre e chão); sem fase de
          // avião, não há posição do servidor para impor.
          if (typeof msg.x === 'number') me.x = clamp(msg.x, -236, 236);
          if (typeof msg.z === 'number') me.z = clamp(msg.z, -236, 236);
          if (typeof msg.y === 'number') me.y = msg.y;
          if (typeof msg.yaw === 'number') me.yaw = msg.yaw;
          if (typeof msg.pitch === 'number') me.pitch = msg.pitch;
          if (typeof msg.vx === 'number') me.vx = msg.vx;
          if (typeof msg.vz === 'number') me.vz = msg.vz;
          me.crouching = Boolean(msg.crouching);
          me.sliding = Boolean(msg.sliding);
          me.sprinting = Boolean(msg.sprinting);
          if (typeof msg.activeSlot === 'number' && Date.now() > (me.slotLockedUntil || 0)) me.activeSlot = clamp(msg.activeSlot, 0, 1);
          // dropPhase só anda para frente (skydive → parachute → landed).
          // 'plane' não existe mais: cliente velho mandando 'plane' é
          // ignorado, nunca volta o jogador para dentro do avião.
          if (msg.dropPhase && msg.dropPhase !== 'plane') {
            const order = { skydive: 0, parachute: 1, landed: 2 };
            const cur = order[me.dropPhase] ?? 0;
            const nxt = order[msg.dropPhase];
            if (nxt !== undefined && nxt >= cur) me.dropPhase = msg.dropPhase;
          }
          // se estiver dirigindo, o veículo acompanha o jogador
          const veh = this.vehicles.find((v) => v.driverId === me.id);
          if (veh && me.inVehicleId === veh.id) { veh.x = me.x; veh.z = me.z; veh.y = this.gh(me.x, me.z); }
          break;
        }
        case 'shoot': {
          if (!me.alive || this.phase !== 'active' || me.dropPhase !== 'landed') break; // sem atirar no avião/queda
          this.lastPlayerShotAt = Date.now(); // bots próximos 'ouvem' o tiro
          const slot = me.weapons[me.activeSlot];
          if (!slot) break;
          const spec = WEAPONS[slot.weaponId] || WEAPONS.m416;
          if (slot.ammo > 0) slot.ammo -= 1;
          const ox = msg.originX ?? me.x, oy = msg.originY ?? me.y + 1.5, oz = msg.originZ ?? me.z;
          let dl = Math.hypot(msg.dirX || 0, msg.dirY || 0, msg.dirZ || 0) || 1;
          const dx = (msg.dirX || 0) / dl, dy = (msg.dirY || 0) / dl, dz = (msg.dirZ || 0) / dl;
          // Gelo no caminho: o tiro bate no gelo primeiro e só acerta o bot
          // se ele estiver na frente do gelo (t < t do gelo).
          const iceHit = barricadeRayHit(this.barricades, ox, oy, oz, dx, dy, dz, spec.range);
          const iceT = iceHit ? iceHit.t : Infinity;
          // Parede no caminho também bloqueia (2026-12-11): antes o servidor
          // não testava parede no tiro do jogador, então a bala atravessava
          // a casa e acertava o bot atrás dela "sem explicação".
          const wallTraw = rayHouseStructureIntersect(ox, oy, oz, dx, dy, dz, spec.range, this.mapId);
          const wallT = wallTraw === null ? Infinity : wallTraw;
          const blockT = Math.min(iceT, wallT);
          // Acerto SÓ no corpo (2026-12-11, pedido do Gilberto: "a mira
          // gruda nele... quando ele sai da mira a bala vai para ele").
          // Antes a tolerância era 1,8 m de lado e 2,2 m na vertical — um
          // ímã: tiro que passava longe do NPC ainda acertava. Agora a bala
          // vai para onde a mira aponta: raio do corpo ~0,45 m (+0,1 de
          // folga) e altura real do personagem em pé/agachado.
          let best = null, bestT = Infinity, bestPerp = Infinity;
          for (const bot of this.bots) {
            if (!bot.alive) continue;
            if (this.teamMode !== 'solo' && bot.teamId === me.teamId) continue; // sem fogo amigo
            const cx = bot.x - ox, cy = (bot.y + 1.2) - oy, cz = bot.z - oz;
            const t = cx * dx + cy * dy + cz * dz;
            if (t < 0 || t > spec.range || t > blockT) continue;
            const px = ox + dx * t;
            // Balística da AWM: o projétil cai em longa distância —
            // mire acima do alvo longe (marcas 100m/200m na mira).
            const py = oy + dy * t - (slot.weaponId === 'awm' ? awmBulletDrop(t) : 0);
            const pz = oz + dz * t;
            const perp = Math.hypot(bot.x - px, bot.z - pz);
            const bodyTop = bot.y + (bot.crouching ? 1.3 : 1.85);
            if (perp <= 0.55 && py >= bot.y - 0.05 && py <= bodyTop + 0.05 && t < bestT) {
              best = bot; bestT = t; bestPerp = perp;
            }
          }
          // Nenhum bot na frente: o tiro bate no que estiver mais perto —
          // gelo (tira vida dele: 150 HP, M416 quebra em 6, AWM em 2) ou
          // parede — e não acerta ninguém atrás.
          if (!best && iceHit && iceT <= wallT) {
            damageBarricade(this, iceHit.barricade, spec.damage);
            this.shots.push({
              id: nextId('shot'), shooterId: me.id, weaponId: slot.weaponId,
              originX: ox, originY: oy, originZ: oz,
              hitX: iceHit.x, hitY: iceHit.y, hitZ: iceHit.z,
              hitBarricadeId: iceHit.barricade.id,
            });
            break;
          }
          if (!best && wallT !== Infinity) {
            this.shots.push({
              id: nextId('shot'), shooterId: me.id, weaponId: slot.weaponId,
              originX: ox, originY: oy, originZ: oz,
              hitX: ox + dx * wallT, hitY: oy + dy * wallT, hitZ: oz + dz * wallT,
              hitWall: true,
            });
            break;
          }
          const hitX = ox + dx * (best ? bestT : Math.min(spec.range, 60));
          const hitY =
            oy + dy * (best ? bestT : Math.min(spec.range, 60)) -
            (slot.weaponId === 'awm' ? awmBulletDrop(best ? bestT : Math.min(spec.range, 60)) : 0);
          const hitZ = oz + dz * (best ? bestT : Math.min(spec.range, 60));
          this.shots.push({
            id: nextId('shot'), shooterId: me.id, weaponId: slot.weaponId,
            originX: ox, originY: oy, originZ: oz,
            hitX, hitY, hitZ, hitPlayerId: best ? best.id : undefined,
          });
          if (best) {
            const headshot = hitY > best.y + (best.crouching ? 1.05 : 1.45);
            // Colete reduz dano no corpo; capacete reduz o bônus de headshot.
            // Sem proteção: corpo 1x, cabeça 2x. Colete 3: corpo 0,65x.
            // Capacete 3: cabeça 1,5x em vez de 2x.
            let dmg;
            if (headshot) dmg = spec.damage * (1 + (1 - HELMET_REDUCTION[best.helmetLevel || 0]));
            else dmg = spec.damage * (1 - VEST_REDUCTION[best.vestLevel || 0]);
            dmg = Math.round(dmg);
            let armorAbsorbed = 0;
            if (best.armor > 0) { armorAbsorbed = Math.min(best.armor, dmg); best.armor -= armorAbsorbed; dmg -= armorAbsorbed; }
            best.hp -= dmg;
            best.lastAttackerId = me.id; best.lastAttackerAt = Date.now();
            if (best.alive) this.deployBotIce(best, me.x, me.z); // levou tiro: levanta o gelo
            me.damageDealt += spec.damage;
            const killed = best.hp <= 0;
            const isFirstBlood = !this.firstBlood;
            if (killed) {
              best.hp = 0; best.alive = false;
              this.attackerIds.delete(best.id);
              for (const b of this.bots) {
                if (b.targetId === best.id) { b.targetId = null; b.nextTargetAt = 0; }
              }
              me.kills += 1; me.streak += 1;
              // bots próximos são alertados e vêm para cima do jogador
              for (const other of this.bots) {
                if (other.alive && other.id !== best.id && this.isEnemyOf(other, me) &&
                    Math.hypot(other.x - me.x, other.z - me.z) < ALERT_RADIUS) {
                  // Só marca que viu: a vaga única de atacante decide quem vem.
                  other.lastSeenAt = Date.now(); other.retargetAt = Date.now();
                }
              }
              this.killFeed.push({
                id: nextId('kf'), killer: me.name, victim: best.name,
                weapon: spec.name, timestamp: Date.now(),
                headshot, distance: Math.round(bestT), streak: me.streak,
                firstBlood: isFirstBlood,
              });
              this.firstBlood = true;
            }
            this.send({
              type: 'hit_confirm', damage: dmg + armorAbsorbed, killed,
              victimName: best.name, weaponName: spec.name,
              headshot, distance: Math.round(bestT), streak: me.streak,
              multiKill: 1, totalKills: me.kills, firstBlood: isFirstBlood,
              armorAbsorbed, hitX, hitY, hitZ,
              coinsEarned: killed ? 50 : 0, crystalsEarned: killed ? 4 : 0,
            });
          }
          break;
        }
        case 'reload': {
          const slot = me.weapons[me.activeSlot];
          if (!slot) break;
          const spec = WEAPONS[slot.weaponId];
          const need = spec.magSize - slot.ammo;
          const take = Math.min(need, slot.reserve);
          slot.ammo += take; slot.reserve -= take;
          break;
        }
        case 'switch_slot': if (typeof msg.slot === 'number') { me.slotLockedUntil = 0; me.activeSlot = clamp(msg.slot, 0, 1); } break;
        case 'swap_slots': me.weapons.reverse(); break;
        case 'use_medkit':
          if (me.medkits > 0 && me.hp < me.maxHp && me.alive) { me.medkits -= 1; me.hp = Math.min(me.maxHp, me.hp + 50); }
          break;
        case 'use_armor_plate':
          if (me.armorPlates > 0 && me.armor < me.maxArmor && me.alive) { me.armorPlates -= 1; me.armor = Math.min(me.maxArmor, me.armor + 50); }
          break;
        case 'activate_uav':
          if (me.uavCharges > 0 && me.alive) { me.uavCharges -= 1; me.uavUntil = Date.now() + 15000; this.send({ type: 'uav_pulse', ownerId: me.id, x: me.x, z: me.z, expiresAt: me.uavUntil }); }
          break;
        case 'loot': {
          const idx = this.loot.findIndex((l) => l.id === msg.lootId);
          if (idx < 0 || !me.alive) break;
          const item = this.loot[idx];
          if (Math.hypot(item.x - me.x, item.z - me.z) > 6) break;
          this.loot.splice(idx, 1);
          this.lootDirty = true; // loot mudou: vai no próximo snapshot
          if (item.kind === 'weapon' && item.weaponId) {
            const spec = WEAPONS[item.weaponId];
            // Estilo Free Fire: se o slot ativo está ocupado e o outro
            // está vazio, a arma nova vai para o slot vazio e vira a ativa.
            const otherSlot = 1 - me.activeSlot;
            if (me.weapons[me.activeSlot] && !me.weapons[otherSlot]) {
              me.weapons[otherSlot] = { weaponId: item.weaponId, ammo: spec.magSize, reserve: 60 };
              me.activeSlot = otherSlot;
              // Trava o slot por 500 ms: o 'state' do cliente (20 Hz) traz
              // o slot antigo e desfaria a troca antes do cliente adotá-la.
              me.slotLockedUntil = Date.now() + 500;
            } else {
              me.weapons[me.activeSlot] = { weaponId: item.weaponId, ammo: spec.magSize, reserve: 60 };
            }
          } else if (item.kind === 'vest') me.vestLevel = Math.max(me.vestLevel || 0, item.level || 1);
          else if (item.kind === 'helmet') me.helmetLevel = Math.max(me.helmetLevel || 0, item.level || 1);
          else if (item.kind === 'medkit') me.medkits = Math.min(5, me.medkits + 1);
          else if (item.kind === 'armor') me.armorPlates = Math.min(5, me.armorPlates + 1);
          else if (item.kind === 'ammo') { const s = me.weapons[me.activeSlot]; if (s) s.reserve += 30; }
          else if (item.kind === 'gelo') me.barricades = Math.min(5, me.barricades + 1);
          else if (item.kind === 'frag') me.fragGrenades = Math.min(5, me.fragGrenades + 1);
          else if (item.kind === 'smoke') me.smokeGrenades = Math.min(5, me.smokeGrenades + 1);
          else if (item.kind === 'uav') me.uavCharges = Math.min(3, me.uavCharges + 1);
          else if (item.kind === 'scope' && item.scopeId) me.appearance.scopeId = item.scopeId; // equipa a mira
          break;
        }
        case 'loot_airdrop': {
          const a = this.airdrops.find((x) => x.id === msg.airdropId);
          // Só abre perto da caixa caída (o prompt do cliente aparece a 4,6 m).
          if (a && !a.opened && a.landed && me.alive && me.dropPhase === 'landed' && Math.hypot(a.x - me.x, a.z - me.z) < 6) {
            a.opened = true;
            this.send({ type: 'airdrop_reward', crystalsEarned: 10, weaponName: 'AWM .338 Magnum' });
            me.weapons[me.activeSlot] = { weaponId: 'awm', ammo: 5, reserve: 15 };
            me.appearance.scopeId = 'scope_awm'; // Mira AWM 8x do airdrop
            me.vestLevel = Math.max(me.vestLevel || 0, 3); // colete Nv.3 do airdrop
            me.helmetLevel = Math.max(me.helmetLevel || 0, 2); // capacete Nv.2
            me.armorPlates = Math.min(5, me.armorPlates + 2);
            me.medkits = Math.min(5, me.medkits + 1);
          }
          break;
        }
        case 'vehicle_toggle': {
          if (!me.alive) break;
          if (me.inVehicleId) {
            const v = this.vehicles.find((x) => x.id === me.inVehicleId);
            if (v) { v.driverId = null; v.speed = 0; me.x = clamp(v.x + 3, -236, 236); me.z = v.z; me.y = this.gh(me.x, me.z); }
            me.inVehicleId = null;
          } else {
            const v = msg.vehicleId
              ? this.vehicles.find((x) => x.id === msg.vehicleId)
              : this.vehicles.find((x) => !x.driverId && x.hp > 0 && Math.hypot(x.x - me.x, x.z - me.z) < 4.2);
            if (v && !v.driverId && Math.hypot(v.x - me.x, v.z - me.z) < 6) {
              v.driverId = me.id; me.inVehicleId = v.id; me.x = v.x; me.z = v.z; me.y = v.y;
            }
          }
          break;
        }
        case 'vehicle_drive': {
          const v = this.vehicles.find((x) => x.id === msg.vehicleId && x.driverId === me.id);
          if (!v || !me.alive) break;
          const dt = 0.1;
          v.yaw += (msg.steer || 0) * 1.2 * dt * (msg.throttle >= 0 ? 1 : -1);
          const speed = clamp((msg.throttle || 0) * VEHICLE_MAX_SPEED[v.type], -4, VEHICLE_MAX_SPEED[v.type]);
          v.speed = msg.brake ? 0 : speed;
          v.x = clamp(v.x - Math.sin(v.yaw) * v.speed * dt, -236, 236);
          v.z = clamp(v.z - Math.cos(v.yaw) * v.speed * dt, -236, 236);
          // Carro também é sólido (2026-12-11): o servidor não aplicava
          // colisão nenhuma no veículo e ele atravessava casa/parede.
          const vRadius = v.type === 'buggy' ? 0.9 : 1.5;
          const vRes = resolveCircleWallCollision(v.x, v.z, vRadius, true, this.mapId);
          if (Math.hypot(vRes.x - v.x, vRes.z - v.z) > 0.01) v.speed *= 0.4;
          v.x = vRes.x; v.z = vRes.z;
          if (this.barricades.length) {
            const vRb = resolveCircleBarricades(v.x, v.z, vRadius, this.barricades);
            v.x = vRb.x; v.z = vRb.z;
          }
          v.y = this.gh(v.x, v.z);
          me.x = v.x; me.z = v.z; me.y = v.y;
          break;
        }
        case 'deploy_barricade': {
          if (!me.alive || me.barricades <= 0) break;
          me.barricades -= 1;
          this.barricades.push({
            id: nextId('bar'), ownerId: me.id,
            x: msg.x ?? me.x, y: this.gh(msg.x ?? me.x, msg.z ?? me.z),
            z: msg.z ?? me.z, yaw: msg.yaw || 0, width: 3, height: 2.2,
            hp: 150, maxHp: 150, skin: msg.skin || 'apex_ice', createdAt: Date.now(),
          });
          break;
        }
        case 'throw_grenade': {
          const isFrag = msg.kind === 'frag';
          if (isFrag && me.fragGrenades <= 0) break;
          if (!isFrag && me.smokeGrenades <= 0) break;
          if (isFrag) me.fragGrenades -= 1; else me.smokeGrenades -= 1;
          const dl = Math.hypot(msg.dirX || 0, msg.dirY || 0, msg.dirZ || 0) || 1;
          this.grenades.push({
            id: nextId('gren'), kind: isFrag ? 'frag' : 'smoke', ownerId: me.id,
            x: msg.originX ?? me.x, y: msg.originY ?? me.y + 1.4, z: msg.originZ ?? me.z,
            vx: ((msg.dirX || 0) / dl) * 14, vy: ((msg.dirY || 0) / dl) * 14 + 3, vz: ((msg.dirZ || 0) / dl) * 14,
            detonateAt: Date.now() + 1200,
          });
          break;
        }
        case 'tactical_call': {
          this.calls.push({
            id: nextId('call'), senderId: me.id, senderName: me.name,
            callType: msg.callType || 'enemy', text: msg.text || '',
            x: msg.x ?? me.x, y: msg.y ?? me.y, z: msg.z ?? me.z,
            expiresAt: Date.now() + 8000,
          });
          break;
        }
        case 'set_weather':
          if (msg.weather && msg.weather !== 'dynamic') this.weather = { type: msg.weather, intensity: 0.6, nextChangeIn: 45, locked: false };
          else this.weather = { type: 'clear', intensity: 0, nextChangeIn: 45, locked: false };
          break;
        case 'respawn_match': {
          // Jogar de novo: nova partida do zero, na mesma conexão.
          const fresh = new Match(this.ws, {
            name: me.name, roomId: this.roomId, mapId: this.mapId,
            uid: me.id, teamId: me.teamId, teamMode: this.teamMode, appearance: me.appearance,
          });
          this.destroy();
          this.ws.__match = fresh;
          fresh.send({ type: 'welcome', playerId: fresh.playerId, roomId: fresh.roomId, mapId: fresh.mapId, snapshot: fresh.snapshot(), peerIds: [] });
          break;
        }
        default: break; // voice_state, rtc_signal, jump_pad_launch etc.: ignora sem travar
      }
    } catch (err) {
      console.error('match message error', err);
    }
  }
}

// ---------------------------------------------------------------- lobby
const lobbyPlayers = new Map(); // uid -> OnlinePlayerInfo
const lobbySockets = new Set();
function lobbyStateFor(selfUid) {
  return {
    type: 'lobby_state',
    selfUid,
    onlinePlayers: [...lobbyPlayers.values()],
    squad: null,
    incomingInvites: [],
    clan: null,
    incomingClanInvites: [],
  };
}
function broadcastLobby() {
  for (const s of lobbySockets) {
    if (s.readyState === 1) {
      try { s.send(JSON.stringify(lobbyStateFor(s.__uid || ''))); } catch { /* ignore */ }
    }
  }
}
function handleLobbyMessage(ws, msg) {
  switch (msg.type) {
    case 'lobby_register': {
      const uid = msg.uid || nextId('uid');
      ws.__uid = uid;
      lobbyPlayers.set(uid, {
        uid, name: msg.name || 'Operador', status: msg.status || 'lobby',
        roomId: msg.roomId || 'BR-ALPHA', squadId: null,
        helmetColor: msg.helmetColor || '#d6c4a0', suitColor: msg.suitColor || '#baa382',
      });
      lobbySockets.add(ws);
      try { ws.send(JSON.stringify(lobbyStateFor(uid))); } catch { /* ignore */ }
      broadcastLobby();
      break;
    }
    case 'lobby_squad_launch': {
      // Sem esquadrão real: devolve o lançamento para o próprio jogador,
      // e o App abre a partida (connectOnline) com esse roomId.
      const uid = ws.__uid || 'solo';
      const p = lobbyPlayers.get(uid);
      try {
        ws.send(JSON.stringify({
          type: 'squad_launch', roomId: p?.roomId || 'BR-ALPHA',
          squadId: 'solo', mapId: 'ilha_aurora',
        }));
      } catch { /* ignore */ }
      break;
    }
    case 'lobby_invite': case 'lobby_invite_respond': case 'lobby_squad_leave':
    case 'lobby_squad_kick': case 'lobby_squad_ready': case 'lobby_squad_room':
    case 'lobby_squad_map': case 'clan_create': case 'clan_invite':
    case 'clan_invite_respond': case 'clan_leave': case 'clan_kick': case 'clan_disband': {
      // Sem amigos/clãs reais nesta versão: responde o estado atual
      // para o lobby não ficar esperando.
      if (ws.__uid) { try { ws.send(JSON.stringify(lobbyStateFor(ws.__uid))); } catch { /* ignore */ } }
      break;
    }
    default: break;
  }
}

// ---------------------------------------------------------------- HTTP
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4', '.webm': 'video/webm',
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/health') { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); return; }
  // Atualização automática: o cliente lê /version a cada 60 s no lobby e
  // compara com a versão que carregou. Sem cache, para nunca devolver
  // uma versão velha guardada no navegador.
  if (pathname === '/version') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ name: 'apex-drop-br', appVersion: APP_VERSION, version: BUILD_VERSION, source: BUILD_VERSION_SOURCE }));
    return;
  }
  if (pathname.startsWith('/api/')) {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'API indisponivel nesta versao leve.' }));
    return;
  }
  if (pathname === '/') pathname = '/index.html';
  const filePath = path.join(DIST, pathname);
  if (!filePath.startsWith(DIST)) { res.writeHead(403); res.end('Forbidden'); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (!pathname.startsWith('/assets/')) {
        fs.readFile(path.join(DIST, 'index.html'), (err2, html) => {
          if (err2) { res.writeHead(500); res.end('dist/ nao encontrada. Rode npm run build.'); }
          // index.html SEMPRE revalidado: é ele que aponta para os assets
          // com hash do build novo. Sem isso, o navegador guardava o
          // index velho e o jogador ficava no deploy antigo para sempre.
          else { res.writeHead(200, { 'content-type': MIME['.html'], 'cache-control': 'no-cache' }); res.end(html); }
        });
        return;
      }
      res.writeHead(404); res.end('Not found'); return;
    }
    const ext = path.extname(filePath).toLowerCase();
    // Assets do Vite já vêm com hash no nome (index-abc123.js): podem ficar
    // em cache por 1 ano sem medo. O resto (knight.glb, veículos GLB e
    // imagens da pasta public/) NÃO tem hash no nome — vai com no-cache,
    // para uma versão nova do arquivo não ser escondida pelo cache.
    const cacheControl = pathname.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache';
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': cacheControl });
    res.end(data);
  });
});

// ---------------------------------------------------------------- WebSocket (/ws)
const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', (ws) => {
  ws.__match = null;
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(String(raw)); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;
    try {
      if (msg.type === 'join') {
        if (ws.__match) ws.__match.destroy();
        const match = new Match(ws, msg);
        ws.__match = match;
        match.send({ type: 'welcome', playerId: match.playerId, roomId: match.roomId, mapId: match.mapId, snapshot: match.snapshot(), peerIds: [] });
        return;
      }
      if (ws.__match) {
        // Mensagens de partida; mensagens de lobby numa conexão de
        // partida são ignoradas (a conexão do lobby é outra).
        ws.__match.handle(msg);
        return;
      }
      handleLobbyMessage(ws, msg);
    } catch (err) {
      console.error('ws message error', err);
    }
  });
  ws.on('close', () => {
    if (ws.__match) { ws.__match.destroy(); ws.__match = null; }
    if (ws.__uid && lobbyPlayers.has(ws.__uid)) {
      lobbyPlayers.delete(ws.__uid);
      lobbySockets.delete(ws);
      broadcastLobby();
    } else {
      lobbySockets.delete(ws);
    }
  });
  ws.on('error', () => { /* socket com erro: fecha sozinho, não derruba o servidor */ });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`TOPOX rodando na porta ${PORT} (bots, sem jogadores reais) — build ${BUILD_VERSION} (${BUILD_VERSION_SOURCE})`);
});
