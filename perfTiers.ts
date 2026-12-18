// ============================================================================
// Níveis de Desempenho — TOPOX (2026-12-09)
// ----------------------------------------------------------------------------
// Três níveis claros, numa tabela única. O engine (applyResolutionAndQuality),
// o seletor do lobby e a detecção automática leem daqui — nunca duplique
// estes números em outro arquivo.
//
//   Leve        → celular fraco (caminho barato; sombras OFF, pouco pixel)
//   Equilibrado → Moto G9 (Snapdragon 662, 4 GB RAM, Adreno 610) — TEM que
//                 rodar liso; é o nível detectado para o celular do Gilberto
//   Alto        → celular forte / PC (tudo no máximo, sombras 2K)
//
// A escolha MANUAL do jogador (localStorage) é ABSOLUTA: o nível que ele
// clica nunca desce sozinho, nem em emergência. Só o modo Auto pode
// adaptar o nível; no manual, no máximo a resolução dinâmica mexe um
// pouco dentro do próprio nível (piso alto, sem borrar a tela).
// ============================================================================

import type { GraphicsQuality } from './protocol';

export type PerfTier = 'leve' | 'medio' | 'alto';

/** Marca discreta deste build (lobby + Config da partida): prova no
 *  aparelho do Gilberto qual versão está rodando de verdade. */
export const GRAPHICS_BUILD_MARK = 'grafico-fica-11-12';

/** Resolução dinâmica no modo MANUAL: piso alto para não parecer que
 *  o gráfico "voltou pra baixo" (borrado). Emergência pode ir ao piso
 *  duro; fora dela, só até o piso suave, em passos gentis. */
export const MANUAL_DYNAMIC_SCALE_SOFT_FLOOR = 0.82;
export const MANUAL_DYNAMIC_SCALE_HARD_FLOOR = 0.72;

/**
 * Perfil gráfico completo de uma qualidade. Os campos `constrained*`
 * valem em celular fraco/intermediário (ex.: Moto G9/Adreno 610): o
 * Ultra continua sendo o topo visual, mas não tenta desenhar como um
 * PC forte. Em aparelho forte/PC valem os campos sem prefixo.
 */
export interface QualityGraphicsSpec {
  /** DPR de render na partida (aparelho forte/PC). */
  matchDpr: number;
  /** DPR de render no lobby (aparelho forte/PC). */
  lobbyDpr: number;
  /** DPR de render na partida em celular fraco/intermediário. */
  constrainedMatchDpr: number;
  /** DPR de render no lobby em celular fraco/intermediário. */
  constrainedLobbyDpr: number;
  /** Resolução do mapa de sombra. 0 = sombras DESLIGADAS. */
  shadowMapSize: number;
  constrainedShadowMapSize: number;
  /** Meio-lado (m) da câmera ortográfica de sombra. Menor = texel mais
   *  fino e menos objetos no passe de sombra. */
  shadowExtent: number;
  constrainedShadowExtent: number;
  shadowRadius: number;
  /** Intervalo mínimo entre atualizações do mapa de sombra (ms). */
  shadowUpdateMs: number;
  constrainedShadowUpdateMs: number;
  /** Distância² que o jogador precisa andar para forçar sombra nova. */
  shadowMoveThresholdSq: number;
  constrainedShadowMoveThresholdSq: number;
  /** Multiplicador da quantidade de partículas. */
  particleScale: number;
  constrainedParticleScale: number;
  /** Distância máxima de visão da câmera (far plane, em metros). */
  farPlane: number;
  /** Multiplicador da densidade da névoa. */
  fogDensityMul: number;
  /** Filtro CSS de saturação baixa estilo Free Fire: cores naturais,
   *  abaixo do neutro em todos os degraus (pedido do Gilberto). */
  saturation: string;
  anisotropy: number;
  constrainedAnisotropy: number;
  /** Distâncias de culling visual (física/colisor continuam ativos). */
  propCullDistance: number;
  constrainedPropCullDistance: number;
  lootCullDistance: number;
  constrainedLootCullDistance: number;
  characterCullDistance: number;
  constrainedCharacterCullDistance: number;
  treeSwayDistance: number;
  constrainedTreeSwayDistance: number;
  /** Piso do dynamicScale (Auto FPS) nesta qualidade. */
  dynamicScaleFloor: number;
  /** Alvo realista do Auto FPS. Não adianta mirar 54 FPS num Ultra de
   *  Moto G9: ele degradaria sem parar. O topo mira fluidez jogável. */
  targetFps: number;
  constrainedTargetFps: number;
  /** Abaixo disso é emergência: a resolução dinâmica cai já na
   *  primeira janela curta, sem esperar a carência normal. */
  emergencyFps: number;
}

export interface PerfTierSpec extends QualityGraphicsSpec {
  tier: PerfTier;
  /** Rótulo mostrado no lobby. */
  label: string;
  /** Descrição curta mostrada no lobby. */
  description: string;
  /** Qualidade do engine correspondente (GraphicsQuality existente). */
  quality: GraphicsQuality;
}

/** Perfil já resolvido para o aparelho atual (sem campos constrained*). */
export interface ResolvedGraphicsProfile {
  matchDpr: number;
  lobbyDpr: number;
  shadowMapSize: number;
  shadowExtent: number;
  shadowRadius: number;
  shadowUpdateMs: number;
  shadowMoveThresholdSq: number;
  particleScale: number;
  farPlane: number;
  fogDensityMul: number;
  saturation: string;
  anisotropy: number;
  propCullDistance: number;
  lootCullDistance: number;
  characterCullDistance: number;
  treeSwayDistance: number;
  dynamicScaleFloor: number;
  targetFps: number;
  emergencyFps: number;
}

export const PERF_TIERS: Record<PerfTier, PerfTierSpec> = {
  // LEVE (baixo) — pedido do Gilberto: pode ficar feio, o importante é
  // rodar. DPR 0,46, sem sombra, saturação baixa, visão curta com
  // névoa, poucos props/loot/bots desenhados longe. A escala dinâmica
  // ainda pode baixar o DPR até ~0,30 sob carga.
  leve: {
    tier: 'leve',
    label: 'Leve',
    description: 'Mais feio, máxima fluidez · sem sombras · celular fraco',
    quality: 'low',
    matchDpr: 0.46,
    lobbyDpr: 0.62,
    constrainedMatchDpr: 0.46,
    constrainedLobbyDpr: 0.62,
    shadowMapSize: 0,
    constrainedShadowMapSize: 0,
    shadowExtent: 72,
    constrainedShadowExtent: 72,
    shadowRadius: 1,
    shadowUpdateMs: Infinity,
    constrainedShadowUpdateMs: Infinity,
    shadowMoveThresholdSq: Infinity,
    constrainedShadowMoveThresholdSq: Infinity,
    particleScale: 0.15,
    constrainedParticleScale: 0.15,
    farPlane: 320,
    fogDensityMul: 2.2,
    saturation: 'saturate(0.82)',
    anisotropy: 1,
    constrainedAnisotropy: 1,
    propCullDistance: 32,
    constrainedPropCullDistance: 32,
    lootCullDistance: 48,
    constrainedLootCullDistance: 48,
    characterCullDistance: 100,
    constrainedCharacterCullDistance: 100,
    treeSwayDistance: 42,
    constrainedTreeSwayDistance: 42,
    dynamicScaleFloor: 0.60,
    targetFps: 54,
    constrainedTargetFps: 40,
    emergencyFps: 22,
  },
  // EQUILIBRADO (médio) — também é nível de desempenho: pode ser menos
  // bonito que o Alto. No Moto G9: DPR 0,68, sombra pequena 768 PCF
  // atualizando devagar, saturação baixa estilo Free Fire e
  // culling mais cedo. Continua visivelmente
  // acima do Leve (mais resolução, sombra, visão e objetos).
  medio: {
    tier: 'medio',
    label: 'Equilibrado',
    description: 'Rápido no Moto G9 · sombra leve · gráfico simples',
    quality: 'medium',
    matchDpr: 0.74,
    lobbyDpr: 0.86,
    constrainedMatchDpr: 0.68,
    constrainedLobbyDpr: 0.78,
    shadowMapSize: 1024,
    constrainedShadowMapSize: 768,
    shadowExtent: 80,
    constrainedShadowExtent: 72,
    shadowRadius: 1,
    shadowUpdateMs: 300,
    constrainedShadowUpdateMs: 350,
    shadowMoveThresholdSq: 16,
    constrainedShadowMoveThresholdSq: 25,
    particleScale: 0.5,
    constrainedParticleScale: 0.45,
    farPlane: 560,
    fogDensityMul: 1.18,
    saturation: 'saturate(0.84)',
    anisotropy: 1,
    constrainedAnisotropy: 1,
    propCullDistance: 55,
    constrainedPropCullDistance: 48,
    lootCullDistance: 80,
    constrainedLootCullDistance: 72,
    characterCullDistance: 160,
    constrainedCharacterCullDistance: 145,
    treeSwayDistance: 75,
    constrainedTreeSwayDistance: 65,
    dynamicScaleFloor: 0.55,
    targetFps: 54,
    constrainedTargetFps: 35,
    emergencyFps: 20,
  },
  // ALTO (máximo) — bonito e otimizado: DPR alto, sombra 2048
  // PCFSoft, cores naturais e visão longa. No celular intermediário o
  // DPR cai para 1,12 e props/loot muito longe somem (são minúsculos
  // na tela), sem perder o visual do nível.
  alto: {
    tier: 'alto',
    label: 'Alto',
    description: 'Bonito · sombras 2048 · cores naturais · otimizado',
    quality: 'high',
    matchDpr: 1.215,
    lobbyDpr: 1.35,
    constrainedMatchDpr: 1.12,
    constrainedLobbyDpr: 1.12,
    shadowMapSize: 2048,
    constrainedShadowMapSize: 2048,
    shadowExtent: 80,
    constrainedShadowExtent: 80,
    shadowRadius: 1,
    shadowUpdateMs: 140,
    constrainedShadowUpdateMs: 160,
    shadowMoveThresholdSq: 9,
    constrainedShadowMoveThresholdSq: 12.25,
    particleScale: 0.9,
    constrainedParticleScale: 0.85,
    farPlane: 650,
    fogDensityMul: 1.0,
    saturation: 'saturate(0.86)',
    anisotropy: 4,
    constrainedAnisotropy: 4,
    propCullDistance: 170,
    constrainedPropCullDistance: 150,
    lootCullDistance: 200,
    constrainedLootCullDistance: 180,
    characterCullDistance: 240,
    constrainedCharacterCullDistance: 230,
    treeSwayDistance: 120,
    constrainedTreeSwayDistance: 110,
    dynamicScaleFloor: 0.58,
    targetFps: 54,
    constrainedTargetFps: 30,
    emergencyFps: 18,
  },
};

export const PERF_TIER_ORDER: PerfTier[] = ['leve', 'medio', 'alto'];

/**
 * Ultra — o topo de nitidez/sombra/cor. Em aparelho forte/PC mantém o
 * máximo (DPR 2,0, sombra 3072, anisotropia 8). Em celular fraco/
 * intermediário (Moto G9) usa o perfil constrained: DPR 1,42 (ainda
 * ~61% mais pixels que o Alto do mesmo aparelho), sombra 2560 numa
 * câmera mais apertada (texel ~36% mais fino que o Alto), visão 800 m,
 * saturação baixa (0,90) e partículas acima do Alto — mais bonito que o Alto,
 * sem os 1,15 milhão de pixels + MSAA que travavam o Adreno 610.
 */
export const ULTRA_GRAPHICS: QualityGraphicsSpec & {
  toneMappingExposure: number;
  environmentIntensity: number;
} = {
  matchDpr: 2.0,
  lobbyDpr: 2.0,
  constrainedMatchDpr: 1.42,
  constrainedLobbyDpr: 1.42,
  shadowMapSize: 3072,
  constrainedShadowMapSize: 2560,
  shadowExtent: 72,
  constrainedShadowExtent: 64,
  shadowRadius: 2.2,
  shadowUpdateMs: 80,
  constrainedShadowUpdateMs: 150,
  shadowMoveThresholdSq: 4.8,
  constrainedShadowMoveThresholdSq: 12.25,
  particleScale: 1.25,
  constrainedParticleScale: 1.1,
  farPlane: 800,
  fogDensityMul: 0.82,
  saturation: 'saturate(0.90)',
  anisotropy: 8,
  constrainedAnisotropy: 4,
  propCullDistance: Infinity,
  constrainedPropCullDistance: 220,
  lootCullDistance: Infinity,
  constrainedLootCullDistance: 260,
  characterCullDistance: 300,
  constrainedCharacterCullDistance: 275,
  treeSwayDistance: 128,
  constrainedTreeSwayDistance: 110,
  dynamicScaleFloor: 0.50,
  targetFps: 54,
  constrainedTargetFps: 30,
  emergencyFps: 18,
  toneMappingExposure: 1.1,
  environmentIntensity: 1.18,
};

/**
 * Realista — o outro topo: reflexos PBR e oceano espelhado. Também
 * ganha perfil constrained (DPR 1,34, sombra 2048 apertada, visão
 * 760 m) para não travar no Moto G9; continua acima do Alto em
 * resolução, reflexo, cor e alcance.
 */
export const REALISTIC_GRAPHICS: QualityGraphicsSpec & {
  toneMappingExposure: number;
  environmentIntensity: number;
} = {
  matchDpr: 2.0,
  lobbyDpr: 2.0,
  constrainedMatchDpr: 1.34,
  constrainedLobbyDpr: 1.34,
  shadowMapSize: 2048,
  constrainedShadowMapSize: 2048,
  shadowExtent: 80,
  constrainedShadowExtent: 72,
  shadowRadius: 2.6,
  shadowUpdateMs: 130,
  constrainedShadowUpdateMs: 160,
  shadowMoveThresholdSq: 4.8,
  constrainedShadowMoveThresholdSq: 12.25,
  particleScale: 1.0,
  constrainedParticleScale: 0.95,
  farPlane: 760,
  fogDensityMul: 0.95,
  saturation: 'saturate(0.88)',
  anisotropy: 8,
  constrainedAnisotropy: 4,
  propCullDistance: Infinity,
  constrainedPropCullDistance: 220,
  lootCullDistance: Infinity,
  constrainedLootCullDistance: 260,
  characterCullDistance: 300,
  constrainedCharacterCullDistance: 275,
  treeSwayDistance: 128,
  constrainedTreeSwayDistance: 110,
  dynamicScaleFloor: 0.50,
  targetFps: 54,
  constrainedTargetFps: 30,
  emergencyFps: 18,
  toneMappingExposure: 1.07,
  environmentIntensity: 1.25,
};

/** Resolve o perfil da qualidade para o aparelho atual. */
export function graphicsProfileFor(
  quality: GraphicsQuality,
  constrained: boolean
): ResolvedGraphicsProfile {
  const spec: QualityGraphicsSpec =
    quality === 'ultra'
      ? ULTRA_GRAPHICS
      : quality === 'realistic'
        ? REALISTIC_GRAPHICS
        : PERF_TIERS[perfTierForQuality(quality)];
  return {
    matchDpr: constrained ? spec.constrainedMatchDpr : spec.matchDpr,
    lobbyDpr: constrained ? spec.constrainedLobbyDpr : spec.lobbyDpr,
    shadowMapSize: constrained ? spec.constrainedShadowMapSize : spec.shadowMapSize,
    shadowExtent: constrained ? spec.constrainedShadowExtent : spec.shadowExtent,
    shadowRadius: spec.shadowRadius,
    shadowUpdateMs: constrained ? spec.constrainedShadowUpdateMs : spec.shadowUpdateMs,
    shadowMoveThresholdSq: constrained
      ? spec.constrainedShadowMoveThresholdSq
      : spec.shadowMoveThresholdSq,
    particleScale: constrained ? spec.constrainedParticleScale : spec.particleScale,
    farPlane: spec.farPlane,
    fogDensityMul: spec.fogDensityMul,
    saturation: spec.saturation,
    anisotropy: constrained ? spec.constrainedAnisotropy : spec.anisotropy,
    propCullDistance: constrained
      ? spec.constrainedPropCullDistance
      : spec.propCullDistance,
    lootCullDistance: constrained
      ? spec.constrainedLootCullDistance
      : spec.lootCullDistance,
    characterCullDistance: constrained
      ? spec.constrainedCharacterCullDistance
      : spec.characterCullDistance,
    treeSwayDistance: constrained
      ? spec.constrainedTreeSwayDistance
      : spec.treeSwayDistance,
    dynamicScaleFloor: spec.dynamicScaleFloor,
    targetFps: constrained ? spec.constrainedTargetFps : spec.targetFps,
    emergencyFps: spec.emergencyFps,
  };
}

/** Um degrau abaixo na escada (Ultra/Realista caem para Alto, não
 *  direto para Equilibrado — era um penhasco visual desnecessário). */
export function lowerGraphicsQuality(quality: GraphicsQuality): GraphicsQuality {
  if (quality === 'ultra' || quality === 'realistic') return 'high';
  if (quality === 'high') return 'medium';
  return 'low';
}

/** Um degrau acima em direção à qualidade escolhida (recuperação
 *  cautelosa depois de um degrade de emergência). */
export function higherGraphicsQualityToward(
  current: GraphicsQuality,
  chosen: GraphicsQuality
): GraphicsQuality {
  if (current === chosen) return current;
  if (current === 'low') return 'medium';
  if (current === 'medium') return 'high';
  return chosen;
}

/**
 * SISTEMA ÚNICO de qualidade (2026-12-11, bug do vídeo do Gilberto):
 * lobby e painel da partida mostravam nomes diferentes para a mesma
 * coisa (lobby: Leve/Equilibrado/Alto/Ultra/Auto; partida:
 * Real/Ultra/Alto/Médio/Leve) e o Realista nem existia no lobby.
 * Agora os dois seletores leem DESTA lista — mesmos nomes, mesma
 * ordem, mesmos valores. 'Realista' é o antigo 'Real': reflexos PBR
 * e oceano mais espelhado, sombra 2048 (o Ultra ganha em resolução e
 * sombra 3072; são dois topos diferentes, os dois manuais).
 */
export const GRAPHICS_QUALITY_OPTIONS: {
  value: GraphicsQuality;
  label: string;
  description: string;
}[] = [
  { value: 'low', label: 'Leve', description: PERF_TIERS.leve.description },
  { value: 'medium', label: 'Equilibrado', description: PERF_TIERS.medio.description },
  { value: 'high', label: 'Alto', description: PERF_TIERS.alto.description },
  {
    value: 'ultra',
    label: 'Ultra',
    description:
      'Mais bonito: nitidez máxima, sombras finas, visão longa e cores naturais · otimizado p/ celular',
  },
  {
    value: 'realistic',
    label: 'Realista',
    description:
      'Mais bonito: reflexos PBR, oceano espelhado e sombras soft · otimizado p/ celular',
  },
];

/** Nome único da qualidade (lobby, partida e HUD leem daqui). */
export function graphicsQualityLabel(quality: GraphicsQuality): string {
  return GRAPHICS_QUALITY_OPTIONS.find((o) => o.value === quality)?.label ?? quality;
}

/** Nível abaixo do atual (para o auto-degrade). Leve não desce mais. */
export function lowerPerfTier(tier: PerfTier): PerfTier {
  const i = PERF_TIER_ORDER.indexOf(tier);
  return PERF_TIER_ORDER[Math.max(0, i - 1)];
}

/** Nível acima do atual. */
export function higherPerfTier(tier: PerfTier): PerfTier {
  const i = PERF_TIER_ORDER.indexOf(tier);
  return PERF_TIER_ORDER[Math.min(PERF_TIER_ORDER.length - 1, i + 1)];
}

/** Mapeia a qualidade antiga do engine para o nível correspondente.
 *  'ultra'/'realistic' continuam existindo, mas contam como Alto (o engine
 *  aplica os extras deles por cima da tabela). */
export function perfTierForQuality(quality: GraphicsQuality): PerfTier {
  if (quality === 'low') return 'leve';
  if (quality === 'medium') return 'medio';
  return 'alto';
}

// ---------------------------------------------------------------------------
// Detecção automática
// ---------------------------------------------------------------------------

export type GpuClass = 'software' | 'weak' | 'mid' | 'strong' | 'unknown';

/** Classifica a GPU pelo nome do renderer WebGL (não é perfeito, mas é o
 *  melhor sinal disponível sem benchmark). Adreno 610 → 'mid'. */
export function classifyGpu(renderer: string): GpuClass {
  const gpu = (renderer || '').toLowerCase();
  if (!gpu) return 'unknown';
  if (/swiftshader|llvmpipe|softpipe|software|basic render|angle \(google/i.test(gpu)) {
    return 'software';
  }
  // O nome real do WebGL vem como "Adreno (TM) 610" — o [^0-9]* pula o
  // "(tm)" e qualquer outro texto entre o nome e o número do modelo.
  // GPUs fracas: Adreno 3xx/4xx/5xx, Mali-T, Mali-G31/G51, PowerVR antigo.
  if (/adreno[^0-9]*[345]\d{2}|mali-t|mali-g3[01]|mali-g5[01]|powervr sgx|videocore/i.test(gpu)) {
    return 'weak';
  }
  // GPUs fortes: Adreno 7xx/8xx, Apple, Mali-G78+, desktop.
  if (
    /adreno[^0-9]*[78]\d{2}|apple|mali-g7[89]|mali-g8|mali-g9|nvidia|geforce|radeon|rtx|gtx|iris|arc\(tm\)/i.test(
      gpu
    )
  ) {
    return 'strong';
  }
  // Intermediárias: Adreno 6xx (610/612/618/619/620/640/650/660...), Mali-G52/G57/G72/G76.
  if (/adreno[^0-9]*6\d{2}|mali-g5[2-9]|mali-g7[0-6]|powervr rogue/i.test(gpu)) {
    return 'mid';
  }
  return 'unknown';
}

export interface PerfTierEnv {
  /** navigator.hardwareConcurrency (núcleos de CPU). */
  cores: number;
  /** navigator.deviceMemory (GB de RAM, quando o navegador informa). */
  memoryGB: number;
  /** Menor lado da tela em CSS px. */
  screenMinPx: number;
  /** Nome do renderer WebGL (WEBGL_debug_renderer_info) ou ''. */
  gpu: string;
  /** Aparelho de toque (celular/tablet). */
  touch: boolean;
}

/**
 * Celular fraco/intermediário para fins de perfil gráfico: toque +
 * GPU fraca/intermediária (Adreno 610 entra aqui), pouca RAM ou GPU
 * desconhecida com poucos núcleos. Aparelho forte (GPU strong + RAM)
 * e PC não entram — neles o Ultra continua no máximo.
 */
export function isConstrainedGraphicsEnv(env: {
  gpuClass: GpuClass;
  touch: boolean;
  memoryGB: number;
  cores: number;
}): boolean {
  if (!env.touch) return false;
  if (env.gpuClass === 'strong' && env.memoryGB >= 6) return false;
  return (
    env.gpuClass === 'software' ||
    env.gpuClass === 'weak' ||
    env.gpuClass === 'mid' ||
    env.memoryGB <= 4 ||
    (env.gpuClass === 'unknown' && env.cores <= 8)
  );
}

export interface PerfTierDetection {
  tier: PerfTier;
  gpuClass: GpuClass;
  /** Motivos legíveis (mostrados no lobby e no teste). */
  reasons: string[];
}

/**
 * Regras de detecção (nesta ordem, a primeira que casa decide):
 *  1. GPU por software (SwiftShader/llvmpipe) → Leve.
 *  2. ≤ 4 núcleos OU ≤ 2 GB RAM → Leve.
 *  3. GPU fraca (Adreno 3xx/4xx/5xx, Mali-T...) → Leve.
 *  4. GPU intermediária (Adreno 6xx — inclui o Adreno 610 do Moto G9) → Equilibrado.
 *  5. GPU forte + ≥ 8 núcleos + ≥ 6 GB RAM → Alto.
 *  6. ≥ 8 núcleos + ≥ 6 GB RAM sem GPU conhecida → Alto (PC/emulador).
 *  7. Padrão → Equilibrado (meio-termo seguro).
 *  Moto G9 = 8 núcleos / 4 GB / Adreno 610 / 720×1600 → regra 4: Equilibrado.
 */
export function detectPerfTier(env: PerfTierEnv): PerfTierDetection {
  const gpuClass = classifyGpu(env.gpu);
  const reasons: string[] = [];
  if (env.gpu) reasons.push(`GPU: ${env.gpu} (${gpuClass})`);
  reasons.push(`${env.cores} núcleos · ${env.memoryGB} GB RAM · tela ${env.screenMinPx}px`);

  if (gpuClass === 'software') {
    reasons.push('Render por software → Leve');
    return { tier: 'leve', gpuClass, reasons };
  }
  if (env.cores <= 4 || env.memoryGB <= 2) {
    reasons.push('Poucos núcleos ou pouca RAM → Leve');
    return { tier: 'leve', gpuClass, reasons };
  }
  if (gpuClass === 'weak') {
    reasons.push('GPU fraca → Leve');
    return { tier: 'leve', gpuClass, reasons };
  }
  if (gpuClass === 'mid') {
    reasons.push('GPU intermediária (ex.: Adreno 610) → Equilibrado');
    return { tier: 'medio', gpuClass, reasons };
  }
  if (gpuClass === 'strong' && env.cores >= 8 && env.memoryGB >= 6) {
    reasons.push('GPU forte + 8 núcleos + 6 GB → Alto');
    return { tier: 'alto', gpuClass, reasons };
  }
  if (gpuClass === 'unknown' && env.cores >= 8 && env.memoryGB >= 6 && !env.touch) {
    reasons.push('PC/emulador forte sem GPU identificada → Alto');
    return { tier: 'alto', gpuClass, reasons };
  }
  reasons.push('Padrão seguro → Equilibrado');
  return { tier: 'medio', gpuClass, reasons };
}

/** Lê o ambiente real do navegador (hardwareConcurrency, deviceMemory,
 *  tela e renderer WebGL) e detecta o nível. Sem acesso ao WebGL, a GPU
 *  fica '' (unknown) e as outras regras decidem. */
export function detectPerfTierFromBrowser(): PerfTierDetection {
  let gpu = '';
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext
        ? ext.UNMASKED_RENDERER_WEBGL
        : (gl as WebGLRenderingContext).RENDERER;
      gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    gpu = '';
  }
  const cores =
    typeof navigator !== 'undefined' && navigator.hardwareConcurrency
      ? navigator.hardwareConcurrency
      : 8;
  const memoryGB =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8
      : 8;
  const screenMinPx =
    typeof window !== 'undefined'
      ? Math.min(window.innerWidth, window.innerHeight)
      : 800;
  const touch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  return detectPerfTier({ cores, memoryGB, screenMinPx, gpu, touch });
}

// ---------------------------------------------------------------------------
// Escolha manual (localStorage) — prevalece sobre a detecção.
// ---------------------------------------------------------------------------

export const PERF_TIER_STORAGE_KEY = 'apex-perf-tier-v1';

export function loadManualPerfTier(): PerfTier | null {
  try {
    const saved = window.localStorage.getItem(PERF_TIER_STORAGE_KEY);
    if (saved === 'leve' || saved === 'medio' || saved === 'alto') return saved;
  } catch {
    // localStorage indisponível (navegação privada etc.) — segue detecção.
  }
  return null;
}

export function saveManualPerfTier(tier: PerfTier): void {
  try {
    window.localStorage.setItem(PERF_TIER_STORAGE_KEY, tier);
  } catch {
    // Sem persistência — a escolha vale só nesta sessão.
  }
}

export function clearManualPerfTier(): void {
  try {
    window.localStorage.removeItem(PERF_TIER_STORAGE_KEY);
  } catch {
    // Nada a fazer.
  }
}

/** Nível inicial do jogo: manual salvo > detecção automática. */
export function resolveInitialPerfTier(): {
  tier: PerfTier;
  source: 'manual' | 'auto';
  detected: PerfTierDetection;
} {
  const detected = detectPerfTierFromBrowser();
  const manual = loadManualPerfTier();
  if (manual) return { tier: manual, source: 'manual', detected };
  return { tier: detected.tier, source: 'auto', detected };
}
