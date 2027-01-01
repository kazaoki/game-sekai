// ゲーム全体の進行と画面
import * as THREE from '../vendor/three.module.js';
import { planetInfo, wrapDelta, EARTH_GOAL } from './planet.js';
import { planetSpecies, RARITY, TEMPER, FEEDS, needOf, hintText, zoneText } from './species.js';
import { World, Portrait, HALF_DAY, VIEW, BOARD_SLOTS } from './world.js';
import { FOLLOWERS } from './life.js';
import { Player, EYE } from './player.js';
import * as store from './store.js';
import { Sound } from './audio.js';
import { RECIPES } from './dishes.js';
import { Hand, cameraModel, meatModel, boneModel, leatherModel, powderModel, flagItemModel, spiceModel, honeyModel, saltModel, iceModel, chiliModel, sugarModel, truffleModel, sashimiModel, gutsModel, leafModel, fruitModel, seedModel, flowerModel } from './hand.js';
import { MiniMap, markColor, FOG } from './minimap.js';
import { hsl } from './boxes.js';
import { Touch } from './touch.js';
import { Pad } from './gamepad.js';

const VERSION = 3;       // 生成方法を変えたら上げる
const PHOTO_RANGE = 20, WATER_RANGE = 11; // 水中のものは近づかないと写らない
const ALBUM = 16;        // 地球で撮った写真を残しておく枚数
const SAVE_EVERY = 15;   // 自動保存の間隔（秒）
const HINT_TIME = 180; // ヒント花火の印が見えている時間（秒）
const FIRE_RISE = 1.4, FIRE_END = 6.2; // 花火が開くまでと、消えるまでの時間（秒）
const SPEAR = 4.4, SWORD = 3.5; // 武器の届く距離
const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const show = (id, on = true) => { $(id).hidden = !on; };

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
} catch {
  $('title').innerHTML = '<h1>セカイヲユタカニ</h1><p>このブラウザでは3D表示（WebGL）が使えません。設定でハードウェア アクセラレーションを有効にしてください。</p>';
  throw new Error('WebGL unavailable');
}
renderer.shadowMap.enabled = true;
const camera = new THREE.PerspectiveCamera(72, 1, .08, 400);
camera.rotation.order = 'YXZ';
const portrait = new Portrait(), hand = new Hand(camera), map = new MiniMap($('map'));
const sound = new Sound();

let mode = 'title';      // title / story / play / pause / book / bag / travel / cut / fire
let save = null, finds = new Map(), shots = [], world = null, player = null;
let aimHeld = false, aimToggle = false, frame = { w: 0, h: 0 }, busy = false, bookPlanet = 1, bookPick = 0;
const keys = new Set();
let touch = false;       // 指で遊んでいるか
// 画質。数字が大きいほど軽い
const QUALITY = [{ dpr: 2, r: 94, shadow: 2048 }, { dpr: 1.25, r: 78, shadow: 1024 }, { dpr: 1, r: 60, shadow: 0 }];
let quality = 0;
let heard = null;
let promptText = null, hintNote = null; // 表示中の文。変わったときだけ書きかえる

// ---- 進行状況 ----
const infoCache = new Map();
function planetOf(i) {
  const key = `${save.seed}:${i}`;
  if (!infoCache.has(key)) { const info = planetInfo(save.seed, i); info.keepSea = save.keepSea.includes(i); infoCache.set(key, { info, species: i ? planetSpecies(info) : [] }); }
  return infoCache.get(key);
}
const found = (p, s) => finds.get(`${p}:${s}`);
const totalOf = p => planetOf(p).species.length, goalOf = p => needOf(planetOf(p).species);
const countOf = p => planetOf(p).species.filter(d => found(p, d.i)).length;
const cleared = p => countOf(p) >= goalOf(p);
const stageNow = () => { let n = 0; for (let p = 1; p <= save.visited; p++) if (cleared(p)) n++; return Math.min(EARTH_GOAL, n); };
let saveFailed = false;
async function persist() {
  try {
    await store.putSave(save);
    saveFailed = false;
    return true;
  } catch {
    if (!saveFailed) toast('保存できませんでした', 'ブラウザの空き容量を確認してください');
    saveFailed = true;
    return false;
  }
}

// ---- 自動保存 ----
// 撮影と星の移動はその場で保存する。ここでは今いる場所と向きを保存する
let saveTimer = 0;
async function autosave() {
  saveTimer = 0;
  if (busy || !save.started || !['play', 'pause', 'book', 'bag', 'give', 'cook', 'board', 'travel'].includes(mode)) return;
  const r = v => Math.round(v * 100) / 100, p = player;
  const pos = { planet: save.current, x: r(p.x), y: r(p.y), z: r(p.z), yaw: r(p.yaw), pitch: r(p.pitch) };
  if (JSON.stringify(pos) === JSON.stringify(save.pos)) return;
  save.pos = pos;
  if (await persist()) { $('saved').classList.remove('on'); void $('saved').offsetWidth; $('saved').classList.add('on'); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) touch && mode === 'play' ? pause() : autosave(); sound.sleep(document.hidden); });
addEventListener('pagehide', autosave);

function loadWorld(index) {
  world?.dispose();
  const { info, species } = planetOf(index), stage = index ? 0 : stageNow(), guests = [];
  if (!index) for (let p = 1, n = 0; p <= save.visited && n < EARTH_GOAL; p++) {
    if (!cleared(p)) continue;
    n++;
    const own = planetOf(p).species.filter(d => found(p, d.i)).map(d => ({ ...d, from: p })); // from：ふるさとの星
    for (const zone of ['land', 'sky', 'water', 'cave']) guests.push(...own.filter(d => d.animal && d.zone === zone).slice(0, 1));
    guests.push(...own.filter(d => !d.animal).slice(0, 2));
  }
  world = new World(info, species, stage, guests);
  player = new Player(world.terrain);
  if (save.pos?.planet === index) player.restore(save.pos);
  world.scene.add(camera); // 手に持つものを一緒に描くため
  world.prepare(player.x, player.z);
  findView();
  world.setFlags(flagsHere());
  world.setDishes(save.dishes);
  world.setBoard(posters());
  world.setPickups([...world.terrain.powders, ...world.terrain.drops].filter(p => !(save.picked[index] || []).includes(p.id)));
  world.life.onFriend = befriend;
  map.setWorld(world);
  // 星では、見たことのある場所だけ地図が明るくなる。地球はよく知っているので、はじめから明るい
  if (index) save.seen[index] ??= { land: new Uint8Array(FOG * FOG), cave: new Uint8Array(FOG * FOG) };
  map.setFog(save.seen[index] || null);
  if (!index) save.held = 'camera';
  heard = null;
  sound.play(index ? info.biome : stage >= 3 ? 'revive' : 'ruin', info.seed);
  updateHud();
}

// ---- 表示 ----
function toast(title, note = '', img = '') {
  const d = document.createElement('div');
  d.className = 'toast';
  d.innerHTML = `${img ? `<img src="${img}" alt="">` : ''}<div>${note ? `<small>${esc(note)}</small>` : ''}<b>${esc(title)}</b></div>`;
  $('toasts').append(d);
  while ($('toasts').children.length > (touch && innerHeight < 500 ? 3 : 4)) $('toasts').firstChild.remove();
  setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 400); }, 4200);
}

function updateHud() {
  const i = save.current, { info } = planetOf(i);
  $('planet').textContent = i ? `${info.name}　${info.label}` : '地球';
  const value = i ? countOf(i) / totalOf(i) : stageNow() / EARTH_GOAL;
  $('meter').firstElementChild.style.width = `calc((100% - 4px) * ${value})`;
  $('meter').lastElementChild.hidden = !i;
  $('count').textContent = i ? `図鑑 ${countOf(i)} / ${totalOf(i)}` : `再生 ${stageNow()} / ${EARTH_GOAL}`;
}

function story(lines) {
  mode = 'story';
  show('hud', false); show('story');
  return new Promise(done => {
    let i = 0;
    const p = $('story').firstElementChild;
    p.textContent = lines[0];
    $('story').onclick = () => { if (++i < lines.length) p.textContent = lines[i]; else { $('story').onclick = null; show('story', false); done(); } };
  });
}

const fade = async clear => { $('fade').classList.toggle('clear', clear); await wait(620); };

function play(lock = true) {
  endDrag(); saveTitles();
  for (const id of ['title', 'story', 'pause', 'travel', 'book', 'bag', 'give', 'cook', 'board']) show(id, false);
  show('hud');
  mode = 'play';
  sound.quiet(false);
  if (lock) lockPointer();
}
// マウスをつかめなくても探検には戻る。Esc で戻るときなど、ブラウザがマウスをつかませてくれないことがあるので、
// ひとやすみには戻さず、クリックを待つ（クリックでつかみ直す）
function lockPointer() {
  if (touch || pad) return;
  const fail = () => { if (mode === 'play' && !document.pointerLockElement) show('relock'); };
  try { $('view').requestPointerLock()?.catch?.(fail); } catch { fail(); }
}
// Esc を1回押すと、ブラウザがマウスを放す知らせと、キーの知らせが別々に、順不同で届く。
// ・放された知らせでひとやすみを出したあとに、同じ1回のキーが届いたら無視する（lostAt）
// ・Esc で戻るときは、キーを離してからつかむ。押しているうちにつかむと、その Esc でまた放される（lockOnUp）
// ・自分で放したときは、放された知らせが遅れて届いても、ひとやすみにしない（letGo）
let lostAt = -1e9, lockOnUp = false, letGo = false;
function unlockPointer() {
  if (document.pointerLockElement) { letGo = true; document.exitPointerLock(); }
}
function onLockChange() {
  if (document.pointerLockElement) {
    show('relock', false);
    if (!['play', 'cut', 'fire'].includes(mode)) unlockPointer(); // つかむ前に別の画面を開いていた
    return;
  }
  const mine = letGo;
  letGo = false;
  if (!mine) lostAt = performance.now();
  if (mode !== 'play' || touch || pad) return;
  if (mine) lockPointer(); else pause(); // 自分で放してすぐ探検に戻っていたら、つかみ直す
}
function release() {
  lockOnUp = false;
  if (fireAsk > 0) askFire(false);
  keys.clear(); aimHeld = aimToggle = false;
  show('relock', false);
  fingers.clear(); closeCard();
  unlockPointer();
}
function pause() { mode = 'pause'; release(); show('pause'); drawSound(); sound.quiet(true); autosave(); }

// ---- ロケット ----
let cut = null, viewYaw = 0, skipTrip = false; // skipTrip：この旅の残りの演出を飛ばす
// ロケットのまわりで、いちばん見晴らしのよい方角を選ぶ
function findView() {
  const r = world.terrain.rocket, high = (a, d) => world.terrain.height(r.x + Math.sin(a) * d, r.z + Math.cos(a) * d);
  let low = Infinity;
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; let top = 0; for (let d = 3; d <= 24; d++) for (const s of [-.12, 0, .12]) top = Math.max(top, high(a + s, d)); if (top < low) { low = top; viewYaw = a; } }
}
function watchRocket(dist, up) {
  const r = world.terrain.rocket, x = r.x + Math.sin(viewYaw) * dist, z = r.z + Math.cos(viewYaw) * dist;
  camera.position.set(x, Math.max(r.y + up, world.terrain.height(x, z) + 1.8), z);
}
function flight(up) {
  mode = 'cut'; release();
  show('hud', false);
  $('toasts').replaceChildren();
  sound.quiet(true);
  if (!skipTrip) sound.fx(up ? 'launch' : 'arrive');
  show('skip', !skipTrip);
  const len = up ? 5.6 : 4.3;
  return new Promise(done => { cut = { up, t: skipTrip ? len : 0, len, done: () => { show('skip', false); done(); } }; });
}
// 離陸と着陸の演出を飛ばす。離陸で飛ばしたら、着陸も飛ばす
function skipCut() {
  if (mode !== 'cut' || skipTrip) return;
  skipTrip = true;
  if (cut) cut.t = cut.len;
  sound.hush();
  show('skip', false);
}
$('skip').onclick = skipCut;

async function travel(index) {
  if (busy) return;
  busy = true;
  skipTrip = false;
  show('travel', false);
  await flight(true);
  await fade(false);
  save.current = index;
  save.pos = null;
  if (save.hint) save.hint.points = [];
  save.visited = Math.max(save.visited, index);
  await persist();
  loadWorld(index);
  const landing = flight(false);
  await fade(true);
  await landing;
  busy = false;
  const stage = stageNow();
  if (!index && stage >= EARTH_GOAL && !save.ended) {
    save.ended = true; save.seenStage = stage; persist();
    await story(['地球に、風のにおいが戻ってきた。', '遠い星々から送られた生き物や植物が、\nこの大地に根づいている。', 'うつむいていたヒトたちが、\n笑いながら駆けまわっている。', 'あなたのカメラが、世界を豊かにした。', '星は、まだ数えきれないほどある。\n\nロケットは、いつでも飛びたてる。']);
  } else if (!index && stage > (save.seenStage || 0)) {
    save.seenStage = stage; persist();
    toast('緑が戻り、ヒトも元気になってきた', `再生 ${stage} / ${EARTH_GOAL}`);
  } else if (index) toast(planetOf(index).info.name, countOf(index) ? 'もう一度おとずれた' : '新しい星に着陸した');
  play();
}

function openTravel() {
  mode = 'travel'; release(); autosave(); sound.fx('open');
  const rows = [], next = save.visited + 1, open = save.visited === 0 || cleared(save.visited);
  rows.push(`<li><button class="next" data-go="${next}" ${open ? '' : 'disabled'}><span>まだ見ぬ星へ</span><span>${open ? '出発できる' : `${esc(planetOf(save.visited).info.name)}であと${goalOf(save.visited) - countOf(save.visited)}種`}</span></button></li>`);
  for (let i = save.visited; i >= 0; i--) {
    const { info } = planetOf(i), here = i === save.current;
    rows.push(`<li><button data-go="${i}" ${here ? 'disabled' : ''}><span>${esc(info.name)}${i ? `　${info.label}` : ''}</span><span>${here ? '今いる星' : i ? `${countOf(i)} / ${totalOf(i)}` : `再生 ${stageNow()} / ${EARTH_GOAL}`}</span></button></li>`);
  }
  $('places').innerHTML = rows.join('');
  show('travel');
}
$('places').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) travel(+b.dataset.go); };
$('travel-close').onclick = play;

// ---- 持ち替えと武器 ----
const armed = () => save.held === 'weapon';
const holding = () => !armed() ? 'camera' : player.wet ? 'spear' : 'sword';
const HELD = { camera: '転送カメラ', sword: '剣', spear: 'ヤリ' };
const ITEMS = {
  meat: { name: '肉', make: meatModel, text: '陸や空の生き物をたおすと手に入ることがある。ずっしりと重い。狩りをする生き物の好物。' },
  sashimi: { name: '刺し身', make: sashimiModel, text: '水の生き物をたおすと手に入ることがある。つやつやと光っている。水の中で狩りをする生き物の好物。' },
  guts: { name: '内臓', make: gutsModel, text: '水の生き物をたおすと手に入ることがある。ぬるりとしている。煮込み料理の材料になる。' },
  bone: { name: '骨', make: boneModel, text: '生き物をたおすと手に入ることがある。かたくて、たたくと澄んだ音がする。料理のだしになる。' },
  leather: { name: '革', make: leatherModel, text: '生き物をたおすと手に入ることがある。しなやかで丈夫。使い道はまだ分からない。' },
  leaf: { name: '葉っぱ', make: leafModel, text: '植物を刈りとると手に入ることがある。すっとするにおいがする。好物にする生き物が多い。' },
  fruit: { name: '果実', make: fruitModel, text: '植物を刈りとると手に入ることがある。あまい香りがする。好物にする生き物がいる。' },
  seed: { name: '種', make: seedModel, text: '植物を刈りとると手に入ることがある。小さな命がねむっている。好物にする生き物がいる。' },
  powder: { name: '火薬', make: powderModel, tool: true, text: '洞窟の奥に落ちている。ヒント花火を1発打ち上げるのに1つ使う。' },
  flag: { name: '旗', make: flagItemModel, tool: true, text: '地面に立てて目印にする。地上に落ちているのを拾うと増える。立てた旗を抜くと手もとに戻る。' },
  flower: { name: '花', make: flowerModel, text: '植物を刈りとると手に入ることがある。つんでもしばらく色あせない。好物にする生き物は少ない。' },
  spice: { name: '香辛料', make: spiceModel, text: '生き物をたおしたり、植物を刈りとったりすると、まれに手に入る。つんと鼻にくる香り。' },
  honey: { name: 'ハチミツ', make: honeyModel, text: '森の星の特産品。地上に落ちている。とろりとして、こがね色に光る。' },
  salt: { name: '岩塩', make: saltModel, text: '砂の星の特産品。地上に落ちている。うす桃色で、なめるとしょっぱい。' },
  ice: { name: '天然氷', make: iceModel, text: '氷の星の特産品。地上に落ちている。なぜか、いつまでもとけない。' },
  chili: { name: '火山トウガラシ', make: chiliModel, text: '火山の星の特産品。地上に落ちている。さわるだけで指先が熱くなる。' },
  sugar: { name: '結晶ざとう', make: sugarModel, text: '結晶の星の特産品。地上に落ちている。かじると、しゃりっとあまい。' },
  truffle: { name: '星トリュフ', make: truffleModel, text: 'きのこの星の特産品。地上に落ちている。土と夜空のにおいがする。' },
};
// たおしたときに手に入るものと、その割合（%）。残りは「なし」
const DROPS = { animal: { meat: 40, bone: 20, leather: 20, spice: 8 }, fish: { sashimi: 35, bone: 15, leather: 15, guts: 15, spice: 6 }, plant: { leaf: 40, seed: 20, fruit: 15, flower: 10, spice: 8 } };
function dropOf(def) {
  let n = Math.random() * 100;
  for (const [id, rate] of Object.entries(DROPS[!def.animal ? 'plant' : def.zone === 'water' ? 'fish' : 'animal'])) if ((n -= rate) < 0) return id;
  return null;
}
const iconOf = id => portrait.picture(`item:${id}`, ITEMS[id].make);

// to：'weapon' か 'camera' を指定すると、そちらに持ち替える（もう持っていれば何もしない）
function switchHand(to = armed() ? 'camera' : 'weapon') {
  if (to === save.held) return;
  if (!save.current) { sound.fx('denied'); return toast('地球では武器を持てない'); }
  save.held = to;
  aimHeld = aimToggle = false;
  sound.fx('hold', holding());
}

const D = new THREE.Vector3(), T = new THREE.Vector3();
let strikeWait = 0, hpTimer = 0;
function strike() {
  if (strikeWait > 0) return;
  strikeWait = .42;
  hand.swing();
  sound.fx('swing', player.wet);
  camera.getWorldDirection(D);
  const cp = camera.position, reach = player.wet ? SPEAR : SWORD;
  let hit = null, best = 99;
  for (const s of world.life.subjects()) {
    const dx = wrapDelta(s.x - cp.x), dz = wrapDelta(s.z - cp.z), flat = Math.hypot(dx, dz), d = flat - s.radius;
    if (d > reach || d >= best) continue;
    T.set(cp.x + dx, Math.min(s.y + s.height, Math.max(s.y, cp.y + D.y * flat)), cp.z + dz);
    const len = T.distanceTo(cp), facing = (T.x - cp.x) * D.x + (T.y - cp.y) * D.y + (T.z - cp.z) * D.z;
    // 太い相手ほど、中心から外れていても当たる
    if (len - s.radius > reach || facing < Math.cos(Math.min(1.3, .42 + Math.atan2(s.radius, Math.max(.4, flat)))) * len || !clearView(cp, T)) continue;
    hit = s; best = d;
  }
  if (!hit) return;
  const max = hit.hp, beaten = world.life.hurt(hit, player.x, player.z);
  $('hp').textContent = beaten ? '' : '●'.repeat(hit.hp) + '○';
  hpTimer = beaten ? 0 : 1.6;
  sound.fx(beaten ? 'beat' : 'hit', max);
  if (!beaten) return;
  const id = dropOf(hit.def);
  if (!id) return toast('何も手に入らなかった');
  save.items[id]++;
  toast(`${ITEMS[id].name}を手に入れた`, `持っている数 ${save.items[id]}`, iconOf(id));
  persist();
}

function openBag() {
  mode = 'bag'; release(); autosave(); sound.fx('open');
  const own = Object.keys(ITEMS).filter(id => save.items[id]);
  $('items').innerHTML = `<li><img src="${portrait.picture('item:camera', cameraModel)}" alt=""><div><b>転送カメラ</b><p>写した生き物や植物の情報を読みとり、地球へ転送する。写した相手は光に包まれ、そのまま地球へ送られる。</p></div></li>` +
    own.map(id => `<li><img src="${iconOf(id)}" alt=""><div><b>${ITEMS[id].name}　× ${save.items[id]}</b><p>${ITEMS[id].text}</p></div></li>`).join('');
  show('bag');
}
$('bag-close').onclick = play;

// ---- 料理 ----
// 地球のテーブルのそばで、持っている材料から料理を作る。作った料理はテーブルに並び、全部そろえるのが目標
const nearTable = () => { const b = world.terrain.table; return !!b && Math.abs(wrapDelta(b.x - player.x)) < 3.2 && Math.abs(wrapDelta(b.z - player.z)) < 3.7 && Math.abs(player.y - b.y) < 2.5; };
const canCook = r => Object.entries(r.need).every(([id, n]) => save.items[id] >= n);
const dishIcon = r => portrait.picture(`dish:${r.id}`, r.make);
function drawCook() {
  $('cook-count').textContent = `${save.dishes.length} / ${RECIPES.length}`;
  $('dishes').innerHTML = RECIPES.map(r => {
    const made = save.dishes.includes(r.id), ok = !made && canCook(r);
    const need = Object.entries(r.need).map(([id, n]) => made ? `${ITEMS[id].name} ${n}` : `<span class="${save.items[id] >= n ? 'has' : 'lack'}">${ITEMS[id].name} ${Math.min(save.items[id], n)}/${n}</span>`).join('　');
    return `<li data-cook="${r.id}" class="${made ? 'made' : ok ? 'ok' : 'short'}" ${ok ? 'role="button" tabindex="0"' : ''}><img src="${dishIcon(r)}" alt=""><div><b>${r.name}${made ? '　✔ 作った' : ok ? '　作れる' : ''}</b><p>${need}</p></div></li>`;
  }).join('');
}
function openCook() {
  mode = 'cook'; release(); autosave(); sound.fx('open');
  drawCook();
  show('cook');
}
function cook(id) {
  const r = RECIPES.find(q => q.id === id);
  if (!r || save.dishes.includes(id)) return;
  if (!canCook(r)) { sound.fx('denied'); return toast('材料が足りない', Object.entries(r.need).filter(([k, n]) => save.items[k] < n).map(([k, n]) => `${ITEMS[k].name}があと${n - save.items[k]}`).join('、')); }
  for (const [k, n] of Object.entries(r.need)) save.items[k] -= n;
  save.dishes.push(id);
  world.setDishes(save.dishes);
  sound.fx('cook');
  const all = save.dishes.length === RECIPES.length;
  toast(`${r.name}ができた`, `テーブルに並べた（${save.dishes.length} / ${RECIPES.length}）`, dishIcon(r));
  if (all) { toast('すべての料理がそろった！', 'テーブルいっぱいのごちそうだ'); sound.fx('clear'); }
  persist();
  drawCook();
}
$('dishes').onclick = e => { const li = e.target.closest('li'); if (li) cook(li.dataset.cook); };
$('cook-close').onclick = play;

// ---- 掲示ボード ----
// 地球のロケットの横。これまでに撮った写真から3枚まで選んで貼る。
// save.board は左から順の3つの場所（空きは null）。地球の写真は「e:番号」、星の写真は「星:種」で覚える。save.titles は写真ごとのタイトル
const nearBoard = () => { const b = world.terrain.board; return !!b && Math.abs(wrapDelta(b.x - player.x)) < 3.3 && Math.abs(wrapDelta(b.z - player.z)) < 2.8 && Math.abs(player.y - b.y) < 2.5; };
const shotKey = s => `e:${s.id}`, shotOf = key => shots.find(s => shotKey(s) === key);
const photoOf = key => (key.startsWith('e:') ? shotOf(key) : finds.get(key))?.photo;
const starOf = key => key.startsWith('e:') ? 0 : +key.split(':')[0]; // 撮った星
const nameOfPhoto = key => key.startsWith('e:') ? shotName(shotOf(key)) : planetOf(starOf(key)).species[key.split(':')[1]].name;
const titleOf = key => save.titles[key] || nameOfPhoto(key); // タイトルをつけていなければ、写っているものの名前
const posters = () => save.board.map(key => key && { photo: photoOf(key), title: titleOf(key), star: planetOf(starOf(key)).info.name });
const fitBoard = list => Array.from({ length: BOARD_SLOTS }, (_, i) => list?.[i] && photoOf(list[i]) ? list[i] : null);
let boardTab = 0, titleTimer = 0;
function openBoard() {
  mode = 'board'; release(); autosave(); sound.fx('open');
  boardTab = 0;
  drawBoard();
  show('board');
}
function drawBoard() {
  const focus = document.activeElement?.dataset, kind = ['pin', 'tab', 'off'].find(k => focus?.[k]), was = kind && focus[kind], count = save.board.filter(Boolean).length, full = count >= BOARD_SLOTS;
  $('board-count').textContent = `${count} / ${BOARD_SLOTS}`;
  $('board-note').textContent = pad ? '写真を選ぶと掲示する。もう一度選ぶとはずす。' : `写真を${touch ? '長押ししてから、ボードへ動かす' : 'ボードへドラッグする'}。${touch ? 'タップ' : 'クリック'}でも、貼る・はずすができる。`;
  $('board-now').innerHTML = save.board.map((key, i) => key
    ? `<div data-slot="${i}"><button data-off="${key}" aria-label="${i + 1}枚目「${esc(titleOf(key))}」をはずす"><img src="${photoOf(key)}" alt=""></button><div><input type="text" data-title="${key}" maxlength="16" value="${esc(save.titles[key] || '')}" placeholder="${esc(nameOfPhoto(key))}" aria-label="${i + 1}枚目のタイトル" autocomplete="off" enterkeyhint="done"><small>${esc(planetOf(starOf(key)).info.name)}</small></div></div>`
    : `<div data-slot="${i}" class="empty"><span></span></div>`).join('');
  const stars = Array.from({ length: save.visited }, (_, k) => k + 1).filter(countOf);
  $('board-tabs').innerHTML = `<button data-tab="0" aria-pressed="${!boardTab}">地球 ${shots.length}</button>` + stars.map(p => `<button data-tab="${p}" aria-pressed="${p === boardTab}">${esc(planetOf(p).info.name)} ${countOf(p)}</button>`).join('');
  const list = boardTab ? planetOf(boardTab).species.filter(d => found(boardTab, d.i)).map(d => `${boardTab}:${d.i}`) : [...shots].reverse().map(shotKey);
  $('board-grid').innerHTML = list.map(key => { const on = save.board.includes(key); return `<button data-pin="${key}" aria-pressed="${on}"><img src="${photoOf(key)}" alt="">${esc(titleOf(key))}${on ? '<b>掲示中</b>' : ''}</button>`; }).join('')
    || '<p>地球で撮った写真は、まだない。カメラを構えて撮ってみよう。</p>';
  // 描き直しても、キーやゲームパッドで選んでいた場所を保つ
  if (kind) ($('board').querySelector(`[data-${kind}="${was}"]`) || $('board').querySelector(`[data-pin="${was}"]`))?.focus();
}
function boardChanged(fx) {
  sound.fx(fx);
  world.setBoard(posters());
  persist();
  drawBoard();
}
// 選んで貼る・はずす。貼るときは左の空きから
function pin(key) {
  const at = save.board.indexOf(key), to = at < 0 ? save.board.indexOf(null) : at;
  if (to < 0) { sound.fx('denied'); $('board-note').textContent = `3枚とも掲示している。${pad ? '先に1枚はずそう。' : '入れかえるときは、貼ってある写真の上へ動かす。'}`; return; }
  save.board[to] = at < 0 ? key : null;
  boardChanged(at < 0 ? 'flag' : 'unflag');
}
// 決めた場所に貼る。ボードの中で動かしたときは、そこにあった写真と入れかえる
function place(key, to) {
  const at = save.board.indexOf(key);
  if (at === to) return;
  if (at >= 0) save.board[at] = save.board[to];
  save.board[to] = key;
  boardChanged('flag');
}
$('board').onclick = e => {
  if (drag?.on || dropped) return; // ドラッグの終わりのクリック
  const d = e.target.closest('button')?.dataset;
  if (d?.tab) { boardTab = +d.tab; drawBoard(); $('board-grid').scrollTop = 0; } else if (d?.pin || d?.off) pin(d.pin || d.off);
};
$('board-close').onclick = play;

// タイトル。打ち終わって少ししたら、保存してボードに書く
$('board').addEventListener('input', e => {
  const key = e.target.dataset.title, text = e.target.value.trim();
  if (!key) return;
  if (text) save.titles[key] = text; else delete save.titles[key];
  clearTimeout(titleTimer);
  titleTimer = setTimeout(saveTitles, 400);
});
function saveTitles() {
  if (!titleTimer) return;
  clearTimeout(titleTimer); titleTimer = 0;
  world.setBoard(posters());
  persist();
  for (const key of save.board) { const b = key && $('board-grid').querySelector(`[data-pin="${key}"]`); if (b) b.childNodes[1].data = titleOf(key); }
}
addEventListener('pagehide', saveTitles);

// 写真のドラッグ。マウスは少し動かしたら、指は一覧のスクロールと区別するため長押しで始まる（貼ってある写真はすぐ動かせる）
let drag = null, dropped = false;
function startDrag() {
  drag.on = true;
  drag.ghost = document.createElement('img');
  drag.ghost.id = 'board-ghost'; drag.ghost.src = photoOf(drag.key); drag.ghost.alt = '';
  document.body.append(drag.ghost);
  drag.el.classList.add('lifted');
  moveDrag();
}
const slotAt = () => document.elementFromPoint(drag.x, drag.y)?.closest('[data-slot]');
function moveDrag() {
  drag.ghost.style.transform = `translate(${drag.x}px, ${drag.y}px) translate(-50%, -60%) rotate(-3deg)`;
  const s = slotAt();
  for (const el of $('board-now').children) el.classList.toggle('over', el === s);
}
function endDrag() {
  if (!drag) return;
  clearTimeout(drag.timer);
  drag.ghost?.remove();
  drag.el.classList.remove('lifted');
  for (const el of $('board-now').children) el.classList.remove('over');
  drag = null;
}
$('board').addEventListener('pointerdown', e => {
  dropped = false;
  const el = e.target.closest('[data-pin], [data-off]');
  if (!el || e.button || !e.isPrimary) return;
  endDrag();
  drag = { el, id: e.pointerId, key: el.dataset.pin || el.dataset.off, pinned: !!el.dataset.off, hold: e.pointerType !== 'mouse' && !!el.dataset.pin, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
  if (drag.hold) drag.timer = setTimeout(startDrag, 260);
});
addEventListener('pointermove', e => {
  if (e.pointerId !== drag?.id) return;
  drag.x = e.clientX; drag.y = e.clientY;
  if (drag.on) return moveDrag();
  if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 7) return;
  if (drag.hold) endDrag(); else startDrag();
});
addEventListener('pointerup', e => {
  if (e.pointerId !== drag?.id) return;
  const { on, key, pinned } = drag, s = on && slotAt(), inside = on && document.elementFromPoint(drag.x, drag.y)?.closest('#board-now');
  endDrag();
  if (!on) return;
  dropped = true;
  if (s) place(key, +s.dataset.slot); else if (pinned && !inside) pin(key); // ボードの外に出したら、はずす
});
addEventListener('pointercancel', e => { if (e.pointerId === drag?.id) endDrag(); });
$('board').addEventListener('touchmove', e => { if (drag?.on) e.preventDefault(); }, { passive: false }); // 動かしている間はスクロールさせない
$('board').addEventListener('dragstart', e => e.preventDefault()); // ブラウザの画像ドラッグは使わない

// ロケットのそばに戻る
function goHome() {
  world.particles.burst(20, { x: player.x, y: player.y + 1, z: player.z }, 3, { life: .5, size: .12, drag: 2, color: hsl(190, .6, .85) });
  player.reset();
  sound.fx('warp');
}

// ---- 旗 ----
const flagsHere = () => (save.flags[save.current] ??= []);
const flagNear = () => flagsHere().find(f => Math.hypot(wrapDelta(f.x - player.x), wrapDelta(f.z - player.z)) < 2.6 && Math.abs(f.y - player.y) < 3);
function toggleFlag() {
  const list = flagsHere(), near = flagNear();
  if (near) { list.splice(list.indexOf(near), 1); save.items.flag++; sound.fx('unflag'); } else {
    if (!player.ground) { sound.fx('denied'); return toast('ここには旗を立てられない', '地面に立って使おう'); }
    if (!save.items.flag) { sound.fx('denied'); return toast('旗を持っていない', '地上に落ちているのを拾うか、立てた旗を抜こう'); }
    save.items.flag--;
    const used = list.map(f => f.c), c = [0, 1, 2, 3, 4, 5].find(i => !used.includes(i)) ?? list.length % 6, r = v => Math.round(v * 100) / 100;
    list.push({ x: r(player.x - Math.sin(player.yaw) * 1.7), y: r(player.y), z: r(player.z - Math.cos(player.yaw) * 1.7), c });
    const f = list[list.length - 1]; // 目の前が壁や段差なら、足もとに立てる
    if (world.terrain.blocked(f.x, f.y + .1, f.z) || !world.terrain.blocked(f.x, f.y - .1, f.z)) { f.x = r(player.x); f.z = r(player.z); }
    sound.fx('flag');
  }
  world.setFlags(list);
  persist();
}

// ---- 落ちているもの ----
// 洞窟の火薬や、地上の旗・星の特産品は、近づくと拾う。一度拾った場所には、もう出ない
function pickUp() {
  const p = world.pickups.find(q => Math.hypot(wrapDelta(q.x - player.x), wrapDelta(q.z - player.z)) < 1.5 && Math.abs(q.y - player.y) < 2.5);
  if (!p) return;
  world.takePickup(p);
  (save.picked[save.current] ??= []).push(p.id);
  save.items[p.kind]++;
  sound.fx('powder');
  toast(`${ITEMS[p.kind].name}を手に入れた`, `持っている数 ${save.items[p.kind]}`, iconOf(p.kind));
  persist();
}

// ---- ヒント花火 ----
const hintLeft = () => save.hint ? HINT_TIME - (save.play - save.hint.at) : 0;
const hintPoints = () => hintLeft() > 0 && save.hint.planet === save.current ? save.hint.points.filter(q => !found(save.current, q.i)) : [];
const clockOf = s => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
let fire = null;
// 打ち上げる前に確かめる。もう一度 H を押す（スマホはボタン）と打ち上がり、何もしなければ取り消す
const ASK_TIME = 6;
let fireAsk = 0;
function askFire(on) {
  fireAsk = on ? ASK_TIME : 0;
  if (on) { $('ask-note').textContent = `火薬を1つ使う（いま ${save.items.powder}）`; sound.fx('open'); }
  show('ask', on);
}
$('ask-yes').onclick = () => mode === 'play' && fireAsk > 0 && firework();
$('ask-no').onclick = () => askFire(false);
function firework() {
  const deny = (a, b) => { sound.fx('denied'); toast(a, b); };
  if (!save.current) return deny('地球では打ち上げられない', '星に着いてから使おう');
  if (!save.items.powder) return deny('火薬がない', '洞窟の奥に落ちている');
  const { species } = planetOf(save.current), points = world.life.nearest(player.x, player.z).filter(q => !found(save.current, q.i));
  if (!points.length) return deny('この星の図鑑はもう埋まっている');
  if (fireAsk <= 0) return askFire(true);
  askFire(false);
  const near = () => Math.round((Math.random() - .5) * 8); // だいたいの位置
  save.items.powder--;
  save.hint = { planet: save.current, at: save.play, points: points.map(q => ({ i: q.i, x: q.x + near(), z: q.z + near(), animal: species[q.i].animal, color: markColor(species[q.i]) })) };
  persist();
  mode = 'fire'; keys.clear(); fingers.clear(); aimHeld = aimToggle = false;
  show('hud', false);
  world.prepare(world.terrain.rocket.x, world.terrain.rocket.z);
  sound.fx('firework');
  fire = { t: 0, lit: false };
}
function fireworkFrame(dt) {
  const r = world.terrain.rocket, fx = world.particles, f = fire;
  f.t += dt;
  const rise = Math.min(1, f.t / FIRE_RISE), high = 1 - (1 - rise) ** 1.6, at = { x: r.x, y: r.y + 8 + high * 34, z: r.z };
  if (rise < 1) for (let i = 0; i < 4; i++) fx.emit({ ...at, vx: Math.random() - .5, vy: -3, vz: Math.random() - .5, life: .7, size: .26, color: hsl(46, 1, .65).multiplyScalar(1.3) });
  else if (!f.lit) {
    f.lit = true;
    // 空いっぱいに広がる大きな輪、中をうめる火花、ゆっくりしだれ落ちる芯
    const spark = (life, size, grav, drag) => i => ({ life: life + Math.random() * 1.3, size: size * (.7 + Math.random() * .6), grav, drag, color: hsl(44 + (i % 3) * 5, 1, i % 5 ? .58 : .82).multiplyScalar(1.3) });
    fx.burst(560, at, 66, spark(2.9, 1, 2.2, 1));
    fx.burst(480, at, 40, spark(2.6, .8, 2.6, 1.1));
    fx.burst(300, at, 16, spark(2.2, .55, 3, 1.2));
  }
  // 上がっている間はほのかに、開いた瞬間にいちばん明るく、消えるまでゆらめきながら照らす
  const gone = Math.max(0, (f.t - FIRE_RISE) / (FIRE_END - FIRE_RISE));
  world.flare = { ...at, power: f.lit ? Math.max(0, 1 - gone ** 1.8) * (.95 + Math.sin(f.t * 13) * .05) : .12 + rise * .18 };
  watchRocket(40, 4);
  camera.lookAt(r.x, r.y + 7 + Math.min(1, f.t / 1.1) * 17, r.z);
  world.update(dt, camera.position.x, camera.position.y, camera.position.z);
  if (f.t < FIRE_END) return;
  fire = world.flare = null;
  if (touch || pad || document.pointerLockElement) { mode = 'play'; show('hud'); } else pause();
  const n = save.hint.points.length;
  toast(`${n}種の居場所が地図に出た`, `${HINT_TIME / 60}分間だけ見える`);
}
let ticked = 0;
function countHint() {
  const left = hintLeft(), n = Math.ceil(left);
  if (n > 0 && n <= 10 && n !== ticked && hintPoints().length) sound.fx('tick', n);
  if (ticked === 1 && n <= 0) { sound.fx('hintend'); toast('地図の印が消えた', save.items.powder ? `火薬はあと ${save.items.powder}` : '火薬はもうない。洞窟でさがそう'); }
  ticked = n > 0 ? n : 0;
}

// ---- 好物をあげる ----
// 気を許して待っている生き物のうち、目の前のいちばん近い1匹
function feedTarget() {
  if (armed()) return null;
  let best = null, near = 99;
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  for (const a of world.life.animals) {
    if (a.dead || a.human || a.love || a.trust < 1 || a.munch > 0 || a.fed >= FEEDS[a.temper]) continue;
    const dx = wrapDelta(a.x - player.x), dz = wrapDelta(a.z - player.z), flat = Math.hypot(dx, dz), d = flat - a.radius;
    if (d > 4.5 || d >= near || (d > 1 && dx * fx + dz * fz < flat * .3)) continue;
    best = a; near = d;
  }
  return best;
}
const nameOf = a => found(a.def.from || save.current, a.def.i) ? a.def.name : '見知らぬ生き物';
// 好物を知っているか。図鑑にある種と、あげて当てたことのある種
const tasteKey = a => `${a.def.from || save.current}:${a.def.i}`;
const knows = a => !!found(a.def.from || save.current, a.def.i) || save.tastes.includes(tasteKey(a));
// 画面に出す文。押せるときは [キー, 文]
function feedSay(a) {
  const food = ITEMS[a.def.t.fav].name;
  if (world.life.fans >= FOLLOWERS) return ['', `もう${FOLLOWERS}匹ついてきている`];
  if (!knows(a)) return ['E', '何かをほしがっている（あげてみる）'];
  return save.items[a.def.t.fav] ? ['E', `${food}をあげる`] : ['', `${food}をほしがっている`];
}
function feed() {
  const a = feedTarget();
  if (!a || world.life.fans >= FOLLOWERS) return;
  if (!knows(a)) return openGive(a);
  if (!save.items[a.def.t.fav]) return sound.fx('denied');
  eat(a);
}
function eat(a) {
  const id = a.def.t.fav;
  save.items[id]--;
  const left = world.life.feed(a);
  sound.fx('feed');
  if (left) toast(`${nameOf(a)}は${ITEMS[id].name}を食べた`, `あと${left}回でなつきそう`, iconOf(id));
  persist();
}
// 好物が分からない相手には、持ち物から選んであげてみる。好物でなければ受け取らない（減らない）
let giveTo = null;
function openGive(a) {
  const own = Object.keys(ITEMS).filter(id => save.items[id] && !ITEMS[id].tool);
  if (!own.length) { sound.fx('denied'); return toast('あげられるものを持っていない', '生き物や植物から素材を集めよう'); }
  giveTo = a;
  mode = 'give'; release(); sound.fx('open');
  $('gives').innerHTML = own.map(id => `<li data-give="${id}" role="button" tabindex="0"><img src="${iconOf(id)}" alt=""><div><b>${ITEMS[id].name}　× ${save.items[id]}</b><p>${ITEMS[id].text}</p></div></li>`).join('');
  show('give');
}
function give(id) {
  const a = giveTo;
  giveTo = null;
  play();
  if (!a || a.dead || !save.items[id]) return;
  if (id !== a.def.t.fav) { sound.fx('denied'); return toast(`${nameOf(a)}は${ITEMS[id].name}に見向きもしない`, 'ほかのものをほしがっているようだ', iconOf(id)); }
  save.tastes.push(tasteKey(a));
  eat(a);
}
$('gives').onclick = e => { const li = e.target.closest('li'); if (li) give(li.dataset.give); };
$('gives').onkeydown = e => { if (e.code === 'Enter' && e.target.dataset.give) give(e.target.dataset.give); };
$('give-close').onclick = play;

const met = new Set();
function befriend(a) {
  sound.fx('friend');
  const home = a.def.from || save.current, key = `${save.current}:${home}:${a.def.i}`;
  if (met.has(key)) return;
  met.add(key);
  toast(found(home, a.def.i) ? `${a.def.name}がなついた` : '見知らぬ生き物がなついた', 'うしろをついてくる');
}

// ---- 図鑑 ----
function openBook() {
  const pick = card; // 詳細を見ていた種があれば、そのページを開く
  mode = 'book'; release(); autosave(); sound.fx('open');
  bookPlanet = pick?.from || save.current || save.visited; // 0 は地球の写真
  bookPick = pick?.i || 0;
  show('book');
  drawBook();
}
function drawBook() {
  $('tabs').innerHTML = `<button data-p="0" aria-pressed="${!bookPlanet}">地球の写真 ${shots.length}/${ALBUM}</button>` + Array.from({ length: save.visited }, (_, k) => k + 1).map(p => `<button data-p="${p}" aria-pressed="${p === bookPlanet}">${esc(planetOf(p).info.name)} ${countOf(p)}/${totalOf(p)}</button>`).join('');
  if (!bookPlanet) return drawAlbum();
  const { info, species } = planetOf(bookPlanet), pic = d => found(bookPlanet, d.i)?.photo || portrait.silhouette(`${save.seed}:${bookPlanet}:${d.i}`, d);
  $('grid').innerHTML = species.map(d => `<button data-s="${d.i}" aria-pressed="${d.i === bookPick}"><img src="${pic(d)}" alt="">${found(bookPlanet, d.i) ? esc(d.name) : '？？？'}</button>`).join('');
  const d = species[bookPick], f = found(bookPlanet, d.i);
  $('detail').innerHTML = `<img src="${pic(d)}" alt=""><h3>${f ? esc(d.name) : '？？？'}</h3>
    <dl><dt>分類</dt><dd>${zoneText(d)}</dd><dt>レア度</dt><dd>${RARITY[d.rarity]}</dd>${f && d.animal ? `<dt>性格</dt><dd>${TEMPER[d.t.temper]}</dd><dt>好物</dt><dd>${ITEMS[d.t.fav].name}（${FEEDS[d.t.temper]}回でなつく）</dd>` : ''}<dt>見つけた星</dt><dd>${esc(info.name)}（${info.label}）</dd>${f ? `<dt>発見した日</dt><dd>${new Date(f.at).toLocaleDateString('ja-JP')}</dd>` : ''}</dl>
    <p>${esc(f ? d.text : hintText(d))}</p>`;
}
// 地球で撮った写真。新しいものから並べる
const shotName = s => s.who.length ? s.who[0].name : '風景';
function drawAlbum() {
  const list = [...shots].reverse(), s = list[bookPick];
  $('grid').innerHTML = list.map((q, i) => `<button data-s="${i}" aria-pressed="${i === bookPick}"><img src="${q.photo}" alt="">${esc(shotName(q))}</button>`).join('')
    || `<p style="grid-column:1/-1">地球で撮った写真が、ここに${ALBUM}枚まで残ります。${save.visited ? '' : '星の図鑑は、ロケットに乗って最初の星へ出かけると記録できます。'}</p>`;
  $('detail').innerHTML = !s ? '' : `<img src="${s.photo}" alt=""><h3>${esc(shotName(s))}</h3>
    <dl><dt>撮った日</dt><dd>${new Date(s.at).toLocaleDateString('ja-JP')}</dd>${s.who.length ? `<dt>写ったもの</dt><dd>${s.who.map(w => `${esc(w.name)}（${esc(planetOf(w.from).info.name)}）`).join('<br>')}</dd>` : ''}</dl>
    <p>${save.board.includes(shotKey(s)) ? '掲示ボードに貼っている。はずすまで消えない。' : `${ALBUM}枚をこえると、古い写真から消える。`}</p>`;
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { bookPlanet = +b.dataset.p; bookPick = 0; drawBook(); } };
$('grid').onclick = e => { const b = e.target.closest('button'); if (b) { bookPick = +b.dataset.s; drawBook(); } };
$('book-close').onclick = play;

// ---- 撮影 ----
const aiming = () => mode === 'play' && !armed() && (aimHeld || aimToggle || padIn.aim);
const P = new THREE.Vector3(), F = new THREE.Vector3();

function clearView(from, to) {
  const d = from.distanceTo(to), n = Math.ceil(d / .2);
  for (let i = 1; i < n; i++) {
    const k = i / n;
    if (world.terrain.solid(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k)) return false;
  }
  return true;
}

// ファインダーに写っている種を、種ごとに一番近いもの1つにまとめて返す
function inFrame() {
  const best = new Map(), cp = camera.position, hx = frame.w / innerWidth, hy = frame.h / innerHeight;
  for (const s of world.life.subjects()) {
    const key = save.current ? s.def.i : `${s.def.from || 0}:${s.def.i}`; // 地球には、いろいろな星の種がいる
    const dx = wrapDelta(s.x - player.x), dz = wrapDelta(s.z - player.z), dist = Math.hypot(dx, dz) - s.radius;
    if (dist > (s.def.zone === 'water' ? WATER_RANGE : PHOTO_RANGE) || (best.get(key)?.dist ?? 99) <= dist) continue;
    for (const k of [.5, .85, .2]) {
      P.set(player.x + dx, s.y + s.height * k, player.z + dz);
      F.copy(P).project(camera);
      if (F.z > 1 || Math.abs(F.x) > hx || Math.abs(F.y) > hy || !clearView(cp, P)) continue;
      const px = Math.max(s.height, s.radius * 2) / Math.max(.5, cp.distanceTo(P)) / Math.tan(camera.fov * Math.PI / 360) * innerHeight / 2;
      best.set(key, { def: s.def, dist, px, sx: (F.x + 1) / 2 * innerWidth, sy: (1 - F.y) / 2 * innerHeight, at: s });
      break;
    }
  }
  return best;
}

let markTimer = 0;
function drawMarks(dt) {
  if ((markTimer -= dt) > 0) return;
  markTimer = .08;
  $('marks').innerHTML = [...inFrame().values()].map(m => {
    const known = !save.current || found(save.current, m.def.i);
    const home = save.current ? '' : `<small>${esc(planetOf(m.def.from || 0).info.name)}</small>`;
    return `<span class="${known ? '' : 'new'}" style="left:${m.sx | 0}px;top:${m.sy | 0}px">${known ? esc(m.def.name) : '？？？'}${home}</span>`;
  }).join('');
}

// ---- 地球で撮ったときの詳細 ----
let card = null, cardLeft = 0;
function openCard(def, photo, others) {
  const from = def.from, { info } = planetOf(from || 0), f = from && found(from, def.i);
  card = { from, i: def.i }; cardLeft = 16;
  $('toasts').replaceChildren();
  $('card').innerHTML = `<img src="${photo}" alt=""><div><h3>${esc(def.name)}</h3>
    <dl><dt>ふるさと</dt><dd><b>${esc(info.name)}</b>${from ? `（${info.label}）` : ''}</dd><dt>分類</dt><dd>${zoneText(def)}</dd>${from ? `<dt>レア度</dt><dd>${RARITY[def.rarity]}</dd>` : ''}${def.animal ? `<dt>性格</dt><dd>${TEMPER[def.t.temper]}</dd><dt>好物</dt><dd>${ITEMS[def.t.fav].name}</dd>` : ''}${f ? `<dt>発見した日</dt><dd>${new Date(f.at).toLocaleDateString('ja-JP')}</dd>` : ''}</dl>
    <p>${esc(from ? def.text : '地球に自力で芽生えた木。星々から命が届くたびに、数を増やしている。')}</p>
    ${others.length ? `<p class="also">いっしょに写ったもの：${others.map(d => `${esc(d.name)}（${esc(planetOf(d.from || 0).info.name)}）`).join('、')}</p>` : ''}
    <p class="also">図鑑の「地球の写真」に保管した（${shots.length} / ${ALBUM}）</p>
    ${from ? `<small>${touch ? 'タップで図鑑を開く' : '<kbd>Tab</kbd>図鑑で見る'}</small>` : ''}</div>`;
  $('card').scrollTop = 0;
  show('card');
}
function closeCard() { card = null; show('card', false); }

// 地球で撮った写真を残す。いっぱいなら、掲示していないもののうち古いものから消す
async function keepShot(photo, who) {
  shots.push({ id: (shots.at(-1)?.id || 0) + 1, at: Date.now(), photo, who });
  while (shots.length > ALBUM) shots.splice(shots.findIndex(s => !save.board.includes(shotKey(s))), 1);
  try { await store.putShots(shots); } catch { toast('写真を保存できませんでした', 'ブラウザの空き容量を確認してください'); }
}

async function shoot() {
  camera.updateMatrixWorld();
  const hits = [...inFrame().values()].sort((a, b) => a.dist - b.dist), planet = save.current;
  hand.root.visible = false;
  const ratio = renderer.getPixelRatio(), fine = Math.min(devicePixelRatio, 2);
  if (ratio < fine) renderer.setPixelRatio(fine); // 画質を下げていても、写真はきれいに撮る
  renderer.render(world.scene, camera); // 描いた直後に写し取る
  const src = renderer.domElement, k = src.width / innerWidth, fx = (innerWidth - frame.w) / 2, fy = (innerHeight - frame.h) / 2;
  const full = document.createElement('canvas');
  full.width = frame.w * k; full.height = frame.h * k;
  full.getContext('2d').drawImage(src, fx * k, fy * k, full.width, full.height, 0, 0, full.width, full.height);
  if (ratio < fine) renderer.setPixelRatio(ratio);
  // 主役（いちばん中央に近い種）は写真全体、ほかの種はその周りを切り抜く
  const off = m => Math.hypot(m.sx - innerWidth / 2, m.sy - innerHeight / 2);
  const star = hits.reduce((a, b) => !a || off(b) < off(a) ? b : a, null);
  const develop = m => { // m がなければ（何も写っていない風景）写真全体
    const h = !m || m === star ? frame.h : Math.min(frame.h, Math.max(frame.h * .3, m.px * 1.7)), w = h * 4 / 3;
    const x = m ? Math.min(frame.w - w, Math.max(0, m.sx - fx - w / 2)) : 0, y = m ? Math.min(frame.h - h, Math.max(0, m.sy - fy - h / 2)) : 0;
    const c = document.createElement('canvas');
    c.width = 480; c.height = 360;
    c.getContext('2d').drawImage(full, x * k, y * k, w * k, h * k, 0, 0, 480, 360);
    return c.toDataURL('image/jpeg', .85);
  };
  $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on');
  sound.fx('shutter');
  if (!planet) { // 地球では、写真を保管して、写した種のふるさとと詳しい情報を見せる
    closeCard();
    const photo = develop(star), others = hits.filter(m => m !== star).map(m => m.def);
    const kept = keepShot(photo, (star ? [star.def, ...others] : []).map(d => ({ name: d.name, from: d.from || 0 })));
    if (!star) toast('風景を撮った', `図鑑の「地球の写真」に保管した（${shots.length} / ${ALBUM}）`, photo);
    else {
      sound.fx('retake', star.def.rarity);
      if (touch) aimToggle = false;
      openCard(star.def, photo, others);
    }
    return kept;
  }
  if (!hits.length) { sound.fx('miss'); return toast('何も写っていなかった', 'もっと近づいてみよう'); }

  const before = cleared(planet), jobs = [];
  const fresh = hits.filter(m => !found(planet, m.def.i)).map(m => m.def.rarity);
  sound.fx(fresh.length ? 'found' : 'retake', Math.max(0, ...fresh));
  sound.fx('send');
  for (const m of hits) {
    const def = m.def, id = `${planet}:${def.i}`, old = finds.get(id);
    if (old && m !== star) continue; // 背景に写っただけでは差し替えない
    const photo = develop(m), rec = { id, planet, species: def.i, photo, at: old?.at || Date.now() };
    finds.set(id, rec);
    jobs.push(store.putFind(rec));
    toast(def.name, old ? '写真を差し替えた　地球へ転送した' : `新発見！ ${RARITY[def.rarity]}　地球へ転送した`, photo);
    world.life.send(m.at); // 図鑑にのせた写真の相手は、その場から消える
  }
  updateHud();
  if (!before && cleared(planet)) {
    sound.fx('clear');
    const s = stageNow(), n = planet === save.visited;
    toast(n ? '次の星へ行けるようになった' : '図鑑が80%をこえた', s >= EARTH_GOAL && !save.ended ? '地球がよみがえろうとしている。帰ってみよう' : '地球にも緑が戻りはじめている');
  }
  try { await Promise.all(jobs); } catch { toast('写真を保存できませんでした', 'ブラウザの空き容量を確認してください'); }
}

// ---- 入力 ----
// そばにある、使えるもの。[キー, 画面に出す文, すること]
const spot = () => nearTable() ? ['E', '料理する', openCook] : nearBoard() ? ['E', '写真を掲示する', openBoard] : nearRocket() ? ['E', 'ロケットに乗る', openTravel] : flagNear() ? ['T', '旗を抜く', toggleFlag] : null;
const nearRocket = () => { const r = world.terrain.rocket; return Math.hypot(wrapDelta(r.x - player.x), wrapDelta(r.z - player.z)) < 4.6; };

for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(type, () => sound.unlock(), true);
addEventListener('click', e => { if (e.target.closest('button, #story') && !e.target.closest('#pad')) sound.fx('click'); });

function drawSound() {
  $('vol-bgm').value = sound.set.bgm * 100;
  $('vol-sfx').value = sound.set.sfx * 100;
  $('mute').textContent = sound.set.mute ? '音を出す' : '音を消す';
}
$('vol-bgm').oninput = e => { sound.volume({ bgm: e.target.value / 100, mute: false }); drawSound(); };
$('vol-sfx').oninput = e => { sound.volume({ sfx: e.target.value / 100, mute: false }); drawSound(); };
$('vol-sfx').onchange = () => sound.fx('found', 0);
function toggleMute() {
  sound.volume({ mute: !sound.set.mute });
  drawSound();
  if (mode === 'play') toast(sound.set.mute ? '音を消した' : '音を出した');
}
$('mute').onclick = toggleMute;

addEventListener('keydown', e => {
  if (e.code === 'Tab' && ['play', 'book', 'bag', 'travel', 'pause', 'fire'].includes(mode)) e.preventDefault();
  // タイトルを打っている間は、文字をゲームの操作にしない（変換中の Esc や Enter も、変換のためのもの）
  if (e.target.type === 'text') { if (!e.isComposing && e.keyCode !== 229 && ['Enter', 'NumpadEnter', 'Escape'].includes(e.code)) e.target.blur(); return; }
  if (e.repeat) return;
  if (e.code === 'KeyM') return toggleMute();
  if (e.code === 'Escape') {
    if (e.timeStamp <= lostAt + 50) return; // ひとやすみを出したのと同じ1回
    if (['book', 'bag', 'give', 'cook', 'board', 'travel', 'pause'].includes(mode)) {
      if (!['travel', 'pause'].includes(mode)) sound.fx('close');
      play(false);
      lockOnUp = true;
    } else if (mode === 'play' && !document.pointerLockElement && !touch) pause(); // マウスをつかんでいないときの Esc
    return;
  }
  if (mode === 'book' && e.code === 'Tab' || mode === 'bag' && ['KeyI', 'Tab'].includes(e.code) || ['give', 'cook', 'board'].includes(mode) && e.code === 'KeyE') { sound.fx('close'); return play(); }
  if (mode === 'cut' && ['Space', 'Enter'].includes(e.code)) { e.preventDefault(); return skipCut(); }
  if (mode !== 'play') return;
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyF' && aiming()) return shoot(); // 右クリックと左クリックを同時に押せない人のために
  keys.add(e.code);
  if (e.code === 'Tab') openBook();
  if (e.code === 'KeyI') openBag();
  if (e.code === 'KeyQ') switchHand();
  if (e.code === 'KeyT') toggleFlag();
  if (e.code === 'KeyH') firework();
  if (e.code === 'KeyN') { map.toggle(); sound.fx('click'); }
  if (e.code === 'KeyE') { const s = spot(); s?.[0] === 'E' ? s[2]() : feed(); }
  if (e.code === 'KeyR') goHome();
});

// 指での操作。指で触れたら画面のボタンを出し、マウスを使ったら引っこめる
function look(dx, dy, k) {
  k *= camera.fov / fovOf(false);
  player.yaw -= dx * k;
  player.pitch = Math.max(-1.55, Math.min(1.55, player.pitch - dy * k));
}
const ACTS = {
  act: () => armed() ? strike() : aiming() ? shoot() : aimToggle = true,
  sub: () => aiming() ? aimToggle = false : switchHand(),
  book: openBook, bag: openBag, fire: firework, flag: toggleFlag, pause,
  map: () => { map.toggle(); sound.fx('click'); },
  prompt: () => (spot()?.[2] || feed)(),
};
const fingers = new Touch($('view'), $('pad'), $('stick'), [$('map'), $('prompt'), $('card')], { look: (dx, dy) => mode === 'play' && look(dx, dy, .0052), act: name => mode === 'play' && ACTS[name]() });
function setTouch(on) {
  if (on === touch) return;
  touch = on;
  document.body.classList.toggle('touch', on);
  promptText = hintNote = null;
  if (on) unlockPointer(); // マウスで始めて、途中から指に変えたとき
  if (on && !quality) setQuality(1);
  if (!on) { fingers.clear(); setQuality(0); }
}
addEventListener('pointerdown', e => setTouch(e.pointerType !== 'mouse'), true);

// ---- ゲームパッド ----
// ボタンかスティックにふれたらパッド用の表示にし、キーやマウスを使ったら戻す
const gamepad = new Pad(), NO_PAD = { f: 0, s: 0, jump: false, run: false, aim: false };
const PAD_KEY = { E: 'X', T: 'X', H: 'Y' }; // 画面に出すボタン名
let pad = false, padIn = NO_PAD, navWait = 0, padMode = '';
function setPad(on) {
  if (on === pad) return;
  pad = on;
  padIn = NO_PAD;
  document.body.classList.toggle('pad', on);
  promptText = hintNote = null;
  if (on) setTouch(false);
  if (on) unlockPointer();
}
for (const type of ['mousedown', 'keydown', 'touchstart']) addEventListener(type, e => e.isTrusted !== false && setPad(false), true);
// 開いている画面の、選べるもの
function choices() {
  const root = !$('confirm').hidden && mode === 'title' ? $('confirm') : document;
  return [...root.querySelectorAll('.screen button, .screen a.button, .screen input[type=range], .screen [tabindex="0"], #book button')].filter(el => el.offsetParent && !el.disabled);
}
function padBack() {
  if (mode === 'title') return show('confirm', false);
  if (['book', 'bag', 'give', 'cook', 'board', 'travel', 'pause'].includes(mode)) { sound.fx('close'); play(); }
}
function padMenu(g, dt) {
  const list = choices(), at = list.indexOf(document.activeElement), tilt = Math.abs(g.ly) > Math.abs(g.lx) ? g.ly : g.lx;
  if (mode !== padMode) { padMode = mode; navWait = .25; return list[0]?.focus(); } // 画面が変わったら、最初のものを選ぶ
  const side = g.hit[15] ? 1 : g.hit[14] ? -1 : 0, slider = list[at]?.type === 'range';
  if (slider && side) { list[at].value = +list[at].value + side * 5; list[at].dispatchEvent(new Event('input')); return; }
  let step = g.hit[13] || (!slider && g.hit[15]) ? 1 : g.hit[12] || (!slider && g.hit[14]) ? -1 : 0;
  // スティックは倒している間、少しずつ送る
  if (Math.abs(tilt) < .5) navWait = 0; else if ((navWait -= dt) <= 0) { step = Math.sign(tilt); navWait = .2; }
  if (step && list.length) { list[at < 0 ? 0 : (at + step + list.length) % list.length].focus(); sound.fx('click'); }
  if (g.hit[0]) (list[at] || list[0])?.click();
  else if (g.hit[1] || g.hit[8] && mode === 'pause' || g.hit[9] && mode === 'bag') padBack();
}
function padFrame(dt) {
  const g = gamepad.read();
  if (g?.active && !pad) setPad(true);
  if (!pad || !g) { padIn = NO_PAD; return; }
  if (g.hit.some(Boolean)) sound.unlock();
  padIn = NO_PAD;
  if (mode === 'cut') { if (g.hit[0] || g.hit[9]) skipCut(); return; }
  if (mode === 'story') { if (g.hit[0]) $('story').click(); return; }
  if (mode === 'fire') return;
  if (mode !== 'play') return padMenu(g, dt);
  padMode = 'play';
  padIn = { f: -g.ly, s: g.lx, jump: g.down[0], run: g.down[1] || g.down[7] || g.down[10], aim: g.down[6] && !armed() };
  look(g.rx * Math.abs(g.rx) * 3.2 * dt, g.ry * Math.abs(g.ry) * 2.3 * dt, 1);
  const h = g.hit;
  if (h[8]) pause();
  else if (h[9]) openBag();
  else if (h[12]) openBook();
  // X：構えていれば撮影。ロケット・テーブル・掲示ボード・旗のそばではその操作。武器を持っていれば攻撃、カメラなら好物をあげる
  else if (h[2]) aiming() ? shoot() : spot() ? ACTS.prompt() : armed() ? strike() : feed();
  else if (h[3]) firework();
  else if (h[4]) switchHand('weapon');
  else if (h[5]) switchHand('camera');
  else if (h[15]) toggleFlag();
  else if (h[13]) { map.toggle(); sound.fx('click'); }
  else if (h[14]) goHome();
}
addEventListener('gesturestart', e => e.preventDefault()); // iPhone の2本指での拡大を止める
function drawPad() {
  const on = touch && mode === 'play', aim = aiming();
  show('pad', on);
  if (!on) return;
  const put = (id, text) => { const b = $(id); if (b.textContent !== text) b.textContent = text; };
  put('b-act', armed() ? '攻撃' : aim ? '撮影' : '構える');
  put('b-sub', aim ? 'やめる' : '持ち替え');
  put('b-jump', player.wet ? '浮かぶ' : 'ジャンプ');
  show('b-sub', aim || !!save.current);
  $('b-act').classList.toggle('hot', aim);
}
$('back').onclick = () => { goHome(); play(); };
for (const b of document.querySelectorAll('.full')) {
  b.hidden = !document.fullscreenEnabled;
  b.onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}); };
}

addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'Escape' && lockOnUp) { lockOnUp = false; if (mode === 'play') lockPointer(); }
});
addEventListener('blur', () => { keys.clear(); fingers.clear(); aimHeld = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousedown', e => {
  if (mode !== 'play' || touch) return;
  if (!document.pointerLockElement) return lockPointer();
  if (e.button === 2) { if (armed()) { sound.fx('denied'); toast('今は武器を持っている', 'Q で転送カメラに持ち替えよう'); } else aimHeld = true; }
  if (e.button === 0) { if (armed()) strike(); else if (aiming()) shoot(); }
});
addEventListener('mouseup', e => { if (e.button === 2) aimHeld = false; });
addEventListener('mousemove', e => {
  if (mode !== 'play' || !document.pointerLockElement || Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
  look(e.movementX, e.movementY, .0022);
});
document.addEventListener('pointerlockchange', onLockChange);
$('resume').onclick = () => play();
$('to-title').onclick = () => { show('pause', false); toTitle(); };

// ---- タイトル ----
function toTitle() {
  mode = 'title';
  sound.quiet(false);
  show('hud', false); show('title'); show('confirm', false);
  show('continue', !!save?.started);
  show('note', oldSave);
  if (save?.started) $('continue').textContent = `つづきから（${planetOf(save.current).info.name}）`;
}
const blank = () => ({ version: VERSION, clock: 60, play: 0, seed: 20261, current: 0, visited: 0, started: false, ended: false, seenStage: 0, held: 'camera', items: Object.fromEntries(Object.keys(ITEMS).map(id => [id, { powder: 1, flag: 3 }[id] || 0])), flags: {}, hint: null, keepSea: [], tastes: [], dishes: [], board: Array(BOARD_SLOTS).fill(null), titles: {}, picked: {}, seen: {} });
let oldSave = false; // 今の版では読めない、前の版のセーブがある
async function newGame() {
  if (busy) return;
  busy = true;
  try { await store.clearFinds(); await store.putShots([]); } catch { /* 消せなくても新しい記録で上書きされる */ }
  finds = new Map(); shots = [];
  oldSave = false;
  met.clear();
  save = { ...blank(), seed: crypto.getRandomValues(new Uint32Array(1))[0], started: true };
  await persist();
  show('title', false);
  await fade(false);
  loadWorld(0);
  await fade(true);
  await story(['地球から、緑が消えて久しい。\n残ったヒトたちは、動く力もなくしてしまった。', 'あなたは科学者。\n長い研究のすえに、一台のカメラを完成させた。', '写した生き物や植物を、\nそのまま地球へ転送できる特殊なカメラだ。', '星々をめぐり、命を写して送り届けよう。\n\nもう一度、セカイヲユタカニ。']);
  busy = false;
  play();
}
$('new').onclick = () => save?.started || oldSave ? show('confirm') : newGame();
$('confirm-no').onclick = () => show('confirm', false);
$('confirm-yes').onclick = newGame;
$('continue').onclick = play;

// ---- 毎フレーム ----
// 縦長の画面では、横が狭くなりすぎないように画角を広げる
const fovOf = aim => Math.max(aim ? 46 : 72, Math.atan(Math.tan((aim ? 36 : 56) * Math.PI / 360) / camera.aspect) * 360 / Math.PI);
function setQuality(n) {
  quality = n;
  const q = QUALITY[n];
  VIEW.r = q.r; VIEW.shadow = q.shadow;
  if (world) { world.setShadow(); world.life.plantAt = null; }
  resize();
}
// スマホで動きが重いときは、画質を1段下げる
let watched = 0, frames = 0;
function watchSpeed(real) {
  if (!touch || mode !== 'play' || real > .5) { watched = frames = 0; return; }
  watched += real; frames++;
  if (watched < 4) return;
  if (frames / watched < 26 && quality < QUALITY.length - 1) setQuality(quality + 1);
  watched = frames = 0;
}
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[quality].dpr));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = fovOf(aiming());
  camera.updateProjectionMatrix();
  const tall = Math.tan(fovOf(false) * Math.PI / 360);
  hand.fit(tall * camera.aspect, tall);
  const h = Math.min(innerHeight * .68, innerWidth * .9 * .75);
  frame = { w: h * 4 / 3, h };
  $('frame').style.width = `${frame.w}px`; $('frame').style.height = `${h}px`;
}
addEventListener('resize', resize);

// 動きに合わせた音。前のフレームとの違いを見て鳴らす
let callTimer = 3;
function listen(dt, aim) {
  const p = player, now = { ground: p.ground, wet: p.wet, vy: p.vy, flips: p.flips, step: Math.floor(p.step / 2.1), swim: p.wet ? Math.floor(performance.now() / 700) : 0, aim };
  const old = heard;
  heard = now;
  if (!old) return;
  if (now.wet && !old.wet && old.vy < -2) sound.fx('splash');
  if (now.wet && old.wet && now.swim !== old.swim && Math.hypot(p.vx, p.vz) > 1) sound.fx('swim');
  if (now.ground && !old.ground && old.vy < -5) sound.fx('land', -old.vy);
  if (!now.ground && old.ground && now.vy > 5) sound.fx('jump');
  if (now.flips > old.flips) { sound.fx('jump2'); world.particles.burst(14, { x: p.x, y: p.y + .1, z: p.z }, 2.6, { life: .45, size: .12, drag: 3, color: hsl(180, .3, .92) }); }
  if (now.ground && now.step !== old.step) sound.fx('step', world.info.biome, Math.hypot(p.vx, p.vz) > 6);
  if (aim && !old.aim) sound.fx('aim');
  if (inCave && Math.random() < dt * .35) sound.fx('drip');
  if ((callTimer -= dt) < 0) {
    callTimer = 1.6 + Math.random() * 3;
    const near = world.life.animals.filter(a => !a.dead && !a.human && a.cave === inCave && (a.def.zone === 'water') === wasUnder).map(a => ({ a, dx: wrapDelta(a.x - p.x), dz: wrapDelta(a.z - p.z) })).map(o => ({ ...o, d: Math.hypot(o.dx, o.dz) })).filter(o => o.d < 26);
    if (near.length) {
      const o = near[Math.floor(Math.random() * near.length)];
      sound.fx('call', o.a.def, (1 - o.d / 28) ** 1.3, (o.dx * Math.cos(p.yaw) - o.dz * Math.sin(p.yaw)) / Math.max(1, o.d) * .8);
    }
  }
}

let clockText = '', heldText = '', wasUnder = false, inCave = false;
function drawClock() {
  const T = save.clock, day = T < HALF_DAY, left = Math.ceil((HALF_DAY - T % HALF_DAY) / 60);
  const text = `${!day ? '夜' : T < 50 ? '朝' : T > HALF_DAY - 50 ? '夕方' : '昼'}　${day ? '夜' : '朝'}まで約${left}分`;
  if (text !== clockText) $('clock').textContent = clockText = text;
  const shown = hintPoints().length ? hintLeft() : 0, note = !save.current ? '' : shown > 0 ? `地図の印 あと ${clockOf(shown)}` : !save.items.powder ? '火薬がない（洞窟にある）' : `${touch ? '' : pad ? 'RB　' : 'H　'}ヒント花火　火薬 ${save.items.powder}`;
  if (note !== hintNote) { $('hint').textContent = hintNote = note; $('hint').className = shown > 0 ? shown <= 10 ? 'last' : 'on' : ''; }
  const h = `${HELD[holding()]}${save.current ? `　素材 ${Object.keys(ITEMS).reduce((n, id) => n + (ITEMS[id].tool ? 0 : save.items[id]), 0)}` : ''}　旗 ${save.items.flag}`;
  if (h !== heldText) $('held').textContent = heldText = h;
}

// 噴射の煙と、着陸の土ぼこり
function smoke(r, lift, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, near = lift < 14, v = near ? 5 + Math.random() * 7 : .6, g = .55 + Math.random() * .4;
    world.particles.emit({ x: r.x, y: near ? r.y + .4 : r.y + lift - 2, z: r.z, vx: Math.cos(a) * v, vy: near ? .6 + Math.random() * 1.6 : -9, vz: Math.sin(a) * v, life: 1.4 + Math.random() * 1.2, size: .4, grow: 1, drag: 1.5, color: Math.random() < .16 ? hsl(30, 1, .6) : new THREE.Color(g, g * .97, g * .93) });
  }
}
function dust(r, i) {
  const a = i * 2.4, v = 6 + Math.random() * 7;
  world.particles.emit({ x: r.x, y: r.y + .3, z: r.z, vx: Math.cos(a) * v, vy: 1 + Math.random() * 3, vz: Math.sin(a) * v, life: 1.2 + Math.random(), size: .35, grow: .9, drag: 2.4, color: hsl(35, .15, .5 + Math.random() * .3) });
}

let last = performance.now(), spin = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const real = Math.max(0, (now - last) / 1000), dt = Math.min(.05, real);
  last = now;
  if (!world) return;
  padFrame(dt);
  if (mode === 'play') { save.clock = (save.clock + Math.min(1, real)) % (HALF_DAY * 2); save.play += Math.min(1, real); countHint(); } // 探索している間だけ時間が進む
  strikeWait -= dt;
  if (hpTimer > 0 && (hpTimer -= dt) <= 0) $('hp').textContent = '';
  world.clock = save.clock;
  const r = world.terrain.rocket, aim = aiming();
  if (mode === 'cut' && cut) {
    const c = cut, k = Math.min(1, (c.t += dt) / c.len), go = Math.max(0, c.t - 1.5);
    world.rocketLift = c.up ? go ** 2.6 * 2.4 : (1 - k) ** 2 * 90;
    const flame = world.rocket.userData.flame, lift = world.rocketLift, burn = c.up ? c.t > .1 : k > .2 && k < .985;
    flame.visible = burn;
    flame.scale.set(1.1 + Math.random() * .5, (c.up && go ? 2.4 : 1.5) + Math.random() * .8, 1.1 + Math.random() * .5);
    if (burn && (c.up || lift < 14)) smoke(r, lift, c.up ? go > 0 ? 7 : 3 : 5);
    if (!c.up && !c.hit && k > .975) { c.hit = true; for (let i = 0; i < 70; i++) dust(r, i); }
    const ly = r.y + 4 + lift, shake = Math.max(0, 1 - lift / 90) * (c.up ? go ? .5 : .16 : burn ? .3 : 0);
    watchRocket(15.5, 2.6);
    camera.position.x += (Math.random() - .5) * shake * .3; camera.position.y += (Math.random() - .5) * shake * .3;
    camera.lookAt(r.x + (Math.random() - .5) * shake, ly + (Math.random() - .5) * shake, r.z);
    world.update(dt, camera.position.x, camera.position.y, camera.position.z);
    if (k >= 1) { cut = null; flame.visible = false; if (!c.up) world.rocketLift = 0; c.done(); }
  } else if (mode === 'fire') {
    fireworkFrame(dt);
  } else if (mode === 'title' || mode === 'story') {
    spin += dt * .05;
    camera.position.set(r.x + Math.sin(spin + .7) * 17, r.y + 5, r.z + Math.cos(spin + .7) * 17);
    camera.position.y = Math.max(camera.position.y, world.terrain.height(camera.position.x, camera.position.z) + 2);
    camera.lookAt(r.x, r.y + 5.5, r.z);
    world.update(dt, camera.position.x, camera.position.y, camera.position.z);
  } else {
    if (mode === 'play') {
      const on = (...k) => k.some(c => keys.has(c)) ? 1 : 0;
      player.update(dt, { f: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') + fingers.f + padIn.f, s: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + fingers.s + padIn.s, jump: keys.has('Space') || fingers.jump || padIn.jump, run: on('ShiftLeft', 'ShiftRight') || fingers.run || padIn.run }, aim);
      listen(dt, aim);
      if (fireAsk > 0 && (fireAsk -= dt) <= 0) askFire(false);
      pickUp();
      if (card && (cardLeft -= dt) <= 0) closeCard();
      if ((saveTimer += dt) > SAVE_EVERY) autosave();
    }
    camera.position.set(player.x, player.y + EYE + Math.sin(player.step * 2.2) * .035, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    inCave = world.terrain.inCave(player.x, player.y + EYE, player.z);
    world.update(mode === 'play' ? dt : 0, player.x, player.y + EYE, player.z, { y: player.y, yaw: player.yaw, aim, fast: Math.hypot(player.vx, player.vz) > 6 || strikeWait > 0, cave: inCave, armed: armed(), items: save.items });
    map.draw(dt, player, { hints: hintPoints(), flags: flagsHere(), pickups: world.pickups, cave: inCave });
    hand.update(dt, holding(), player.step, aim);
    const dx = wrapDelta(r.x - player.x), dz = wrapDelta(r.z - player.z);
    $('home').firstElementChild.style.transform = `rotate(${Math.atan2(dx, -dz) + player.yaw}rad)`;
    $('home').lastElementChild.textContent = `ロケット ${Math.round(Math.hypot(dx, dz))}m`;
    drawClock();
    const here = spot(), pet = !here && !(pad && armed()) && !aim && mode === 'play' && feedTarget();
    const [key, say] = here || (pet ? feedSay(pet) : ['', '']);
    show('prompt', !!say && !aim);
    const html = `${touch || !key ? '' : `<kbd>${pad ? PAD_KEY[key] : key}</kbd>`}${say}`;
    if (say && html !== promptText) $('prompt').innerHTML = promptText = html;
  }
  if (['title', 'story', 'cut', 'fire'].includes(mode)) hand.root.visible = false;
  const fov = fovOf(aim);
  if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 12); camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  const under = !['title', 'story', 'cut', 'fire'].includes(mode) && world.terrain.wet(camera.position.x, camera.position.y + .18, camera.position.z);
  if (under !== wasUnder) { wasUnder = under; sound.dive(under); }
  show('finder', aim); show('dot', !aim);
  drawPad();
  watchSpeed(real);
  if (aim) drawMarks(dt);
  renderer.render(world.scene, camera);
}

if (matchMedia('(hover: none) and (pointer: coarse)').matches) setTouch(true);
resize();
await store.openStore();
try {
  save = await store.loadSave();
  if (save && save.version !== VERSION) { oldSave = !!save.started; save = null; } // 前の版の星は作り直せない
  if (save) { for (const f of await store.loadFinds()) finds.set(f.id, f); shots = await store.loadShots(); }
  // 深い水の種がサメかイルカに決まる前に撮影した星は、図鑑と食いちがわないよう元の種のままにする
  if (save && !save.keepSea) save.keepSea = Array.from({ length: save.visited }, (_, k) => k + 1).filter(p => finds.has(`${p}:8`));
  // アイテムが2種類だったころのセーブ。ヤクソウは葉っぱとして引き継ぐ
  if (save) { const { herb = 0, ...own } = save.items; save.items = { ...blank().items, ...own }; save.items.leaf += herb; save.tastes ??= []; save.dishes ??= []; save.board = fitBoard(save.board); save.titles = Object.fromEntries(Object.entries(save.titles || {}).filter(([key]) => photoOf(key))); save.picked ??= {}; save.seen ??= {}; }
} catch { save = null; }
save ??= { ...blank(), clock: 120 };
loadWorld(save.current);
toTitle();
requestAnimationFrame(loop);
fade(true);
if (new URLSearchParams(location.search).has('debug')) window.game = { get world() { return world; }, get player() { return player; }, get save() { return save; }, get mode() { return mode; }, get finds() { return finds; }, get shots() { return shots; }, shoot, inFrame, camera, sound, map, hand, renderer, strike, fingers, setQuality, get quality() { return quality; } };
