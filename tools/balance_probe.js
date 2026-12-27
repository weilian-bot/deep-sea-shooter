/* 难度基准：同一套「会走位」的机器人，分别用【裸装 / 中配 / 满配】打不同关卡，
 * 看满配在深关到底是压着打还是照样吃力。
 *
 * 运行：node tools\balance_probe.js
 *
 * 三个档位的口径：
 *   裸装  = 新号，科技 0、战机 Lv0、身上没有装备
 *   中配  = 第 6 关左右的真实进度，科技各 2 级、战机 Lv4、6 件史诗但不成套
 *   满配  = 顶配，科技全满、战机 Lv10、六件传说·深潜套（6/6 机制全开）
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

/* 会走位的机器人（与 smoke.js 同款：躲弹幕 + 对准上方敌机） */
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

var ctx = makeCtx();
function makeCanvas() {
  var cv = { width: 1080, height: 607 };
  cv.getContext = function () { return ctx; };
  return cv;
}
var mainCanvas = makeCanvas();
ctx.canvas = mainCanvas;

function newGame() {
  var store = {};
  return DeepSea.createGame({
    canvas: mainCanvas,
    createCanvas: makeCanvas,
    height: 607,
    storage: { get: function (k) { return store[k] === undefined ? null : store[k]; }, set: function (k, v) { store[k] = v; } }
  });
}

function gear(game, tier) {
  if (tier === 'bare') return;
  if (tier === 'mid') {
    game.debugSetTech('gun', 2); game.debugSetTech('cd', 2);
    game.debugSetTech('hull', 1); game.debugSetTech('cap', 2); game.debugSetTech('mag', 2);
    game.debugSetShipLv(0, 4);
    for (var i = 0; i < 6; i++) game.debugSetEqLv(i, 4);
    // 六件史诗、两套混穿 → 各自只有 3 件，只有数值档
    game.debugEqSet(2);
    for (var j = 0; j < 6; j++) game.debugSetEqLv(j, 4);
    return;
  }
  // 满配
  game.debugMaxTech();
  game.debugSetShipLv(0, 10);
  game.debugEqSetOne(0, 3);          // 六件传说·深潜
  for (var k = 0; k < 6; k++) game.debugSetEqLv(k, 10);
}

/* 跑一局：返回 { 秒, 波, 命, 杀, 通关 } */
function runStage(stage, tier, seed) {
  Math.random = (function (s) {
    s = s % 2147483647; if (s <= 0) s += 2147483646;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483647; };   // 严格 < 1
  })(seed);

  DeepSea.CFG.lives = 5;
  var game = newGame();
  game.debugSetStage(stage);
  gear(game, tier);
  game.begin();

  var dt = 1 / 60;
  var frames = 240 * 60;        // 上限 240 秒：裸装打深关可能一关拖到 3 分钟以上，150 秒会误判成「卡死」
  var sec = 0, kills = 0, wasBoss = false;
  var sumEn = 0, peakEn = 0, bossFrames = 0, framesRun = 0;
  for (var f = 0; f < frames; f++) {
    var st = game.getState();
    if (st === 'levelup') {
      var cs = game.getCards();
      var st0 = game.getStats();
      var pick = 0, bestLv = -1;
      for (var c = 0; c < cs.length; c++) {
        var cur = st0.upgrade[cs[c].id] === undefined ? 0 : st0.upgrade[cs[c].id];
        if (cur > bestLv) { bestLv = cur; pick = c; }
      }
      game.pickCard(pick);
      continue;
    }
    if (st !== 'playing') break;
    var w = game.getWorld();
    var tg = think(w, 607);
    game.setPointer(tg.x, tg.y, true);
    game.update(dt);
    sec += dt;
    framesRun++;
    sumEn += w.enemies.length;
    if (w.enemies.length > peakEn) peakEn = w.enemies.length;
    if (game.getStats().boss) bossFrames++;
  }
  var gs = game.getStats();
  return {
    sec: sec,
    wave: gs.wave,
    lives: gs.lives,
    lv: gs.level,
    leaks: game.debugLeakCnt ? game.debugLeakCnt() : 0,
    kills: game.debugGetKills ? game.debugGetKills() : 0,
    win: game.debugWinFlag ? game.debugWinFlag() : false,
    avgEn: framesRun ? sumEn / framesRun : 0,
    peakEn: peakEn,
    bossSec: bossFrames / 60,
    dmg: game.debugGetDamage ? Math.round(game.debugGetDamage()) : 0,
    state: game.getState()
  };
}

var STAGES = [1, 5, 6, 10, 15, 20];
var TIERS = [['bare', '裸装'], ['mid', '中配'], ['full', '满配']];
// 可选：node tools\balance_probe.js 10 mid → 只跑第 10 关的中配，调数值时省时间
var argStage = parseInt(process.argv[2], 10);
var argTier = process.argv[3];
if (!isNaN(argStage)) STAGES = [argStage];
if (argTier) {
  var keep = [];
  for (var qi = 0; qi < TIERS.length; qi++) if (TIERS[qi][0] === argTier) keep.push(TIERS[qi]);
  if (keep.length) TIERS = keep;
}

console.log('难度基准 · 会走位的机器人 · 每格 2 局取平均 · 单局上限 150 秒');
console.log('');
var head = '关卡\t';
for (var t = 0; t < TIERS.length; t++) head += TIERS[t][1] + '（时长/命损/漏怪/Lv/同屏/Boss）\t';
console.log(head);
for (var s = 0; s < STAGES.length; s++) {
  var line = '第' + STAGES[s] + '关\t';
  for (var t2 = 0; t2 < TIERS.length; t2++) {
    var a = runStage(STAGES[s], TIERS[t2][0], 101 + s * 31 + t2 * 7);
    var b = runStage(STAGES[s], TIERS[t2][0], 707 + s * 31 + t2 * 7);
    var avgSec = (a.sec + b.sec) / 2;
    var winN = (a.win ? 1 : 0) + (b.win ? 1 : 0);
    var lifeMax0 = { bare: 5, mid: 7, full: 10 }[TIERS[t2][0]];
    var lifeLoss = (lifeMax0 - a.lives) + (lifeMax0 - b.lives);
    var avgLeak = (a.leaks + b.leaks) / 2;
    var tag = winN === 2 ? '通' : (winN === 1 ? '半' : '败');
    line += Math.round(avgSec) + 's' + tag
      + ' −' + (lifeLoss / 2).toFixed(1)
      + ' 漏' + Math.round(avgLeak)
      + ' Lv' + Math.round((a.lv + b.lv) / 2)
      + ' 屏' + ((a.avgEn + b.avgEn) / 2).toFixed(1)
      + ' B' + ((a.bossSec + b.bossSec) / 2).toFixed(0) + 's\t';
  }
  console.log(line);
}
console.log('');
console.log('（命损 = 平均掉几命；漏怪 = 跑到底部的怪；屏 = 平均同屏敌人数（越高越压得紧）；B = Boss 存活秒数）');
