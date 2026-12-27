/* 全流程回测：按玩家真实进度配装，让「会走位的机器人」把主线 9 关 +
 * 装备副本 4 档各打 2 局，给出通关率。
 * 运行：node tools\full_play_test.js
 *
 * 用法和一键自动战斗不同：机器人会躲弹幕、对准敌机、挑「同一条线」的卡堆等级，
 * 配装按关卡进度给（不是裸装打第 20 关），所以「打不过」才是难度问题，而不是没穿装备。
 */
var path = require('path');
var DeepSea = require(path.join(__dirname, '..', 'js', 'core.js'));

function makeCtx() {
  var grad = { addColorStop: function () { } };
  return {
    canvas: null, globalAlpha: 1, globalCompositeOperation: 'source-over',
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'top',
    save: function () { }, restore: function () { },
    beginPath: function () { }, closePath: function () { },
    moveTo: function () { }, lineTo: function () { }, quadraticCurveTo: function () { },
    arc: function () { }, ellipse: function () { }, rect: function () { },
    fill: function () { }, stroke: function () { },
    fillRect: function () { }, clearRect: function () { }, strokeRect: function () { },
    translate: function () { }, rotate: function () { }, scale: function () { },
    setTransform: function () { }, transform: function () { },
    drawImage: function () { }, fillText: function () { }, strokeText: function () { },
    measureText: function () { return { width: 10 }; },
    createLinearGradient: function () { return grad; },
    createRadialGradient: function () { return grad; },
    setLineDash: function () { }
  };
}
function makeGame() {
  var ctx = makeCtx();
  function makeCanvas() { var cv = { width: 1080, height: 607 }; cv.getContext = function () { return ctx; }; return cv; }
  var mainCanvas = makeCanvas();
  ctx.canvas = mainCanvas;
  var store = {};
  return DeepSea.createGame({
    canvas: mainCanvas, createCanvas: makeCanvas, height: 607,
    storage: { get: function (k) { return store[k] === undefined ? null : store[k]; }, set: function (k, v) { store[k] = v; } }
  });
}

function think(w, H) {
  var p = w.player, desiredX = p.x, desiredY = H - 300;
  var attrX = 0, attrW = 0, repX = 0, repY = 0;
  for (var i = 0; i < w.enemies.length; i++) {
    var e = w.enemies[i], dx = e.x - p.x, dy = e.y - p.y;
    var d = Math.sqrt(dx * dx + dy * dy) + 0.001;
    if (dy < -100) { var aw = 1 / (d + 80); if (e.isBoss) aw *= 3; attrX += e.x * aw; attrW += aw; }
    var danger = e.isBoss ? 340 : 200;
    if (d < danger) {
      var rw = (danger - d) / danger;
      repX += (dx < 0 ? 1 : -1) * rw * 1.6;
      repY += (dy < 0 ? rw * 1.2 : -rw * 1.0);
    }
  }
  for (var j = 0; j < w.ebullets.length; j++) {
    var b = w.ebullets[j], bx = b.x - p.x, by = b.y - p.y;
    var bd = Math.sqrt(bx * bx + by * by) + 0.001;
    if (bd < 190) { var bw = (190 - bd) / 190; repX += (bx < 0 ? 1 : -1) * bw * 2.2; }
  }
  if (attrW > 0) desiredX = attrX / attrW;
  desiredX += repX * 260; desiredY += repY * 120;
  return { x: Math.max(70, Math.min(1010, desiredX)), y: Math.max(300, Math.min(H - 90, desiredY)) + 110 };
}

function seedRandom(s) {
  Math.random = (function (n) {
    n = n % 2147483647; if (n <= 0) n += 2147483646;
    return function () { n = (n * 16807) % 2147483647; return (n - 1) / 2147483647; };   // 严格 < 1，和 Math.random 同区间
  })(s);
}

function kit(g, k) {
  if (!k) return;
  ['gun', 'cd', 'hull', 'mag', 'cap'].forEach(function (t) { g.debugSetTech(t, Math.min(5, k.tech || 0)); });
  if (k.ship) g.debugSetShipLv(0, Math.min(10, k.ship));
  if (k.rar !== undefined) g.debugEqSet(k.rar);
  if (k.eqLv) for (var i = 0; i < 6; i++) g.debugSetEqLv(i, k.eqLv);
}

function play(opts, seed) {
  seedRandom(seed);
  DeepSea.CFG.lives = 5;
  var g = makeGame();
  g.debugStageWin(20);
  kit(g, opts.kit);                        // 先配装：进局时 reset 才会把这套装备算进局内
  if (opts.dungeon) {
    if (!g.debugEnterDungeon(opts.dungeon, opts.tier)) return { bad: '进不去副本' };
  } else {
    g.debugSetStage(opts.stage);
    g.begin();
  }
  var frames = 0, nanBad = 0, bossFrames = 0, maxFrames = 250 * 60;
  for (; frames < maxFrames; frames++) {
    var st = g.getState();
    if (st === 'levelup') {
      var cs = g.getCards(), s0 = g.getStats(), pick = 0, best = -1;
      for (var c = 0; c < cs.length; c++) {
        var cur = s0.upgrade[cs[c].id] === undefined ? 0 : s0.upgrade[cs[c].id];
        if (cur > best) { best = cur; pick = c; }
      }
      g.pickCard(pick);
      continue;
    }
    if (st !== 'playing') break;
    var s1 = g.getStats();
    if (!isFinite(s1.level) || !isFinite(s1.wave) || !isFinite(s1.score)) nanBad++;
    var w = g.getWorld(), tg = think(w, 607);
    g.setPointer(tg.x, tg.y, true);
    g.update(1 / 60);
    if (g.getStats().boss) bossFrames++;
  }
  var s2 = g.getStats(), ds = g.debugDungeonState(), eq = g.debugEqInfo ? g.debugEqInfo() : {};
  return {
    state: g.getState(), win: !!ds.win, stage: s2.stage, level: s2.level, wave: s2.wave,
    score: s2.score, time: frames / 60, drops: ds.drops || 0, note: ds.note || '',
    nanBad: nanBad, bossSec: bossFrames / 60, cores: eq.cores === undefined ? -1 : eq.cores
  };
}

var pass = 0, fail = 0, warn = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ ' + msg); }
}

function trial(label, opts, runs) {
  var wins = 0, times = [], dead = 0, timeout = 0, nanos = 0, drops = 0;
  for (var r = 0; r < runs; r++) {
    var res = play(opts, 1234 + r * 977 + (opts.stage || 0) * 31 + (opts.tier || 0) * 13);
    if (res.bad) { console.log('  ✗ ' + label + ' ' + res.bad); fail++; return; }
    if (res.win) { wins++; times.push(res.time); drops += res.drops; }
    else if (res.state === 'over') dead++;
    else timeout++;
    nanos += res.nanBad;
  }
  var avg = times.length ? times.reduce(function (a, b) { return a + b; }, 0) / times.length : 0;
  var mark = wins === runs ? '✓' : (wins > 0 ? '·' : '▲');
  // 通关率只作报告：难度是设计取舍，不是 bug；崩溃 / NaN / 卡死才算失败
  if (timeout) { warn++; console.log('  ! ' + label + ' 有 ' + timeout + ' 局打满 250 秒仍未结束（Boss 磨不动？）'); }
  console.log('  ' + mark + ' ' + label + '  通关 ' + wins + '/' + runs +
    (avg ? '  平均 ' + avg.toFixed(0) + 's' : '') +
    (dead ? '  阵亡 ' + dead : '') +
    (timeout ? '  超时 ' + timeout : '') +
    (drops ? '  掉落 ' + drops + ' 件' : '') +
    (nanos ? '  ✗ NaN ' + nanos : ''));
  if (nanos) fail++;
  return { wins: wins, runs: runs, avg: avg };
}

console.log('主线 · 按进度配装，各关 2 局');
console.log('');
var mainPlan = [
  { stage: 1, kit: null },
  { stage: 3, kit: { tech: 1, ship: 1, rar: 0, eqLv: 1 } },
  { stage: 5, kit: { tech: 1, ship: 2, rar: 1, eqLv: 2 } },
  { stage: 7, kit: { tech: 2, ship: 2, rar: 1, eqLv: 2 } },
  { stage: 10, kit: { tech: 2, ship: 4, rar: 2, eqLv: 3 } },
  { stage: 13, kit: { tech: 3, ship: 4, rar: 2, eqLv: 4 } },
  { stage: 15, kit: { tech: 3, ship: 6, rar: 2, eqLv: 4 } },
  { stage: 18, kit: { tech: 4, ship: 8, rar: 2, eqLv: 5 } },
  { stage: 20, kit: { tech: 4, ship: 8, rar: 3, eqLv: 6 } }
];
mainPlan.forEach(function (p) { trial('第 ' + p.stage + ' 关', { stage: p.stage, kit: p.kit }, 2); });

console.log('');
console.log('装备副本 · 四个大关（难度 = 同关 ×2）');
console.log('');
var eqPlan = [
  { tier: 1, kit: { tech: 2, ship: 4, rar: 1, eqLv: 5 } },
  { tier: 2, kit: { tech: 3, ship: 6, rar: 2, eqLv: 6 } },
  { tier: 3, kit: { tech: 4, ship: 8, rar: 2, eqLv: 8 } },
  { tier: 4, kit: { tech: 5, ship: 10, rar: 3, eqLv: 10 } }
];
eqPlan.forEach(function (p) {
  var t = trial('第 ' + (p.tier * 5) + ' 关强化件（×2）', { dungeon: 'eq', tier: p.tier, kit: p.kit }, 2);
  if (t && t.wins > 0) ok(true, '第 ' + p.tier + ' 档可通关');
});

console.log('');
console.log('存档往返 · 品质区间自洽');
console.log('');
var store = {};
store['deepsea_meta_v1'] = JSON.stringify({
  cores: 100, tech: { gun: 1, cd: 0, hull: 0, mag: 0, cap: 0 }, gear: 0,
  ships: [0], ship: 0, bestStage: 6, clearMax: 5,
  eq: [{ v: 0.95, r: 1, lv: 2 }, { v: 0, r: -1 }],
  eqLock: [0, 0, 0, 0, 0, 0], core: 0, bestEndless: 0, stageWin: {},
  shipLv: [0, 0, 0, 0, 0, 0],
  bag: [{ slot: 0, v: 0.05, r: 3 }, { slot: 2, v: 0.30, r: 0 }],
  gachaTick: 0, frag: 0, pity: 0, dailyDay: '', dgSeenEq: 0
});var ctx = makeCtx();
function makeCanvas3() { var cv = { width: 1080, height: 607 }; cv.getContext = function () { return ctx; }; return cv; }
var mainCanvas3 = makeCanvas3(); ctx.canvas = mainCanvas3;
var gs = DeepSea.createGame({
  canvas: mainCanvas3, createCanvas: makeCanvas3, height: 607,
  storage: { get: function (k) { return store[k] === undefined ? null : store[k]; }, set: function (k, v) { store[k] = v; } }
});
var eqNow = gs.debugMetaEq(), bagNow = gs.debugBag();
ok(Math.abs(eqNow[0].v - 0.66) < 1e-6, '稀有件 0.95 → 夹回 0.66（' + eqNow[0].v + '）');
ok(Math.abs(bagNow[0].v - 0.92) < 1e-6, '传说件 0.05 → 抬到 0.92（' + bagNow[0].v + '）');
ok(Math.abs(bagNow[1].v - 0.30) < 1e-6, '普通件 0.30 → 原样保留（' + bagNow[1].v + '）');
ok(eqNow[0].lv === 2, '迁移不动等级（' + eqNow[0].lv + '）');
console.log('  · 迁移后稀有炮口实际加成 ' + Math.round(gs.debugEqStrength(0, eqNow[0]) * 100) + '%');

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail ? 1 : 0);
