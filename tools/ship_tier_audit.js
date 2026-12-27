/* 八艘飞船「获取难度 vs 实战强度」审计
 * 1) 面板 DPS（dmg × rate）
 * 2) 单靶 12 秒：1 只超高血靶，测单体
 * 3) 散靶 12 秒：8 只超高血靶铺开，测多目标/扇形
 * 4) 大招 4 秒：清场后摆 3 只靶，强制开大，测爆发
 * 5) 第 10 关实战：同机器人、同种子、同样不配装备，测真实推图
 *
 * 运行：node tools\ship_tier_audit.js
 * 这个脚本只读游戏逻辑，不改数值。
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
    createRadialGradient: function () { return grad; },
    clip: function () { }, setLineDash: function () { }
  };
}

var ctx = makeCtx();
function makeCanvas() {
  var cv = { width: 1080, height: 607 };
  cv.getContext = function () { return ctx; };
  return cv;
}
var mainCanvas = makeCanvas();
ctx.canvas = mainCanvas;

function newGame(store) {
  store = store || {};
  return DeepSea.createGame({
    canvas: mainCanvas, createCanvas: makeCanvas, height: 607,
    storage: {
      get: function (k) { return store[k] === undefined ? null : store[k]; },
      set: function (k, v) { store[k] = v; }
    }
  });
}

function seedRandom(seed) {
  var s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483647; };
}

var SHIPS = [
  { i: 0, name: '深潜者', tag: '初始', cost: 0, req: 1, frag: 0 },
  { i: 1, name: '猎杀者', tag: '速攻', cost: 520, req: 3, frag: 0 },
  { i: 2, name: '灯鲸', tag: '追踪', cost: 1400, req: 8, frag: 0 },
  { i: 3, name: '巨口', tag: '重炮', cost: 3200, req: 14, frag: 0 },
  { i: 4, name: '深渊', tag: '终阶', cost: 6500, req: 20, frag: 0 },
  { i: 5, name: '星穹', tag: '典藏', cost: 0, req: 0, frag: 300 },
  { i: 6, name: '永潮', tag: '典藏', cost: 0, req: 0, frag: 300 },
  { i: 7, name: '深渊意志', tag: '超典藏', cost: 0, req: 0, frag: 1000 }
];

function arenaDamage(idx, count, wide, sec, rounds) {
  var total = 0;
  for (var r = 0; r < rounds; r++) {
    Math.random = seedRandom(10007 + r * 7919 + idx * 131);
    var g = newGame();
    DeepSea.CFG.lives = 20;
    g.debugSetShip(idx);
    g.debugSetStage(1);
    g.begin();
    g.debugArena(count, 99999, false, wide);
    var before = g.debugGetDamage();
    var px = g.getWorld().player.x;
    for (var f = 0; f < sec * 60; f++) {
      if (g.getState() === 'levelup') { g.pickCard(0); continue; }
      if (g.getState() !== 'playing') break;
      g.setPointer(px, 1650, true);
      g.update(1 / 60);
      if (f % 120 === 119) g.debugArena(count, 99999, false, wide);
    }
    total += (g.debugGetDamage() - before);
  }
  return total / rounds;
}

function ultDamage(idx) {
  Math.random = seedRandom(77003 + idx * 997);
  var g = newGame();
  DeepSea.CFG.lives = 20;
  g.debugSetShip(idx);
  g.debugSetStage(1);
  g.begin();
  // 先让游戏跑 1 秒，确保大招状态初始化，然后清场换 3 只固定靶
  g.setPointer(540, 1500, true);
  for (var f = 0; f < 60; f++) {
    if (g.getState() === 'levelup') { g.pickCard(0); continue; }
    if (g.getState() !== 'playing') break;
    g.update(1 / 60);
  }
  if (g.debugClearEnemies) g.debugClearEnemies();
  g.debugSpawnDummy(400, 300, 600);
  g.debugSpawnDummy(400, 540, 520);
  g.debugSpawnDummy(400, 780, 600);
  g.update(1 / 60);
  var before = g.debugGetDamage();
  g.debugFireUlt();
  for (var u = 0; u < 240; u++) {
    if (g.getState() === 'levelup') { g.pickCard(0); continue; }
    if (g.getState() !== 'playing') break;
    g.update(1 / 60);
  }
  return g.debugGetDamage() - before;
}

/* 与 balance_probe/smoke 同款的走位机器人 */
function think(w, H) {
  var p = w.player;
  var desiredX = p.x, desiredY = H - 300;
  var attrX = 0, attrW = 0, repX = 0, repY = 0;
  for (var i = 0; i < w.enemies.length; i++) {
    var e = w.enemies[i];
    var dx = e.x - p.x, dy = e.y - p.y;
    var d = Math.sqrt(dx * dx + dy * dy) + 0.001;
    if (dy < -100) {
      var aw = 1 / (d + 80);
      if (e.isBoss) aw *= 3;
      attrX += e.x * aw; attrW += aw;
    }
    var danger = e.isBoss ? 340 : 200;
    if (d < danger) {
      var rw = (danger - d) / danger;
      repX += (dx < 0 ? 1 : -1) * rw * 1.6;
      if (dy < 0) repY += rw * 1.2;
      else repY -= rw * 1.0;
    }
  }
  for (var j = 0; j < w.ebullets.length; j++) {
    var b = w.ebullets[j];
    var bx = b.x - p.x, by = b.y - p.y;
    var bd = Math.sqrt(bx * bx + by * by) + 0.001;
    if (bd < 190) {
      var bw = (190 - bd) / 190;
      repX += (bx < 0 ? 1 : -1) * bw * 2.2;
    }
  }
  if (attrW > 0) desiredX = attrX / attrW;
  desiredX += repX * 260;
  desiredY += repY * 120;
  desiredX = Math.max(70, Math.min(1010, desiredX));
  desiredY = Math.max(300, Math.min(H - 90, desiredY));
  return { x: desiredX, y: desiredY + 110 };
}

function gearMid(g, idx) {
  g.debugSetTech('gun', 2); g.debugSetTech('cd', 2);
  g.debugSetTech('hull', 1); g.debugSetTech('cap', 2); g.debugSetTech('mag', 2);
  g.debugSetShipLv(idx, 4);
  g.debugEqSet(2);
  for (var i = 0; i < 6; i++) g.debugSetEqLv(i, 4);
}

function stageRun(idx, stage, maxSec, mid) {
  Math.random = seedRandom(55001 + stage * 97 + idx * 313);
  var g = newGame();
  DeepSea.CFG.lives = 5;
  g.debugSetShip(idx);
  g.debugSetStage(stage);
  if (mid) gearMid(g, idx);
  g.begin();
  var sec = 0;
  for (var f = 0; f < maxSec * 60; f++) {
    var st = g.getState();
    if (st === 'levelup') {
      g.pickCard(0);
      continue;
    }
    if (st !== 'playing') break;
    var w = g.getWorld();
    var tg = think(w, 607);
    g.setPointer(tg.x, tg.y, true);
    g.update(1 / 60);
    sec += 1 / 60;
  }
  var gs = g.getStats();
  return {
    sec: sec, damage: Math.round(g.debugGetDamage()), kills: g.debugGetKills(),
    win: !!g.debugWinFlag(), wave: gs.wave, lives: gs.lives, lv: gs.level
  };
}

console.log('八艘飞船 · 获取门槛与强度对照');
console.log('（面板 = dmg × rate；单靶/散靶 = 12 秒纯弹道输出，多次平均；大招 = 4 秒含自动射击的总伤害）\n');

var rows = [];
for (var k = 0; k < SHIPS.length; k++) {
  var s = SHIPS[k];
  var g = newGame();
  var panel = g.debugShipPower(s.i);
  var single = arenaDamage(s.i, 1, false, 12, 3);
  var multi = arenaDamage(s.i, 8, true, 12, 3);
  var ult = ultDamage(s.i);
  rows.push({ s: s, panel: panel, single: single, multi: multi, ult: ult });
}

var basePanel = rows[0].panel;
var baseSingle = rows[0].single;
var baseMulti = rows[0].multi;
var baseUlt = rows[0].ult;

console.log('飞船\t门槛\t\t面板DPS\t单靶\t散靶8\t大招4s');
for (var r = 0; r < rows.length; r++) {
  var x = rows[r], s2 = x.s;
  var gate = s2.frag ? (s2.frag + ' 碎片') : (s2.cost ? ('◈' + s2.cost + ' / 第' + s2.req + '关') : '初始');
  console.log(
    s2.name + '\t' + gate + '\t\t' +
    x.panel.toFixed(2) + '\t' +
    Math.round(x.single) + '\t' +
    Math.round(x.multi) + '\t' +
    Math.round(x.ult)
  );
}

console.log('\n相对深潜者：');
console.log('飞船\t面板\t单靶\t散靶8\t大招');
for (var r2 = 0; r2 < rows.length; r2++) {
  var y = rows[r2];
  console.log(
    y.s.name + '\t' +
    ((y.panel / basePanel - 1) * 100).toFixed(0) + '%\t' +
    ((y.single / baseSingle - 1) * 100).toFixed(0) + '%\t' +
    ((y.multi / baseMulti - 1) * 100).toFixed(0) + '%\t' +
    ((y.ult / baseUlt - 1) * 100).toFixed(0) + '%'
  );
}

console.log('\n第 10 关实战（裸装、机体 Lv0、机器人同种子、上限 150 秒）：');
console.log('飞船\t结果\t\t秒\t伤害\t击杀\t波次\t命');
for (var r3 = 0; r3 < rows.length; r3++) {
  var z = stageRun(rows[r3].s.i, 10, 150, false);
  console.log(
    rows[r3].s.name + '\t' + (z.win ? '通关' : '失败') + '\t\t' +
    z.sec.toFixed(1) + '\t' + z.damage + '\t' + z.kills + '\t' + z.wave + '\t' + z.lives
  );
}

console.log('\n第 10 关实战（中配：科技 2 级、机体 Lv4、六件史诗 Lv4、不成套）：');
console.log('飞船\t结果\t\t秒\t伤害\t击杀\t波次\t命');
for (var r4 = 0; r4 < rows.length; r4++) {
  var z2 = stageRun(rows[r4].s.i, 10, 150, true);
  console.log(
    rows[r4].s.name + '\t' + (z2.win ? '通关' : '失败') + '\t\t' +
    z2.sec.toFixed(1) + '\t' + z2.damage + '\t' + z2.kills + '\t' + z2.wave + '\t' + z2.lives
  );
}
