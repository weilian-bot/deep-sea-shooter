/* 融合技探针
   1) 门槛：两条只到 2 级 → 不出融合卡；两条到 3 级 → 每次抽卡必给
   2) 6 条配方逐一激活，各跑 600 帧，确认不崩、无 NaN、fused 记录正确
   运行：node tools\fusion_probe.js
*/
var path = require('path');
var DeepSea = require(path.join(__dirname, '..', 'js', 'core.js'));

function makeCtx() {
  var grad = { addColorStop: function () { } };
  return {
    canvas: null,
    globalAlpha: 1, globalCompositeOperation: 'source-over',
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'top',
    save: function () { }, restore: function () { },
    beginPath: function () { }, closePath: function () { },
    moveTo: function () { }, lineTo: function () { }, quadraticCurveTo: function () { },
    arc: function () { }, ellipse: function () { }, rect: function () { },
    fill: function () { }, stroke: function () { },
    fillRect: function () { }, clearRect: function () { }, strokeRect: function () { },
    translate: function () { }, rotate: function () { }, scale: function () { },
    setTransform: function () { }, transform: function () { },
    drawImage: function () { },
    fillText: function () { }, strokeText: function () { },
    measureText: function () { return { width: 10 }; },
    createLinearGradient: function () { return grad; },
    createRadialGradient: function () { return grad; }
  };
}

function newGame() {
  var ctx = makeCtx();
  function makeCanvas() {
    var cv = { width: 1080, height: 607 };
    cv.getContext = function () { return ctx; };
    return cv;
  }
  var mainCanvas = makeCanvas();
  ctx.canvas = mainCanvas;
  var store = {};
  var game = DeepSea.createGame({
    canvas: mainCanvas,
    createCanvas: makeCanvas,
    height: 607,
    storage: {
      get: function (k) { return store[k] === undefined ? null : store[k]; },
      set: function (k, v) { store[k] = v; }
    }
  });
  return game;
}

var FUSES = [
  { id: 'fu_frostburst', name: '霜爆', need: ['frost', 'burst'] },
  { id: 'fu_toxicspark', name: '导电毒云', need: ['arc', 'venom'] },
  { id: 'fu_gravityblade', name: '重力漩涡', need: ['orbit', 'gravity'] },
  { id: 'fu_beampierce', name: '千针贯穿', need: ['shard', 'laser'] },
  { id: 'fu_meltcore', name: '熔核', need: ['flame', 'devour'] },
  { id: 'fu_timelock', name: '时间锁', need: ['seek', 'stasis'] }
];

var fails = [];
DeepSea.CFG.lives = 3;

var game = newGame();

// ---- 1. 门槛 ----
game.begin();
game.debugSetLine('frost', 2);
game.debugSetLine('burst', 2);
var lowCards = game.debugRollCards();
var lowHas = false;
for (var i = 0; i < lowCards.length; i++) if (lowCards[i].id === 'fu_frostburst') lowHas = true;
console.log('【门槛】两条都只到 2 级 → 出融合卡：' + lowHas + '（应为 false）');
if (lowHas) fails.push('门槛失效：2 级就给融合');

game.debugSetLine('frost', 3);
game.debugSetLine('burst', 3);
var hitCount = 0;
for (var t = 0; t < 40; t++) {
  var cs = game.debugRollCards();
  for (var j = 0; j < cs.length; j++) if (cs[j].id === 'fu_frostburst') hitCount++;
}
console.log('【门槛】两条都到 3 级 → 40 次抽卡命中 ' + hitCount + ' 次（应为 40）');
if (hitCount !== 40) fails.push('门槛失效：满 3 级后不是每次必给');

// ---- 2. 六条配方逐一激活 ----
for (var f = 0; f < FUSES.length; f++) {
  var fu = FUSES[f];
  game = newGame();
  game.begin();
  for (var k = 0; k < FUSES.length; k++) {
    game.debugSetLine(FUSES[k].need[0], 3);
    game.debugSetLine(FUSES[k].need[1], 3);
  }
  if (game.debugGiveWings) game.debugGiveWings();
  var ok = game.debugGiveFuse(fu.id);
  if (!ok) { fails.push(fu.name + '：debugGiveFuse 返回 false'); continue; }
  if (game.debugGetFused() !== fu.id) fails.push(fu.name + '：fused 记录错误');

  var nan = 0, maxFrz = 0, maxWalls = 0;
  for (var n = 0; n < 600; n++) {
    if (game.getState() === 'levelup') { game.pickCard(0); continue; }
    var w = game.getWorld();
    game.setPointer(w.player.x, 1650, true);
    game.update(1 / 60);
    var c = game.debugFxCounters ? game.debugFxCounters() : { bolts: 0, sparks: 0, walls: 0, frz: 0 };
    if (c.frz > maxFrz) maxFrz = c.frz;
    if (c.walls > maxWalls) maxWalls = c.walls;
    var s = game.getStats();
    if (!isFinite(s.score) || !isFinite(s.energy)) nan++;
  }
  if (nan > 0) fails.push(fu.name + '：出现 ' + nan + ' 次 NaN');
  console.log('【' + fu.name + '】600 帧 · 冻结峰值 ' + maxFrz + ' · 火墙峰值 ' + maxWalls + ' · NaN ' + nan + ' · 结束 ' + game.getState());
}

console.log('');
if (fails.length) {
  console.log('!! 未通过：');
  for (var fi = 0; fi < fails.length; fi++) console.log('   - ' + fails[fi]);
  process.exit(1);
}
console.log('融合技验证通过：门槛正确（2 级不给、3 级必给），6 条配方各自跑 600 帧全部稳定。');
