export type PcKeyAction =
  | 'moveForward'
  | 'moveBack'
  | 'moveLeft'
  | 'moveRight'
  | 'sprint'
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'interact'
  | 'gelo'
  | 'medkit'
  | 'armorPlate'
  | 'fragGrenade'
  | 'smokeGrenade'
  | 'uavRadar'
  | 'tacticalCall'
  | 'voiceMic'
  | 'slot1'
  | 'slot2'
  | 'swapWeapon'
  | 'cycleScope'
  | 'spectatePrev'
  | 'spectateNext';

export type PcKeyBindings = Record<PcKeyAction, string>;

export interface PcControlsConfig {
  bindings: PcKeyBindings;
  mouseSensitivity: number;
}

export const DEFAULT_PC_KEY_BINDINGS: PcKeyBindings = {
  moveForward: 'KeyW',
  moveBack: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  sprint: 'ShiftLeft',
  jump: 'Space',
  crouch: 'KeyC',
  reload: 'KeyR',
  interact: 'KeyF',
  gelo: 'KeyG',
  medkit: 'KeyH',
  armorPlate: 'Digit4',
  fragGrenade: 'KeyE',
  smokeGrenade: 'KeyX',
  uavRadar: 'KeyZ',
  tacticalCall: 'KeyV',
  voiceMic: 'KeyT',
  slot1: 'Digit1',
  slot2: 'Digit2',
  swapWeapon: 'KeyQ',
  cycleScope: 'KeyB',
  spectatePrev: 'KeyQ',
  spectateNext: 'KeyE',
};

export const DEFAULT_PC_CONTROLS: PcControlsConfig = {
  bindings: { ...DEFAULT_PC_KEY_BINDINGS },
  mouseSensitivity: 1.0,
};

export const PC_ACTION_META: {
  action: PcKeyAction;
  label: string;
  category: 'Movimento' | 'Combate' | 'Call & Espectador';
}[] = [
  { action: 'moveForward', label: 'Mover para Frente', category: 'Movimento' },
  { action: 'moveBack', label: 'Mover para Trás', category: 'Movimento' },
  { action: 'moveLeft', label: 'Mover para Esquerda', category: 'Movimento' },
  { action: 'moveRight', label: 'Mover para Direita', category: 'Movimento' },
  { action: 'sprint', label: 'Correr (Sprint)', category: 'Movimento' },
  { action: 'jump', label: 'Pular / Freio do Carro', category: 'Movimento' },
  { action: 'crouch', label: 'Agachar / Deslizar (correndo)', category: 'Movimento' },
  { action: 'reload', label: 'Recarregar Arma', category: 'Combate' },
  { action: 'interact', label: 'Lootear / Entrar no Carro', category: 'Combate' },
  { action: 'gelo', label: 'Soltar Barricada de Gelo', category: 'Combate' },
  { action: 'medkit', label: 'Usar Kit Médico', category: 'Combate' },
  { action: 'armorPlate', label: 'Aplicar Placa de Colete EVO', category: 'Combate' },
  { action: 'fragGrenade', label: 'Lançar Granada Frag', category: 'Combate' },
  { action: 'smokeGrenade', label: 'Lançar Granada de Fumaça', category: 'Combate' },
  { action: 'uavRadar', label: 'Ativar Radar UAV', category: 'Call & Espectador' },
  { action: 'slot1', label: 'Arma Slot 1', category: 'Combate' },
  { action: 'slot2', label: 'Arma Slot 2', category: 'Combate' },
  { action: 'swapWeapon', label: 'Trocar de Arma (1 ⇄ 2)', category: 'Combate' },
  { action: 'cycleScope', label: 'Trocar Mira (Red Dot / 2x / 4x / 6x)', category: 'Combate' },
  { action: 'tacticalCall', label: 'Ping / Call Tática', category: 'Call & Espectador' },
  { action: 'voiceMic', label: 'Ligar / Desligar Microfone', category: 'Call & Espectador' },
  { action: 'spectatePrev', label: 'Espectador Anterior', category: 'Call & Espectador' },
  { action: 'spectateNext', label: 'Próximo Espectador', category: 'Call & Espectador' },
];

export function formatKeyCode(code: string): string {
  if (!code) return '?';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
  const map: Record<string, string> = {
    Space: 'ESPAÇO',
    ShiftLeft: 'SHIFT E',
    ShiftRight: 'SHIFT D',
    ControlLeft: 'CTRL E',
    ControlRight: 'CTRL D',
    AltLeft: 'ALT E',
    AltRight: 'ALT D',
    Tab: 'TAB',
    CapsLock: 'CAPS',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Enter: 'ENTER',
    Backquote: "'",
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
  };
  return map[code] || code.toUpperCase();
}

const PC_CONTROLS_STORAGE_KEY = 'apex_drop_br_pc_keys_v1';

// --- Controle Bluetooth / Gamepad (Gamepad API do navegador) ---

export type GamepadAction =
  | 'fire'
  | 'ads'
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'interact'
  | 'gelo'
  | 'medkit'
  | 'armorPlate'
  | 'swapWeapon'
  | 'uav'
  | 'frag'
  | 'smoke';

export type GamepadButtonMap = Record<GamepadAction, number>;

export interface GamepadControlsConfig {
  enabled: boolean;
  sensitivity: number; // mira do analógico direito (0.3..2.5)
  deadzone: number; // zona morta dos analógicos (0.05..0.4)
  buttonMap: GamepadButtonMap;
}

// Mapeamento padrão (Gamepad API padrão: 0=A/✕, 1=B/○, 2=X/▢, 3=Y/△,
// 4=LB/L1, 5=RB/R1, 6=LT/L2, 7=RT/R2, 8=Select, 9=Start, 10=L3, 11=R3,
// 12=D-Pad ↑, 13=D-Pad ↓, 14=D-Pad ←, 15=D-Pad →)
export const DEFAULT_GAMEPAD_BUTTON_MAP: GamepadButtonMap = {
  fire: 7,
  ads: 6,
  jump: 0,
  crouch: 1,
  reload: 2,
  interact: 5,
  gelo: 4,
  medkit: 9,
  armorPlate: 8,
  swapWeapon: 3,
  uav: 12,
  frag: 15,
  smoke: 14,
};

export const DEFAULT_GAMEPAD_CONTROLS: GamepadControlsConfig = {
  enabled: true,
  sensitivity: 1.0,
  deadzone: 0.18,
  buttonMap: { ...DEFAULT_GAMEPAD_BUTTON_MAP },
};

export const GAMEPAD_ACTION_META: { action: GamepadAction; label: string }[] = [
  { action: 'fire', label: 'Atirar (segurar)' },
  { action: 'ads', label: 'Mirar (segurar)' },
  { action: 'jump', label: 'Pular / Pular do Avião' },
  { action: 'crouch', label: 'Agachar / Deslizar' },
  { action: 'reload', label: 'Recarregar Arma' },
  { action: 'interact', label: 'Lootear / Entrar no Carro' },
  { action: 'gelo', label: 'Soltar Barricada de Gelo' },
  { action: 'medkit', label: 'Usar Kit Médico' },
  { action: 'armorPlate', label: 'Aplicar Placa de Colete EVO' },
  { action: 'swapWeapon', label: 'Trocar de Arma (1 ⇄ 2)' },
  { action: 'uav', label: 'Ativar Radar UAV' },
  { action: 'frag', label: 'Lançar Granada Frag' },
  { action: 'smoke', label: 'Lançar Granada de Fumaça' },
];

export const GAMEPAD_BUTTON_NAMES: Record<number, string> = {
  0: 'A / ✕',
  1: 'B / ○',
  2: 'X / ▢',
  3: 'Y / △',
  4: 'LB / L1',
  5: 'RB / R1',
  6: 'LT / L2',
  7: 'RT / R2',
  8: 'Select',
  9: 'Start',
  10: 'L3 (analógico esq.)',
  11: 'R3 (analógico dir.)',
  12: 'D-Pad ↑',
  13: 'D-Pad ↓',
  14: 'D-Pad ←',
  15: 'D-Pad →',
};

export function formatGamepadButton(index: number): string {
  return GAMEPAD_BUTTON_NAMES[index] ?? `Botão ${index}`;
}

const GAMEPAD_CONTROLS_STORAGE_KEY = 'apex_drop_br_gamepad_v1';

export function loadGamepadControls(): GamepadControlsConfig {
  try {
    const raw = localStorage.getItem(GAMEPAD_CONTROLS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GAMEPAD_CONTROLS, buttonMap: { ...DEFAULT_GAMEPAD_BUTTON_MAP } };
    const parsed = JSON.parse(raw) as Partial<GamepadControlsConfig>;
    return {
      enabled: parsed.enabled !== false,
      sensitivity:
        typeof parsed.sensitivity === 'number'
          ? Math.max(0.3, Math.min(2.5, parsed.sensitivity))
          : 1.0,
      deadzone:
        typeof parsed.deadzone === 'number'
          ? Math.max(0.05, Math.min(0.4, parsed.deadzone))
          : 0.18,
      buttonMap: { ...DEFAULT_GAMEPAD_BUTTON_MAP, ...(parsed.buttonMap || {}) },
    };
  } catch {
    return { ...DEFAULT_GAMEPAD_CONTROLS, buttonMap: { ...DEFAULT_GAMEPAD_BUTTON_MAP } };
  }
}

export function saveGamepadControls(config: GamepadControlsConfig): void {
  try {
    localStorage.setItem(GAMEPAD_CONTROLS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota failures
  }
}

export function loadPcControls(): PcControlsConfig {
  try {
    const raw = localStorage.getItem(PC_CONTROLS_STORAGE_KEY);
    if (!raw) return { bindings: { ...DEFAULT_PC_KEY_BINDINGS }, mouseSensitivity: 1.0 };
    const parsed = JSON.parse(raw) as Partial<PcControlsConfig>;
    return {
      bindings: { ...DEFAULT_PC_KEY_BINDINGS, ...(parsed.bindings || {}) },
      mouseSensitivity:
        typeof parsed.mouseSensitivity === 'number'
          ? Math.max(0.3, Math.min(2.5, parsed.mouseSensitivity))
          : 1.0,
    };
  } catch {
    return { bindings: { ...DEFAULT_PC_KEY_BINDINGS }, mouseSensitivity: 1.0 };
  }
}

export function savePcControls(config: PcControlsConfig): void {
  try {
    localStorage.setItem(PC_CONTROLS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota failures
  }
}

// --- Mobile HUD Layout Customization ---

export type MobileHudElementId =
  | 'minimap'
  | 'callBar'
  | 'loadout'
  | 'joystick'
  | 'fire'
  | 'ads'
  | 'jump'
  | 'gelo'
  | 'medkit'
  | 'reload'
  | 'crouch'
  | 'swapWeapon'
  | 'interact'
  | 'exitVehicle';

export interface MobileHudElementConfig {
  x: number; // viewport % (4..96)
  y: number; // viewport % (6..95)
  scale: number; // 0.55..1.5
  opacity: number; // 0.3..1.0
}

export type MobileHudLayout = Record<MobileHudElementId, MobileHudElementConfig>;

export const MOBILE_HUD_ELEMENT_LABELS: Record<MobileHudElementId, string> = {
  minimap: 'Minimapa',
  callBar: 'Call Voz / Ping',
  loadout: 'Barra HP e Armas',
  joystick: 'Analógico (Mover)',
  fire: 'Botão Atirar',
  ads: 'Botão Mira',
  jump: 'Botão Pular',
  gelo: 'Barricada de Gelo',
  medkit: 'Kit Médico',
  reload: 'Recarregar',
  crouch: 'Agachar (AG)',
  swapWeapon: 'Trocar Arma (1⇄2)',
  interact: 'Pegar Loot / Carro',
  exitVehicle: 'Sair do Veículo',
};

export const DEFAULT_MOBILE_HUD_LAYOUT: MobileHudLayout = {
  minimap: { x: 8, y: 12, scale: 0.9, opacity: 0.9 },
  callBar: { x: 8, y: 27, scale: 0.9, opacity: 0.9 },
  loadout: { x: 50, y: 92, scale: 0.92, opacity: 0.92 },
  joystick: { x: 13, y: 78, scale: 0.92, opacity: 0.9 },
  fire: { x: 89, y: 77, scale: 0.98, opacity: 0.94 },
  ads: { x: 78, y: 60, scale: 0.92, opacity: 0.9 },
  jump: { x: 90, y: 59, scale: 0.92, opacity: 0.9 },
  gelo: { x: 76, y: 75, scale: 0.92, opacity: 0.94 },
  medkit: { x: 67, y: 75, scale: 0.88, opacity: 0.9 },
  reload: { x: 78, y: 88, scale: 0.88, opacity: 0.9 },
  crouch: { x: 69, y: 88, scale: 0.88, opacity: 0.9 },
  swapWeapon: { x: 67, y: 62, scale: 0.9, opacity: 0.92 },
  interact: { x: 82, y: 44, scale: 0.92, opacity: 0.95 },
  exitVehicle: { x: 88, y: 77, scale: 0.92, opacity: 0.94 },
};

export const MOBILE_HUD_PRESETS: { id: string; name: string; layout: MobileHudLayout }[] = [
  {
    id: 'default',
    name: 'Padrão Amplo',
    layout: DEFAULT_MOBILE_HUD_LAYOUT,
  },
  {
    id: 'claw3',
    name: 'Garra 3/4 Dedos',
    layout: {
      minimap: { x: 8, y: 12, scale: 0.85, opacity: 0.88 },
      callBar: { x: 22, y: 8, scale: 0.88, opacity: 0.88 },
      loadout: { x: 50, y: 92, scale: 0.9, opacity: 0.9 },
      joystick: { x: 13, y: 77, scale: 0.95, opacity: 0.9 },
      fire: { x: 13, y: 34, scale: 1.02, opacity: 0.94 },
      ads: { x: 87, y: 34, scale: 0.96, opacity: 0.92 },
      jump: { x: 90, y: 58, scale: 0.96, opacity: 0.9 },
      gelo: { x: 78, y: 65, scale: 0.96, opacity: 0.95 },
      medkit: { x: 69, y: 77, scale: 0.9, opacity: 0.9 },
      reload: { x: 89, y: 77, scale: 0.94, opacity: 0.9 },
      crouch: { x: 78, y: 81, scale: 0.92, opacity: 0.9 },
      swapWeapon: { x: 69, y: 64, scale: 0.9, opacity: 0.92 },
      interact: { x: 80, y: 47, scale: 0.92, opacity: 0.95 },
      exitVehicle: { x: 88, y: 77, scale: 0.94, opacity: 0.94 },
    },
  },
  {
    id: 'minimal',
    name: 'Tela Máxima',
    layout: {
      minimap: { x: 7, y: 11, scale: 0.72, opacity: 0.82 },
      callBar: { x: 7, y: 23, scale: 0.78, opacity: 0.82 },
      loadout: { x: 50, y: 93, scale: 0.78, opacity: 0.86 },
      joystick: { x: 11, y: 79, scale: 0.84, opacity: 0.8 },
      fire: { x: 90, y: 78, scale: 0.9, opacity: 0.88 },
      ads: { x: 81, y: 64, scale: 0.82, opacity: 0.82 },
      jump: { x: 91, y: 63, scale: 0.82, opacity: 0.82 },
      gelo: { x: 79, y: 78, scale: 0.84, opacity: 0.88 },
      medkit: { x: 72, y: 78, scale: 0.78, opacity: 0.82 },
      reload: { x: 81, y: 89, scale: 0.78, opacity: 0.82 },
      crouch: { x: 73, y: 89, scale: 0.78, opacity: 0.82 },
      swapWeapon: { x: 72, y: 66, scale: 0.82, opacity: 0.86 },
      interact: { x: 83, y: 49, scale: 0.85, opacity: 0.92 },
      exitVehicle: { x: 89, y: 78, scale: 0.86, opacity: 0.88 },
    },
  },
];

const MOBILE_HUD_STORAGE_KEY = 'apex_drop_br_mobile_hud_v2';

export function cloneMobileHudLayout(src: MobileHudLayout): MobileHudLayout {
  const out = {} as MobileHudLayout;
  (Object.keys(DEFAULT_MOBILE_HUD_LAYOUT) as MobileHudElementId[]).forEach((k) => {
    out[k] = { ...src[k] };
  });
  return out;
}

export function loadMobileHudLayout(): MobileHudLayout {
  try {
    const raw = localStorage.getItem(MOBILE_HUD_STORAGE_KEY);
    if (!raw) return cloneMobileHudLayout(DEFAULT_MOBILE_HUD_LAYOUT);
    const parsed = JSON.parse(raw) as Partial<MobileHudLayout>;
    const merged = cloneMobileHudLayout(DEFAULT_MOBILE_HUD_LAYOUT);
    (Object.keys(DEFAULT_MOBILE_HUD_LAYOUT) as MobileHudElementId[]).forEach((k) => {
      if (parsed[k]) {
        merged[k] = {
          x: Math.max(4, Math.min(96, Number(parsed[k]!.x) || merged[k].x)),
          y: Math.max(6, Math.min(95, Number(parsed[k]!.y) || merged[k].y)),
          scale: Math.max(0.55, Math.min(1.5, Number(parsed[k]!.scale) || merged[k].scale)),
          opacity: Math.max(0.3, Math.min(1.0, Number(parsed[k]!.opacity) || merged[k].opacity)),
        };
      }
    });
    return merged;
  } catch {
    return cloneMobileHudLayout(DEFAULT_MOBILE_HUD_LAYOUT);
  }
}

export function saveMobileHudLayout(layout: MobileHudLayout): void {
  try {
    localStorage.setItem(MOBILE_HUD_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota failures
  }
}
