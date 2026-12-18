export type LobbyMusicVibe =
  | 'trap_tatico'
  | 'synthwave_cyber'
  | 'orquestral_epico'
  | 'phonk_br';

export type LobbySynthTone =
  | 'cyber_saw'
  | 'warm_pad'
  | 'tactical_pluck'
  | 'dark_brass';

export interface AiLobbyTrack {
  id: string;
  title: string;
  vibe: LobbyMusicVibe;
  styleLabel: string;
  moodDescription: string;
  bpm: number;
  rootMidi: number;
  scale: number[];
  chordRoots: number[];
  bassSteps: number[];
  leadSteps: number[];
  arpSteps: number[];
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
  synthTone: LobbySynthTone;
  generatedByAi: boolean;
  createdAt: number;
}

export const LOBBY_MUSIC_VIBES: {
  id: LobbyMusicVibe;
  label: string;
  hint: string;
}[] = [
  {
    id: 'trap_tatico',
    label: 'Trap Tático',
    hint: '808 pesado, hi-hats rápidos e sintetizador sombrio de Battle Royale',
  },
  {
    id: 'synthwave_cyber',
    label: 'Synthwave Cyber',
    hint: 'Arpejos neon futuristas, baixo pulsante e atmosfera Ruptura',
  },
  {
    id: 'orquestral_epico',
    label: 'Épico Tático',
    hint: 'Acordes heroicos cinematográficos com bateria eletrônica marcante',
  },
  {
    id: 'phonk_br',
    label: 'Phonk Drift BR',
    hint: 'Sub-bass agressivo, cowbell/lead metálico e batida energética',
  },
];

export const DEFAULT_LOBBY_TRACK: AiLobbyTrack = {
  id: 'default_apex_theme',
  title: 'Zona de Ruptura',
  vibe: 'trap_tatico',
  styleLabel: 'Trap Tático Eletrônico',
  moodDescription: 'Tema eletrônico padrão do lobby enquanto você prepara o esquadrão.',
  bpm: 116,
  rootMidi: 45, // A2
  scale: [0, 2, 3, 5, 7, 8, 10], // Natural Minor
  chordRoots: [0, 5, 3, 4], // i - VI - iv - v
  bassSteps: [0, -1, 0, -1, -1, 0, 7, -1, 5, -1, 5, -1, 3, -1, 4, -1],
  leadSteps: [7, -1, 9, 7, -1, 5, 4, -1, 7, -1, 10, 9, -1, 7, 5, 4],
  arpSteps: [0, 2, 4, 2, 0, 2, 4, 5, 0, 2, 4, 2, 0, 4, 2, 1],
  kickSteps: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0],
  snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
  hatSteps: [2, 1, 1, 1, 2, 1, 2, 1, 2, 1, 1, 2, 2, 1, 2, 1],
  synthTone: 'tactical_pluck',
  generatedByAi: false,
  createdAt: 0,
};
