// ショットリスト。n = コマ数（24fps）、skip = 撮る前に進める秒、until = この条件まで進める、
// cam = 映画用カメラ（k: 0→1 の進み, t: 秒）、css = 隠すもの、each = 毎コマ、blur = シャッターの分割数
import { cine } from './lib.mjs';

const NOUI = '#ui,#hud,#title,#intro,#muteBtn,#opening{opacity:0!important}';
const MAIN = '#debug,#caption,#commentary,#hint,#fever,#popups,#nanoni,#nanoniCombo,#countdown,#touch{display:none!important}';
const G = '__game';
const at = (s, x, y) => `${G}.path.toWorld(${s},${x},${y},${G}.player.position.clone()).toArray()`;
const VP = [1280, 536];
// 自動の画質調整を止める（仮想時間では意味がない）・AI ランナーの半透明を切る（SOLID）・主役に照明を足す（LIT）
const FIXQ = "__game.fx.setQuality=()=>{};if(__game.sections?.twists)__game.sections.twists.update=()=>{};";
const SOLID = 'G.ai.material.userData.uniforms.uNearFade.value=0;'.replace('G', '__game');
const LIT = (s, x, y, i = 30) => `if(!window.__key){window.__key=[__game.playerLight.clone(),__game.playerLight.clone()];window.__key.forEach(l=>__game.scene.add(l));}`
  + `window.__key[0].color.set(0xffe2c0);window.__key[0].intensity=${i};window.__key[0].distance=16;window.__key[0].position.set(...${at(s, x, y)});`
  + `window.__key[1].color.set(0x5fb8ff);window.__key[1].intensity=${i * 0.22};window.__key[1].distance=14;window.__key[1].position.set(...${at('__game.player.s-1.6', '__game.player.x+1.4', '2.6')});`;
// 主役の前にいる人をどける
const CLEAR = '{const A=__game.ai,P=__game.player;for(let i=0;i<A.n;i++)if(A.s[i]>P.s-1.2&&A.s[i]<P.s+40)A.s[i]-=60;}';
const main = (o) => ({ vp: VP, pre: FIXQ, ready: '!!window.__game?.last', css: MAIN, ...o, url: `/?mute&debug&${o.auto === false ? '' : 'auto&'}${o.q}` });
const M8 = '#devpanel,#nanoni,#combo,#announcer,#call,#stepfx{display:none!important}';
const m8 = (o) => ({ vp: VP, ready: "window.__nanoni?.state().phase==='race'", css: M8, url: `/800m/?autopilot=1&seed=5124&mute=1&quality=high&chaos=0&distance=${o.d ?? 0}`, ...o,
  pre: `(()=>{${(o.mods ?? []).map((m) => `__nanoni.modifiers.start('${m}',{intensity:1,duration:999});`).join('')}${o.pre ?? ''}})()` });
const TR = '#muteBtn,#nanoni,#commentary,#caption{display:none!important}';
const tr = (o) => ({ vp: VP, ready: '!!window.__tramp', css: TR, url: `/trampoline/?mute&auto&seed=3&${o.q}`, ...o });
const SO = '#muteBtn,#skipBtn,#toolBtn,#pins,#dev,#watchBtn{display:none!important}';
const so = (o) => ({ vp: VP, ready: '!!window.__soccer', css: SO, url: `/soccer/?mute&seed=3&quality=high&${o.q}`, ...o });
const BX = '#muteBtn,#skipBtn,#keys,#talk,#telop,#dev{display:none!important}';
const bx = (o) => ({ vp: VP, ready: '!!window.__boxing', css: BX, url: `/boxing/?mute&auto&seed=3&quality=high&${o.q}`, ...o });
const PV = '#muteBtn,#hints,#dev{display:none!important}';
const pv = (o) => ({ vp: VP, ready: '!!window.__pv', css: PV, url: `/polevault/?mute&quality=high&seed=7&${o.q}`, ...o });
const RW = '#muteBtn,#dev{display:none!important}';
const rw = (o) => ({ vp: VP, ready: '!!window.__rw', css: RW, url: `/racewalk/?mute&quality=high&seed=3&${o.q}`, ...o });

const HOLD = '__game.race.state==="countdown"&&(__game.race.countdown=2.0)';
const P_ = `const P=${G}.player;${SOLID}`;
export const SHOTS = [
  // ---- 第 1 幕: まじめなスポーツ映画
  main({ id: 'a_feet', q: 'mode=marathon', css: NOUI + MAIN, skip: 1.2, each: HOLD + ';' + CLEAR + LIT('__game.player.s+2', '__game.player.x+1.5', '1.6', 14), n: 60, cam: [`${G}.camera`, `${P_} return {p:${at(`P.s+L(1.7,1.25,k)`, 'P.x+L(1.2,0.8,k)', '0.2')}, l:${at('P.s', 'P.x', 'L(0.25,0.42,k)')}, fov:36, near:.05}`] }),
  main({ id: 'a_hero', q: 'mode=marathon', css: NOUI + MAIN, skip: 1.2, each: HOLD + ';' + CLEAR + LIT('__game.player.s+3', '__game.player.x-2', '2.4', 34), n: 60, cam: [`${G}.camera`, `${P_} return {p:${at('P.s+L(3.4,2.5,k)', 'P.x+L(-1.0,-.35,k)', 'L(.7,1.0,k)')}, l:${at('P.s', 'P.x', 'L(1.2,1.35,k)')}, fov:36}`] }),
  main({ id: 'a_crane', q: 'mode=marathon', css: NOUI + MAIN, skip: 1.2, each: HOLD, n: 72, cam: [`${G}.camera`, `${P_} const e=k*k*(3-2*k); return {p:${at('L(-44,-40,e)', '0', 'L(1.9,12,e)')}, l:${at('20', '0', 'L(2.2,-4,e)')}, fov:44}`] }),
  so({ id: 'a_soccer', q: '', css: NOUI + SO, skip: 3, n: 72, cam: ['__soccer.camera', 'const a=L(.5,.72,k); return {p:[Math.sin(a)*96,L(52,44,k),Math.cos(a)*78],l:[0,4,0],fov:62}'] }),
  bx({ id: 'a_boxing', q: 'start', css: NOUI + BX, skip: 1.6, n: 48 }),
  pv({ id: 'a_moon', q: 'start&t=171.4&aim=20.4,7.2,28&zoom=4.2&settle=1.5', css: NOUI + PV, skip: 0.45, speed: 0.5, n: 96 }),
  // ---- 42.195km
  main({ id: 'm_go', q: 'mode=marathon', css: MAIN.replace('#countdown,', ''), until: '__game.race.state==="running"', n: 60 }),
  main({ id: 'm_side', q: 'mode=marathon&warp=2.3', skip: 5.2, n: 48, blur: 1 }),
  main({ id: 'm_dog2', q: 'mode=marathon&warp=4.56', skip: 12.2, n: 60 }),
  main({ id: 'm_flip', q: 'mode=marathon&warp=12.05', skip: 7.2, n: 48 }),
  main({ id: 'm_sky', q: 'mode=marathon&warp=13.4', skip: 9.6, n: 48 }),
  main({ id: 'm_wire', q: 'mode=marathon&warp=4.44', skip: 6, n: 20 }),
  main({ id: 'm_cctv', q: 'mode=marathon&warp=10.4', skip: 7, n: 20 }),
  main({ id: 'm_side90', q: 'mode=marathon&warp=11.75', skip: 7.5, n: 20 }),
  main({ id: 'm_top', q: 'mode=marathon&warp=5.4', skip: 8, n: 20 }),
  main({ id: 'm_run', q: 'mode=marathon&warp=14.7', css: NOUI + MAIN, skip: 8, n: 60, speed: 0.5, each: CLEAR + LIT('__game.player.s+3', '__game.player.x+2', '2.4', 40), cam: [`${G}.camera`, `${P_} return {p:${at('P.s+L(3.2,2.5,k)', 'P.x+.9', '.8')}, l:${at('P.s', 'P.x', '1.3')}, fov:38}`] }),
  // ---- 1500m
  main({ id: 'f_start', q: 'mode=1500m', skip: 1.0, n: 48, each: HOLD, cam: [`${G}.camera`, `${P_} return {p:${at('P.s+L(5.5,4.5,k)', 'L(-7,-4.5,k)', 'L(.7,1.1,k)')}, l:${at('P.s', '1', '1.0')}, fov:46}`] }),
  main({ id: 'f_city', q: 'mode=1500m&warp=0.125', skip: 7, n: 48 }),
  main({ id: 'f_grav', q: 'mode=1500m&warp=0.83', skip: 6, n: 48 }),
  main({ id: 'f_half', q: 'mode=1500m&warp=0.72', until: '__game.freeze>0', n: 48 }),
  main({ id: 'f_mirror', q: 'mode=1500m&warp=0.92', skip: 7, n: 48 }),
  main({ id: 'f_all', q: 'mode=1500m&warp=1.385', skip: 4.5, n: 20 }),
  // ---- 800m
  m8({ id: 'e_norm', d: 0, skip: 1.2, n: 48 }),
  ...[['rpg', ['genreRPG']], ['fight', ['genreFighting']], ['giant', ['giantPlayer']], ['crowd', ['giantCrowd', 'fisheye']], ['twist', ['worldTwist', 'rainbow']], ['space', ['spaceStadium']], ['all', ['allRunners']], ['sea', ['sea', 'crowdVanish']], ['stick', ['stickmen', 'bigHeads']], ['split', ['split4']], ['ps1', ['ps1', 'giantCrowd']]].map(([k, mods]) => m8({ id: `e_${k}`, d: 280, mods, skip: 1.5, n: 36 })),
  // ---- トランポリン
  tr({ id: 't_norm', q: 'attempt=1', skip: 0.6, n: 30 }),
  tr({ id: 't_type', q: 'attempt=1', skip: 4.1, n: 60 }),
  tr({ id: 't_judge', q: 'attempt=1', skip: 12.8, n: 40 }),
  tr({ id: 't_roof', q: 'attempt=9', skip: 2.6, n: 60 }),
  tr({ id: 't_out', q: 'attempt=9', skip: 20.6, n: 72 }),
  tr({ id: 't_space', q: 'attempt=9', until: 'document.getElementById("zone").textContent.includes("SPACE")', max: 80, after: 1.5, n: 96,
    cam: ['__tramp.camera', 'const o=__tramp.athlete.pivot.getWorldPosition(__tramp.camera.position.clone()); const a=L(-.5,.35,k); return {p:[o.x+Math.sin(a)*5.2,o.y+1.5,o.z+Math.cos(a)*5.2],l:[o.x,o.y+.35,o.z],fov:46}'] }),
  // ---- サッカー
  so({ id: 's_wide', q: 'start', css: SO + '#opening,#big{opacity:0!important}', skip: 15.4, n: 48 }),
  so({ id: 's_ticket', q: 'start', skip: 19.6, n: 48 }),
  so({ id: 's_seek', q: 'auto&skip&findAt=100&warp=60', skip: 8, n: 60 }),
  so({ id: 's_found', q: 'auto&skip&findAt=100&warp=40', until: '__soccer.phase==="found"', max: 120, n: 60 }),
  so({ id: 's_block', q: 'auto&skip&findAt=100&warp=40', until: '__soccer.phase==="seated"', max: 160, after: 7, n: 72 }),
  // ---- ボクシング
  bx({ id: 'b_norm', q: 'skip', skip: 3.4, n: 48 }),
  ...['side', 'fps', 'rhythm', 'top', '8bit', 'qte', 'slow', 'cctv', 'phone', 'tele'].map((s) => bx({ id: `b_${s}`, q: `skip&nohappen&sys=${s}`, skip: 9, n: 40 })),
  bx({ id: 'b_multi', q: 'skip&round=4', skip: 60, n: 40 }),
  // ---- 棒高跳び
  pv({ id: 'p_run', q: 'auto&t=123', skip: 5.4, n: 72 }),
  pv({ id: 'p_mother', q: 'start&t=150&story=mother&role=mother&frame=0.4&settle=4', skip: 0.5, n: 48 }),
  pv({ id: 'p_jump', q: 'auto&t=125', skip: 7.5, n: 72 }),
  pv({ id: 'p_miracle', q: 'auto&t=150', until: '__pv.t>172.8', n: 72 }),
  // ---- 競歩
  rw({ id: 'r_norm', q: 'auto=flame&t=60', skip: 2, n: 60 }),
  rw({ id: 'r_fall', q: 'auto=flame&t=100', skip: 3, preShot: '{const S=__rw.session.sim;S.player.fall=0.001;S.stats.falls++;S.emit("fall",{});}', n: 48 }),
  rw({ id: 'r_count', q: 'auto=flame&t=90', until: 'document.getElementById("hBig").textContent.includes("同接")', max: 60, n: 60 }),
  rw({ id: 'r_last', q: 'auto=serious&cam=back&t=405', skip: 1, n: 48 }),
];
export { cine };

// 編集台本（edit.html）で使うコマ数だけに切りつめる
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('./edit.html', import.meta.url), 'utf8');
const src = html.slice(html.indexOf('const cut ='), html.indexOf('const NAMES'));
const CUTS = new Function(`const B=12;${src};return CUTS`)();
export const NEED = { m_go: 47 };
for (const c of CUTS) NEED[c.s] = Math.max(NEED[c.s] ?? 22, c.at + Math.round((c.e - c.b) * 12) + 1);
export const USED = SHOTS.filter((s) => NEED[s.id]).map((s) => ({ ...s, n: Math.min(s.n, NEED[s.id]) }));
for (const s of USED) if (s.n < NEED[s.id]) console.log('コマ不足', s.id, s.n, NEED[s.id]);
