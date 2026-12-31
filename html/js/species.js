// 生き物・植物の種の生成：特徴、名前、説明文
import { Rng, hash } from './rng.js';
import { BIOMES } from './planet.js';

export const RARITY = ['ふつう', 'めずらしい', 'まぼろし'];
export const needOf = list => Math.ceil(list.length * .8);

const KANA = ['モ', 'ポ', 'ム', 'ル', 'ニ', 'ピ', 'コ', 'ノ', 'マ', 'ト', 'リ', 'ク', 'ネ', 'フ', 'ワ', 'ゾ', 'チャ', 'ラ', 'ミ', 'グ', 'ホ', 'ユ'];
const COLOR_NAMES = [[15, '赤'], [40, 'だいだい色'], [68, '黄色'], [165, '緑'], [200, '水色'], [255, '青'], [300, '紫'], [345, '桃色'], [361, '赤']];
const colorName = h => COLOR_NAMES.find(c => ((h % 360) + 360) % 360 < c[0])[1];

function makeName(rng, used, suffixes) {
  for (;;) {
    let n = rng.pick(KANA) + rng.pick(KANA);
    if (rng.chance(.35)) n += rng.pick(['ン', 'ッ', 'ー']);
    n += rng.pick(suffixes);
    if (!used.has(n)) { used.add(n); return n; }
  }
}

function plantText(rng, t, rarity) {
  const c = colorName(t.hue);
  const look = {
    tree: `${c}の葉をしげらせる木。`, palm: `${c}の大きな葉を広げる木。`, mushroom: `${c}のかさをもつ、見上げるようなきのこ。`,
    flower: `${c}の葉に、${colorName(t.hue2)}の花をつける。`, fern: `${c}の葉が地面から放射状にのびる。`, cactus: `水をたっぷりたくわえた、${c}の柱のような植物。`,
    willow: `${c}の枝を滝のようにたらす木。`, fan: `${c}の葉を扇のように広げる木。`, bamboo: `節のある${c}の茎が、何本も寄りそって立つ。`, pitcher: `${c}のつぼをいくつもぶら下げる。`,
    puff: `${c}の茎の先に、まるい綿毛をつける。`, rosette: `${c}の厚い葉を、花びらのように重ねる。`, kelp: `水の底から立ちのぼる、${c}の長い水草。`, coral: `枝分かれしながら水の底で育つ、${c}のさんご。`, lotus: `水面に${c}のまるい葉を浮かべ、${colorName(t.hue2)}の花をひらく。`,
    crystal: `石のようにかたい、${c}の結晶をのばす植物。`, spiral: `ねじれながら空へのびる、${c}のつる。`,
    conifer: `${c}の枝を段々に重ねた、とがった木。`, baobab: `樽のように太い幹に水をためる、${c}の葉の木。`, umbrella: `${c}の葉を日傘のように平たく広げる木。`, topiary: `${c}のまるい茂みを、団子のように重ねる木。`,
    lantern: `明かりのともった実を、${c}の茎からつり下げる。`, coil: `${c}の芽を、うずまきに巻いてのばす。`, tulip: `${c}の葉のあいだに、${colorName(t.hue2)}の杯のような花を立てる。`, berry: `${colorName(t.hue2)}の実をたわわにつける、${c}の低い茂み。`,
    reed: `${c}の細い茎が、穂をたれて集まって立つ。`, trumpet: `${colorName(t.hue2)}のラッパのような花を、四方に向ける。`, arch: `${c}のつるがからみ合い、門のような輪をつくる。`,
    glowshroom: `暗がりで${c}に光る、小さなきのこの群れ。`, moss: `光の粒をのせて岩をおおう、${c}のこけ。`, geode: `割れた岩の中に、${c}の結晶を育てる。`,
    seagrass: `水の底で波のようにそよぐ、${c}の草。`, tubes: `筒をたばねたような、${c}の海綿。`, anemone: `${c}の触手をゆらす、花のような生き物…に見える植物。`,
  }[t.form];
  return look + (t.glow ? '自分でほんのり光る。' : rng.pick(['さわると少しあたたかい。', '雨のあとに甘いにおいがする。', '風がふくと小さな音を出す。'])) +
    (t.cave ? '洞窟の中にだけ生える。' : rarity === 2 ? '低い土地の、かぎられた場所にだけ生える。' : '');
}

// 1つの星に16種。陸の生き物4、空2、水中3、洞窟1、陸の植物4、水辺の植物1、洞窟の植物1
const SUFFIX = {
  beast: ['ドン', 'モチ', 'ギス', 'マル'], strider: ['アシ', 'ナガ', 'ダカ'], runner: ['ドリ', 'バシリ', 'クビ'], saurian: ['ザウル', 'リュウ', 'ゴン'],
  crab: ['ガニ', 'バサミ'], snail: ['ツムリ', 'マイマイ'], worm: ['ムシ', 'ニョロ'], beetle: ['カブト', 'コガネ'], capling: ['ボウズ', 'カサ'],
  bird: ['ドリ', 'バネ', 'ヒバリ'], flutter: ['チョウ', 'ヒラ'], dragonfly: ['トンボ', 'ヤンマ'], balloon: ['フウセン', 'フワリ'],
  fish: ['ウオ', 'ダイ', 'メダカ'], puffer: ['フグ', 'トゲマル'], angler: ['アンコウ', 'トモシビ'], ray: ['エイ', 'マント'], jelly: ['クラゲ', 'ゼリー'],
  trunker: ['ゾウ', 'ハナナガ'], quill: ['アラシ', 'ハリマル'], hopper: ['ガルー', 'ピョン'], roller: ['マジロ', 'ダンゴ'], scorpion: ['サソリ', 'ハリオ'], mantis: ['カマキリ', 'カマ'],
  frog: ['ガエル', 'ケロ'], waddler: ['ペン', 'ヨチ'], swinger: ['ザル', 'テナガ'], serpent: ['ヘビ', 'ニョロリ'], peacock: ['クジャク', 'オウギドリ'], slime: ['プルン', 'モチリ'],
  bee: ['バチ', 'ブンブ'], whale: ['クジラ', 'ソラブネ'], kite: ['ダコ', 'ヒラリ'], saucer: ['エンバン', 'クルリ'], owl: ['フクロウ', 'ズク'],
  dolphin: ['イルカ', 'ドルフ'], octopus: ['ダコン', 'ハチアシ'], shark: ['ザメ', 'ギザバ'], starfish: ['ヒトデ', 'ホシ'], nautilus: ['オウム', 'マキガイ'], sunfish: ['マンボ', 'ヒラウオ'], seal: ['アザラシ', 'オットト'], swordfish: ['カジキ', 'ツルギ'], axolotl: ['ルーパ', 'エラヒゲ'],
  mole: ['モグラ', 'ホリ'], golem: ['ゴーレ', 'イワオ'], salamander: ['サンショ', 'ヌメリ'], bat: ['コウモリ', 'ヤミバネ'], spider: ['グモ', 'アシダカ'], glowworm: ['ホタル', 'ヒカリムシ'], isopod: ['ダンゴ', 'ワラジ'],
  squid: ['イカ', 'スミハキ'], eel: ['ウナギ', 'ウツボ'], turtle: ['ガメ', 'コウラ'], seahorse: ['ウマ', 'タツ'],
};
const PLANS = {
  land: ['beast', 'strider', 'runner', 'saurian', 'crab', 'snail', 'worm', 'beetle', 'capling', 'trunker', 'quill', 'hopper', 'roller', 'scorpion', 'mantis', 'frog', 'waddler', 'swinger', 'serpent', 'peacock', 'slime', 'beast'],
  sky: ['bird', 'flutter', 'dragonfly', 'balloon', 'bee', 'whale', 'kite', 'saucer', 'owl'],
  water: ['fish', 'puffer', 'angler', 'ray', 'jelly', 'squid', 'eel', 'turtle', 'seahorse', 'octopus', 'shark', 'starfish', 'nautilus', 'sunfish', 'seal', 'swordfish', 'axolotl', 'fish'],
  cave: ['mole', 'golem', 'salamander', 'bat', 'spider', 'glowworm', 'isopod'],
};
const RARITIES = { land: [0, 0, 1, 2], sky: [0, 1], water: [0, 1, 2], cave: [1], plant: [0, 0, 1, 2], weed: [0], deep: [0] };
const WEEDS = ['kelp', 'coral', 'lotus', 'seagrass', 'tubes', 'anemone'], DEEP = ['glowshroom', 'moss', 'geode'];
const SPEED = { dolphin: 1.7, snail: .35, worm: .8, saurian: .8, runner: 1.8, strider: 1.3, slime: .7, trunker: .8, roller: .8, jelly: .35, balloon: .5, seahorse: .4, turtle: .8, angler: .6, fish: 1.3, whale: .6, saucer: .7, starfish: .2, nautilus: .5, sunfish: .7, shark: 1.5, swordfish: 1.7, golem: .5, glowworm: .6, isopod: .6 };
const HOPS = ['beast', 'capling', 'hopper', 'frog', 'slime'], SLOW = ['snail', 'worm', 'slime', 'starfish', 'jelly', 'seahorse', 'balloon', 'nautilus', 'golem', 'glowworm', 'isopod'];
const TOUGH = ['dolphin', 'saurian', 'trunker', 'golem', 'whale', 'shark'], WOODY = ['tree', 'willow', 'palm', 'fan', 'conifer', 'baobab', 'umbrella', 'topiary', 'mushroom', 'cactus', 'bamboo'];
export const isTree = def => ['tree', 'palm', 'willow', 'fan', 'conifer', 'baobab', 'umbrella', 'topiary'].includes(def.t.form);

// 好物。狩りをする型は肉（水の中では刺し身）、ほかは植物の素材。手に入りにくい花は少なめにする
const HUNTERS = ['shark', 'swordfish', 'angler', 'owl', 'mantis', 'spider', 'scorpion', 'serpent'], FOODS = ['leaf', 'leaf', 'leaf', 'seed', 'seed', 'fruit', 'fruit', 'flower'];
// なつくまでに好物をあげる回数
export const FEEDS = { friendly: 1, calm: 2, shy: 3 };

// 倒すまでに当てる回数
export const hpOf = d => d.animal ? [2, 3, 5][d.rarity] + (TOUGH.includes(d.t.plan) ? 3 : 0) + (d.t.size > 1 ? 1 : 0) : [1, 2, 4][d.rarity] + (WOODY.includes(d.t.form) ? 2 : 0);

// 星の順番に山札から配る。山札を使い切るまで同じ型は出ないので、続けて訪れる星の顔ぶれが変わる
function deal(info, name, list, count) {
  const out = [], salt = name.charCodeAt(0) * 31 + name.length;
  for (let p = (info.index - 1) * count; out.length < count; p++) {
    const x = new Rng(hash(info.master, salt, Math.floor(p / list.length))).shuffle(list)[p % list.length];
    if (!out.includes(x)) out.push(x);
  }
  return out;
}
const PLANT_SUFFIX = {
  tree: ['ノキ', 'ジュ'], willow: ['ヤナギ', 'シダレ'], palm: ['ヤシ', 'ノキ'], fan: ['オウギ', 'センス'], mushroom: ['タケ', 'ダケ'], flower: ['バナ', 'ソウ'],
  fern: ['シダ', 'グサ'], cactus: ['サボテン', 'バシラ'], crystal: ['イシバナ', 'スイショウ'], spiral: ['カズラ', 'ツル'], bamboo: ['ザサ', 'タケノ'],
  pitcher: ['ツボ', 'カズラ'], puff: ['ワタゲ', 'ボウシ'], rosette: ['レンゲ', 'バラ'], kelp: ['モ', 'コンブ'], coral: ['サンゴ', 'エダ'], lotus: ['ハス', 'スイレン'],
  conifer: ['モミ', 'スギ'], baobab: ['タルノキ', 'フトミキ'], umbrella: ['カサノキ', 'アカシ'], topiary: ['ダンゴノキ', 'マルギ'], lantern: ['ホオズキ', 'トウロウ'], coil: ['ゼンマイ', 'ウズマキ'], tulip: ['リップ', 'サカズキ'], berry: ['ベリー', 'イチゴ'],
  reed: ['ススキ', 'アシ'], trumpet: ['ラッパ', 'アサガオ'], arch: ['モンカズラ', 'ワッカ'], glowshroom: ['ヒカリダケ', 'ヤコウ'], moss: ['ゴケ', 'モス'], geode: ['ショウドウ', 'イシワリ'], seagrass: ['アマモ', 'ナビキ'], tubes: ['カイメン', 'ツツ'], anemone: ['ギンチャク', 'ユラギ'],
};

export function planetSpecies(info) {
  const rng = new Rng(hash(info.seed, 12)), biome = BIOMES[info.biome], used = new Set(), list = [];
  const deck = items => { let d = []; return () => (d.length ? d : d = rng.shuffle(items)).pop(); }; // 使い切るまで同じものを引かない
  const hue = deck([...biome.hues, ...biome.hues.map(h => h + 24)]), hue2 = deck(biome.hues), ears = deck(['long', 'round', 'horn', 'antenna', 'crest', 'floppy', 'antler', 'none']);
  const tail = deck(['short', 'long', 'fan', 'ball', 'bushy', 'none']), back = deck(['spikes', 'shell', 'sail', 'moss', 'none', 'none']);
  const pattern = deck(['plain', 'stripes', 'spots', 'belly', 'socks', 'fade', 'patch']), body = deck(['long', 'round', 'tall']);

  // 性格：calm はのんびり、shy は逃げる、friendly はなつく。陸にはどれも必ずいる
  const tempers = { land: rng.shuffle(['shy', 'friendly', 'calm', rng.pick(['shy', 'friendly'])]), sky: rng.shuffle(['calm', rng.pick(['shy', 'friendly'])]), water: rng.shuffle(['shy', 'calm', 'friendly']), cave: [rng.pick(['shy', 'friendly', 'calm'])] };

  for (const zone of ['land', 'sky', 'water', 'cave']) {
    const plans = deal(info, zone, PLANS[zone], RARITIES[zone].length);
    // いちばん深い水には、必ずサメかイルカがいる。keepSea は、この決まりができる前に撮影を終えた星
    if (zone === 'water' && !info.keepSea) { const big = deal(info, 'deepsea', ['shark', 'dolphin'], 1)[0]; plans[2] = plans.slice(0, 2).includes(big) ? 'dolphin' : big; }
    RARITIES[zone].forEach((rarity, k) => {
      const plan = plans[k], legs = rng.pick([4, 4, 4, 6]);
      const t = {
        plan, body: body(), ears: ears(), tail: tail(), back: back(), pattern: pattern(), legs,
        move: zone === 'sky' || plan === 'bat' ? 'fly' : zone === 'water' ? 'swim' : HOPS.includes(plan) && (plan !== 'beast' || rng.chance(.4)) ? 'hop' : 'walk',
        speed: SPEED[plan] || 1,
        size: rng.pick(zone === 'water' ? [.6, .75, .9] : zone === 'sky' ? [.65, .8, 1] : zone === 'cave' ? [.6, .75, .9] : [.65, .85, 1.05, 1.35]) * (rarity === 2 ? 1.2 : 1),
        hue: hue() + rng.range(-8, 8), hue2: hue2(), light: rng.range(.48, .66),
        fav: HUNTERS.includes(plan) ? zone === 'water' ? 'sashimi' : 'meat' : FOODS[hash(info.seed, 14, list.length) % FOODS.length],
        temper: plan === 'dolphin' ? 'friendly' : tempers[zone][k] === 'shy' && SLOW.includes(plan) ? 'calm' : tempers[zone][k],
      };
      list.push({ i: list.length, animal: true, zone, rarity, name: makeName(rng, used, SUFFIX[plan]), t, text: animalText(rng, t, zone, rarity) });
    });
  }
  const form = deck([...biome.plants, ...biome.morePlants].filter(f => f !== biome.plants[0])), leaf = deck(biome.leaf);
  for (const [zone, key] of [['land', 'plant'], ['water', 'weed'], ['cave', 'deep']]) RARITIES[key].forEach((rarity, k) => {
    const f = zone === 'water' ? deal(info, key, WEEDS, 1)[0] : zone === 'cave' ? deal(info, key, DEEP, 1)[0] : k === 0 ? biome.plants[0] : form();
    const t = { form: f, cave: zone === 'cave', hue: leaf() + rng.range(-8, 8), hue2: rng.pick(biome.accent), glow: rarity === 2 || rng.chance(.3), size: rng.range(.85, 1.2) * (rarity === 2 ? 1.2 : 1), seed: hash(info.seed, 13, list.length) };
    list.push({ i: list.length, animal: false, zone, rarity, name: makeName(rng, used, PLANT_SUFFIX[f]), t, text: plantText(rng, t, rarity) });
  });
  return list;
}

// 地球が緑を取り戻したときに生える木
export const earthTree = seed => ({ i: -1, animal: false, zone: 'land', rarity: 0, name: '若木', t: { form: 'tree', hue: 115, hue2: 40, glow: false, size: .9, seed } });

function animalText(rng, t, zone, rarity) {
  const c = colorName(t.hue);
  const look = {
    beast: { long: `ぴんと立った長い耳をもつ、${c}のけもの。`, round: `まるい耳の、${c}のけもの。`, horn: `2本の角をもつ、${c}のけもの。`, antenna: `先の光る触角をもつ、${c}のけもの。`, crest: `頭に立派なとさかがある、${c}のけもの。`, floppy: `たれた耳をゆらす、${c}のけもの。`, antler: `枝分かれした角をかかげる、${c}のけもの。`, none: `つるんとした頭の、${c}のけもの。` }[t.ears],
    strider: `竹馬のように長い足で歩く、${c}の生き物。`, runner: `長い首と2本の足で駆ける、${c}の大きな鳥。`, saurian: `長い首としっぽをもつ、${c}の大きな生き物。`,
    crab: `左右のはさみを振りながら歩く、${c}の生き物。`, snail: `うずまきの殻を背負った、${c}の生き物。`, worm: `体をくねらせて進む、${c}の細長い生き物。`, beetle: `かたい羽で背中をおおった、${c}の虫。`, capling: `${c}のかさをかぶって歩く、きのこのような生き物。`,
    bird: `よく通る声で鳴く、${c}の鳥。`, flutter: `4枚の羽をもつ、${c}のちょうのような生き物。`, dragonfly: `細い羽を目にもとまらぬ速さで動かす、${c}の虫。`, balloon: `風船のようにふくらんで浮かぶ、${c}の生き物。`,
    fish: `ひれをひるがえして泳ぐ、${c}の魚。`, puffer: `全身がとげだらけの、${c}のまるい魚。`, angler: `頭の先の明かりをゆらす、${c}の魚。`, ray: `大きなひれで羽ばたくように泳ぐ、${c}の生き物。`, jelly: `長い触手をなびかせて漂う、${c}の生き物。`,
    squid: `8本の足をそろえて泳ぐ、${c}の生き物。`, eel: `水の中をすべるように進む、${c}の細長い魚。`, turtle: `甲羅を背負ってゆったり泳ぐ、${c}の生き物。`, seahorse: `しっぽを巻いて立ったまま泳ぐ、${c}の生き物。`,
    trunker: `長い鼻と大きな耳をもつ、${c}の大きな生き物。`, quill: `背中いっぱいに針を立てた、${c}の生き物。`, hopper: `太いしっぽで体を支えて跳ねる、${c}の生き物。`, roller: `帯もようのよろいをまとった、${c}の生き物。`,
    scorpion: `反りかえったしっぽをもつ、${c}の生き物。`, mantis: `かまのような前足をそろえて立つ、${c}の虫。`, frog: `大きな口と飛び出た目をもつ、${c}の生き物。`, waddler: `短い足でよちよち歩く、${c}の鳥。`,
    swinger: `長い腕をぶらぶらさせて歩く、${c}の生き物。`, serpent: `頭をもたげて地面をはう、${c}の細長い生き物。`, peacock: `目玉もようの羽を扇のように広げた、${c}の鳥。`, slime: `ぷるぷるふるえる、${c}のまるい生き物。`,
    bee: `せわしなく羽を鳴らす、${c}のまるい虫。`, whale: `空をゆったり泳ぐ、${c}の大きな生き物。`, kite: `長い尾をなびかせてすべるように飛ぶ、${c}の平たい生き物。`, saucer: `ふちに明かりをともして浮かぶ、${c}の円盤のような生き物。`, owl: `大きなまるい目で見つめる、${c}の鳥。`,
    dolphin: `すべるように泳ぎまわる、${c}のかしこい生き物。`,
    octopus: `8本の腕をくねらせる、${c}の生き物。`, shark: `背びれを立てて泳ぎまわる、${c}の大きな魚。`, starfish: `水の底にはりつく、${c}の星の形の生き物。`, nautilus: `うずまきの殻から触手をのぞかせる、${c}の生き物。`,
    sunfish: `うちわのように平たい、${c}の大きな魚。`, seal: `ひげをゆらして身をひるがえす、${c}の生き物。`, swordfish: `剣のような鼻先で水を切る、${c}の魚。`, axolotl: `ふさふさのえらを広げた、${c}の生き物。`,
    mole: `大きなつめで土をかく、${c}の生き物。`, golem: `岩がそのまま歩きだしたような、ひび割れの光る生き物。`, salamander: `背中に明かりの点をならべた、${c}の生き物。`, bat: `暗やみをひらひら飛ぶ、${c}の生き物。`,
    spider: `光る目がたくさんある、${c}の八本足の生き物。`, glowworm: `体のふしが順に光る、${c}の虫。`, isopod: `よろいを重ねたような、${c}のまるい虫。`,
  }[t.plan];
  const act = t.temper === 'shy' ? ['人の気配に気づくと、いちもくさんに逃げだす。', 'とてもおくびょうで、近づくとすぐに逃げる。']
    : t.temper === 'friendly' ? ['人なつこく、好物をくれた人にどこまでもついてくる。', '好物をもらうと、その人のまわりをうれしそうにうろうろする。']
    : { land: ['人に気づくと、ちらりとこちらを見る。', '同じ道を行ったり来たりするのが好き。', '地面のにおいをかぎながら進む。'], sky: ['風に乗って低いところを漂う。', '羽を休めるところを誰も見たことがない。'], water: ['水草のあいだで眠る。', '同じところをぐるぐる回っている。'], cave: ['壁ぎわをたどって歩く。', '光るものを集めるくせがある。'] }[zone];
  return look + rng.pick(act) + (zone === 'cave' ? '洞窟の暗がりでくらしている。' : rarity === 2 ? zone === 'water' ? 'いちばん深い水の底にだけ、わずかにすんでいる。' : '高い場所にだけ、わずかにすんでいる。' : '');
}

export function hintText(d) {
  const run = d.t.temper === 'shy' ? '逃げ足が速いらしい。' : '';
  if (d.zone === 'cave') return `洞窟の中で${d.animal ? '気配がする' : '光っているらしい'}…${run}`;
  const water = d.zone === 'water';
  if (d.rarity === 2) return (d.animal ? water ? '深い水の底で気配がする…' : '高い場所で気配がする…' : '低い土地のどこかに生えているらしい…') + run;
  const where = water ? '水の中をのぞいてみよう。' : d.zone === 'sky' ? '空を見上げてみよう。' : '';
  return where + (d.rarity === 1 ? '数が少ないようだ。' : 'この星のあちこちで見つかりそうだ。') + run;
}
export const zoneText = d => d.animal ? { land: '陸の生き物', sky: '空の生き物', water: '水の生き物', cave: '洞窟の生き物' }[d.zone] : { land: '植物', water: '水辺の植物', cave: '洞窟の植物' }[d.zone];
export const TEMPER = { calm: 'のんびり', shy: 'おくびょう', friendly: '人なつこい' };
