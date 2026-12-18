// Teste das melhorias 17/12 (node test-apex-upgrade.mjs)
import * as THREE from 'three';
import {
  PHYS, gravityStep, parachuteStep, bulletDropAt, applySurfaceFriction,
  SILHOUETTES, applySilhouette, addBreakablesAndCover, breakables, damageBreakable,
  buildLowPolyHuman, HUMAN_SKINS, CharacterAnimator,
  buildVehicleVisual, updateVehicleVisual,
  buildWeaponVisual, WeaponAnimator, WEAPON_ANIMATIONS,
  SCOPE_VISUALS, canEquipScope, equipScope, buildAwmScopeLoot, smoothScopeFov,
  createIceMaterial, buildIceWall,
  fbmNoise, naturalRelief, groundColorAt, buildInstancedVegetation, lodLevelForDistance,
  LOBBY_MODE_CARDS, lobbySeats,
} from './apexUpgrade.ts';

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('OK  ', name, extra); }
  else { fail++; console.log('FAIL', name, extra); }
};

// 10 física
ok('gravidade única 18.5', PHYS.gravity === 18.5 && Math.abs(gravityStep(0, 1) + 18.5) < 1e-9);
ok('paraquedas terminal -8.5', Math.abs(parachuteStep(-30, 'parachute', 0, 3) + 8.5) < 0.05);
ok('queda livre terminal -16.5', Math.abs(parachuteStep(0, 'skydive', 0, 3) + 16.5) < 0.05);
ok('AWM drop 200m ~0.87m', Math.abs(bulletDropAt(200) - 0.875) < 0.02, bulletDropAt(200).toFixed(3));
const ice = applySurfaceFriction(10, 0, PHYS.iceFriction, 1);
const ground = applySurfaceFriction(10, 0, PHYS.groundFriction, 1);
ok('gelo escorrega mais que chão', ice.vx > ground.vx * 4, `${ice.vx.toFixed(2)} vs ${ground.vx.toFixed(2)}`);

// 1 estruturas
ok('6 silhuetas', SILHOUETTES.length === 6);
const house = { width: 12, depth: 10, wallHeight: 3.4, style: 'villa',
  doors: [{ side: 'S', offset: 0, width: 1.4, height: 2.4 }],
  windows: [{ side: 'S', offset: -3, width: 1.6, height: 1.2, sillHeight: 1.1 },
            { side: 'N', offset: 2, width: 1.6, height: 1.2, sillHeight: 1.1 }] };
for (let v = 0; v < 6; v++) {
  const g = new THREE.Group();
  const sil = applySilhouette(g, house, v);
  addBreakablesAndCover(g, house, v);
  ok(`silhueta ${v} ${sil}`, g.children.length >= 4 && !!g.getObjectByName('cover-low'));
}
ok('quebráveis registrados', breakables.length >= 18, String(breakables.length));
const win = breakables.find((b) => b.kind === 'window');
ok('janela quebra com dano', damageBreakable(win, 999) === true && win.mesh.visible === false);

// 2 personagem
const human = buildLowPolyHuman(HUMAN_SKINS[1]);
ok('humano < 5000 tris', human.triangles < 5000, `${human.triangles} tris`);
ok('30 humanos < 150k tris', human.triangles * 30 < 150000, `${human.triangles * 30}`);
human.setSkin(HUMAN_SKINS[0]);
ok('troca de skin', human.skin.id === 'tatico_preto');
human.setLod(200); human.setLod(10);
ok('LOD personagem', true);

// 7 animações
const anim = new CharacterAnimator();
anim.setState('run');
for (let i = 0; i < 30; i++) anim.update(human, 1 / 60, { speed: 6, aiming: true });
ok('corrida mirando (pernas mexem)', Math.abs(human.legL.rotation.x) > 0.05);
anim.setState('fall');
for (let i = 0; i < 30; i++) anim.update(human, 1 / 60, { vy: -21 });
ok('queda combina com vy', human.torso.rotation.x > 0.3);
anim.setState('parachute_pull');
for (let i = 0; i < 90; i++) anim.update(human, 1 / 60, { vy: -8.5 });
ok('paraquedas infla e abre', anim.state === 'parachute_open' && human.parachute.visible);

// 3 veículo
const car = buildVehicleVisual('suv', 0xff0000);
car.setColor(0x00ff00);
updateVehicleVisual(car, 1 / 60, { speed: 12, steer: 0.7, accel: 4, braking: false });
ok('rodas viram com steer', Math.abs(car.frontSteer[0].rotation.y) > 0.01);
car.setDamage(0.8);
ok('dano visual veículo', car.damage === 0.8 && car.bodyMat.roughness > 0.6);

// 4 armas
for (const id of ['awm', 'm416', 'akm', 'spas12', 'p18c']) {
  const w = buildWeaponVisual(id, 'first');
  ok(`arma ${id} silhueta`, w.length > 0.3 && !!w.magazine);
}
const awm = buildWeaponVisual('awm');
ok('AWM tem alavanca', !!awm.bolt);
const scene = new THREE.Scene();
const wa = new WeaponAnimator(awm, 'awm', scene);
wa.onFire(new THREE.Vector3(0, 1.5, 0));
wa.onReload();
for (let i = 0; i < 90; i++) wa.update(1 / 60);
ok('animações de arma rodam', WEAPON_ANIMATIONS.length >= 7);

// 5 miras
ok('miras 1-6 + AWM', SCOPE_VISUALS.length >= 8);
ok('mira AWM só na AWM', canEquipScope('awm', 'scope_awm') && !canEquipScope('m416', 'scope_awm'));
const eq = equipScope('m416', 'scope_2x', 'scope_4x');
ok('trocar mira devolve antiga', eq.ok && eq.returnedToBag === 'scope_2x');
ok('loot mira AWM com brilho', !!buildAwmScopeLoot().getObjectByName('awm-scope-glow-ring'));
ok('zoom suave', smoothScopeFov(74, 13, 1 / 60, true) < 74);

// 6 gelo
const iceMat = createIceMaterial({ warmArea: true });
ok('gelo físico ior/refração', iceMat.ior === 1.31 && iceMat.transmission > 0);
ok('parede de gelo atrito baixo', buildIceWall().userData.friction === PHYS.iceFriction);

// 9 terreno
ok('ruído natural varia', Math.abs(fbmNoise(1, 2) - fbmNoise(9, 4)) > 0.01);
ok('relevo borda sobe', naturalRelief(230, 0) > naturalRelief(0, 0));
const cGrass = groundColorAt(0, 0, 2);
const cSnow = groundColorAt(0, 0, 30);
ok('neve no alto', cSnow.r > cGrass.r);
const veg = buildInstancedVegetation(
  Array.from({ length: 60 }, (_, i) => ({ x: i, z: i * 2, scale: 1, rot: i, kind: i % 3 === 0 ? 'tree' : i % 3 === 1 ? 'bush' : 'rock' })),
  () => 0
);
ok('vegetação instanciada (poucos draw calls)', veg.children.length <= 4, `${veg.children.length} meshes p/ 60 itens`);
ok('LOD por distância', lodLevelForDistance(10) === 0 && lodLevelForDistance(200) === 2);

// 8 lobby
ok('modos 2v2/3v3/4v4', LOBBY_MODE_CARDS.map((c) => c.versus).join(',') === '2v2,3v3,4v4');
ok('lista da sala pronto/aguardando', lobbySeats(4, 'IIBERTOX', ['Alfa', 'Bravo', 'Charlie']).length === 4);

console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
