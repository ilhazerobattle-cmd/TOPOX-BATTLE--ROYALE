# TOPOX — Melhorias 17/12

Ordem pedida: estruturas, personagem, carros, armas, miras, gelo,
animações, lobby, terreno e física. A partida e o lobby **não foram
quebrados**: build de produção passa, servidor sobe (`/health` = ok),
lobby abre com o personagem no centro e 44 testes automáticos passam
(`node test-apex-upgrade.mjs`). FPS/toque/visual finais só no Moto G9.

Marca para conferir: os cartões de modo **Solo / 2v2 / 3v3 / 4v4** na
Sala de Espera e as casas com silhuetas diferentes no mapa.

---

## O que mudou em cada arquivo

### `apexUpgrade.ts` (NOVO — sistemas novos)
Concentra os 10 sistemas em funções testáveis; os outros arquivos só
chamam os ganchos.

1. **Estruturas** — `SILHOUETTES` com 6 variações (casa com varanda e
   dormer; prédio com platibanda e caixa d'água; galpão de telhado em
   arco; torre de vigia no canto; casa em L com anexo; prédio com
   escada externa e marquise). `wearTexture()` gera desgaste em canvas
   256² reusado: tinta descascando, tijolo aparente e concreto rachado.
   `addBreakablesAndCover()` cria porta (70 HP) e até 3 janelas de
   vidro (24 HP) quebráveis por casa, com cor distinta da parede, e
   pontos de cobertura claros: 4 muros baixos de 1,05 m (agachar atrás)
   + 2 paredes altas de 2,2 m em **InstancedMesh** (2 draw calls/casa).
2. **Personagem** — `buildLowPolyHuman()`: proporções humanas (~1,78 m),
   **2.002 triângulos** (orçamento era ~5 mil; 30 personagens ≈ 60 mil
   tris), rig com ombro/cotovelo/quadril/joelho, mochila, colete com
   bolsos, capacete com viseira e antena, 5 skins saturadas estilo
   Free Fire trocáveis (`setSkin`), contorno de luz rim/fresnel
   (`rimMaterial`) e LOD por distância (`setLod`).
3. **Veículos** — `buildVehicleVisual()`: **um modelo só** com
   geometrias em cache compartilhadas e variação de cor; carroceria com
   reflexo (metalness/envMap), vidros, faróis e lanternas (freio
   acende), sombra de contato + dinâmica. `updateVehicleVisual()` gira
   as rodas pela velocidade, vira as dianteiras pelo steer (menos em
   alta velocidade) e inclina a carroceria ao acelerar/frear/curvar
   (suspensão simples). `setDamage()` amassa (afunda/inclina, perde
   brilho) e quebra o vidro (opaco/esbranquiçado).
4. **Armas** — `buildWeaponVisual(id, 'first'|'third')` para AWM,
   M416, AKM, Vector, SPAS-12 e P18C, cada uma com silhueta própria
   (cano longo + bipé da AWM, carregador curvo da AKM, tubo+pump da
   espingarda, faixa colorida). `WeaponAnimator`: recuo, troca de
   carregador, **alavanca da AWM** girando/puxando após o tiro, brilho
   no cano, fumaça leve e cartucho caindo com a gravidade do jogo.
   Perfis de som/impacto por arma em `WEAPON_SOUND_PROFILES`.
5. **Miras** — `SCOPE_VISUALS` (1x, red dot, 2x, 3x, 4x, 5x, 6x,
   térmica e AWM) com retícula própria (ponto, cruz, círculo,
   mil-dot, AWM com marcas 100m/200m) desenhada por `drawReticle()`.
   `smoothScopeFov()` faz o zoom suave sem tremida. `canEquipScope()` /
   `equipScope()`: mira AWM só na AWM, pistola só 1x/red dot, trocar
   devolve a mira antiga para a mochila. `buildAwmScopeLoot()` é a
   mira AWM coletável com anel e feixe de brilho.
6. **Gelo** — `createIceMaterial()`: material físico translúcido com
   reflexo especular (clearcoat), refração leve (`transmission`,
   `ior = 1.31` do gelo), textura de rachaduras gerada por ruído e
   derretimento nas bordas em área quente (alfa cai nas bordas do UV).
   `buildIceWall()` monta a parede com cristais na base;
   `spawnIceBurst()` solta neve/cristais ao pisar/quebrar. O gelo
   continua bloqueando tiro (servidor) e escorregando
   (`PHYS.iceFriction = 0.08`).
7. **Animações** — `CharacterAnimator`: estados idle, run, jump, fall,
   crouch, reload, hurt, death, parachute_pull e parachute_open, com
   **blend de 0,20 s** e tabela de transições. A queda usa o `vy` real
   da física (mais rápido = braços/pernas mais abertos), o paraquedas
   puxa a corda e o tecido infla antes de abrir, e mirar/recarregar é
   camada superior: **não trava a corrida**.
8. **Lobby (dados)** — `LOBBY_MODE_CARDS` (2v2/3v3/4v4) e
   `lobbySeats()` (pronto/aguardando). A interface está em
   `LobbyModes.tsx`.
9. **Terreno** — ruído natural fbm (`valueNoise`/`fbmNoise`),
   `naturalRelief()` (colinas/vales + borda que sobe), `groundColorAt()`
   com transição suave grama→terra→areia→neve, `roadBlendColor()` para
   a borda do asfalto, `buildInstancedVegetation()` (árvores/arbustos/
   pedras em 3–4 InstancedMesh), `lodLevelForDistance()` e `edgeFog()`
   (névoa nas bordas escondendo o limite do mapa).
10. **Física** — `PHYS` com valores únicos, `gravityStep()`,
    `parachuteStep()` (terminal + arrasto + direção ajustável),
    `bulletDropAt()` (balística da AWM), `inertiaStep()`,
    `applySurfaceFriction()` e `resolveCircleAabb()`.

### `structures.ts`
`createModularBuilding()` chama `applySilhouette()` antes do merge
estático (silhueta + desgaste entram no merge, sem draw call extra) e
`addBreakablesAndCover()` depois do merge (porta/janelas individuais
para quebrarem, cobertura instanciada). Se algo falhar, a casa fica
como antes (try/catch) — nunca quebra o mapa.

### `models.ts`
- Personagem procedural: roupa saturada estilo Free Fire + contorno de
  luz (rim) na roupa, colete e capacete.
- Arma procedural: faixa colorida de silhueta, carregador nomeado
  (`magazine`, p/ animação), alavanca animável na AWM e pump visível
  na SPAS-12.
- Loot da mira AWM usa o modelo novo com brilho.
- Barricada de gelo usa o material físico novo (translúcido, reflexo,
  refração, rachaduras), mantendo a textura/skin de cada gelo.
- Veículo sem GLB usa o modelo único novo (cor por tipo), com barra de
  vida e sombra de contato; o GLB Kenney continua tendo prioridade.

### `engine.ts`
- Física do jogador/objetos/partículas usa a gravidade única
  (`gravityStep`), paraquedas usa `parachuteStep` (terminal/arrasto) e
  o pulo usa `PHYS.jumpSpeed`.
- Tiro testa portas/janelas quebráveis no caminho
  (`hitBreakableAlongShot`) e solta neve/cristais ao bater no gelo.
- Veículo mostra dano visual (amassado/vidro) e luz de freio conforme
  o HP/aceleração do servidor.
- Zoom da mira com `smoothScopeFov` (transição suave, sem tremida);
  mira equipada já aparecia no HUD/overlay e continua.
- Terreno da Ilha Aurora com cor por splat suave (grama/terra/areia/
  neve) e ruído fbm; LOD de personagem longe desliga sombra de
  contato/nome.

### `LobbyModes.tsx` (NOVO) + `LobbyOverlay.tsx`
Cartões grandes **Solo / 2v2 / 3v3 / 4v4** (mín. 76 px de altura,
fáceis de tocar), com cor por modo e transição suave. **Não altera a
lógica de entrada**: chama o mesmo `onTeamModeChange`
(duo/trio/squad). Personagem em destaque no centro, lista da sala com
PRONTO/A ESPERAR e botão de pronto continuam como estavam.

### `ScopeOverlay.tsx`
Retícula em círculo nas miras 2x/AWM e marcas de queda **100m/200m**
na mira AWM, combinando com a balística nova.

### `server.js`
- `PHYS` espelhado do cliente (gravidade 18,5; terminais de queda;
  atrito do gelo; velocidade da AWM).
- Bots caem com as velocidades terminais nomeadas; granada usa a mesma
  gravidade do personagem (antes 9,8, agora 18,5 — arco mais curto e
  consistente).
- **Balística da AWM**: o projétil cai em longa distância
  (`drop = 0,5 · g · (distância/650)²`; ~0,22 m a 100 m, ~0,87 m a
  200 m). Mire acima do alvo longe usando as marcas da mira.
- Gelo continua bloqueando tiro e tirando HP da barricada.

### `test-apex-upgrade.mjs` (NOVO)
44 testes automáticos dos 10 sistemas. Rodar: `node test-apex-upgrade.mjs`.

---

## Valores de física (como ajustar)
Em `apexUpgrade.ts > PHYS` e espelhado em `server.js > PHYS`:
gravidade **18,5 m/s²**; água com empuxo (×0,42); pulo 6,8 m/s;
queda livre terminal −16,5 m/s (mergulho −21); paraquedas terminal
−8,5 m/s; arrasto do paraquedas λ=5,5; atrito do gelo **0,08** (chão
0,85); AWM 650 m/s. Para deixar o gelo mais escorregadio, baixe
`iceFriction`; para a AWM cair menos, suba `awmMuzzleVelocity`.

## Impacto de performance
- Estruturas: silhueta/desgaste entram no merge existente (0 draw call
  extra); cobertura +2 draw calls/casa; quebráveis +3 meshes/casa.
- Personagem novo: 2.002 tris; 30 na tela ≈ 60 mil tris. Rim é um
  fresnel barato no fragmento, sem passe extra.
- Veículo: geometrias em cache compartilhadas entre todos os carros;
  só a cor muda.
- Armas/miras: flash/fumaça/cartucho em pool fixo (máx. 24 partículas
  por arma), sem alocação por frame.
- Gelo: `transmission` leve (0,22 na barricada) + clearcoat; em
  aparelho fraco o custo é o do material físico já usado no jogo.
- Terreno/LOD: vegetação instanciada (60 itens = 4 meshes no teste);
  LOD 0 (0–70 m) tudo, LOD 1 (70–160 m) sem detalhe/sombra (~45% do
  custo), LOD 2 (160 m+) só silhueta (~15%).
- Bundle: +~15 KB gzip no JS final.

## Critério de aceite (testar no Moto G9)
1. Estruturas: andar pelo mapa e ver pelo menos 6 silhuetas
   diferentes, desgaste nas paredes, atirar numa janela/porta e ela
   rachar/quebrar, agachar atrás de muro baixo e ficar coberto.
2. Personagem: roupa saturada com contorno de luz, mochila/colete/
   capacete visíveis, 30 jogadores sem travar.
3. Carros: rodas giram/viram, carroceria inclina em curva/freada,
   bater amassa e quebra o vidro, faróis/lanternas visíveis.
4. Armas: reconhecer AWM/rifle/pistola/espingarda de longe, recuo ao
   atirar, recarregar troca o carregador, AWM puxa a alavanca.
5. Miras: equipar 1x–6x e AWM, cada retícula diferente, zoom suave,
   mira AWM brilhando no chão da estrutura e nome no HUD.
6. Gelo: translúcido com rachadura e reflexo, neve ao quebrar,
   continua bloqueando tiro e escorregando ao pisar.
7. Animações: correr/pular/cair/agachar/recarregar/dano/morte sem
   tranco; paraquedas puxa a corda e infla; atirar correndo não trava.
8. Lobby: cartões Solo/2v2/3v3/4v4 grandes, personagem no centro,
   lista pronto/aguardando, entrar na partida igual a antes.
9. Terreno: colinas/vales, grama/terra/asfalto/neve com transição
   suave, árvores/pedras sem travar, névoa escondendo a borda.
10. Física: queda controlada de paraquedas, AWM caindo em tiro longo,
    gelo escorregadio, colisão com casas/terreno/água igual a antes.

## Como subir
Substitua os arquivos alterados um por um no GitHub (lista na entrega)
ou suba o ZIP completo. Depois faça **1 Manual Deploy** no Render se
o deploy automático não pegar. Não precisa apagar nada.
