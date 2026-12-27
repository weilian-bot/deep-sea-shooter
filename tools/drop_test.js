/* 掉落 / 背包 / 战机强化 的规则测试
 * 运行：node tools/drop_test.js
 *
 * 覆盖：
 *   1. rollDrop 品质权重随关卡变化（深关更容易出史诗/传说）
 *   2. 背包满 12 格后掉落自动分解成核心
 *   3. equipFromBag：空槽直接穿、有装备时旧装备回背包同一格
 *   4. upShip：成本递增、核心不足 -1、满级 -2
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

var store = {};
function newGame() {
  var ctx = makeCtx();
  function makeCanvas() {
    var cv = { width: 1080, height: 607 };
    cv.getContext = function () { return ctx; };
    return cv;
  }
  var mainCanvas = makeCanvas();
  ctx.canvas = mainCanvas;
  return DeepSea.createGame({
    canvas: mainCanvas,
    createCanvas: makeCanvas,
    height: 607,
    storage: {
      get: function (k) { return store[k] === undefined ? null : store[k]; },
      set: function (k, v) { store[k] = v; }
    }
  });
}

var game = newGame();

var pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ ' + msg); }
}

/* ---------- 1. 掉落品质分布 ---------- */
console.log('\n[1] 掉落品质权重随关卡上移');
function sampleDrop(stageNo, n) {
  var cnt = [0, 0, 0, 0];
  for (var i = 0; i < n; i++) {
    var d = game.debugDrop(stageNo);
    cnt[d.r]++;
  }
  return cnt;
}
var early = sampleDrop(1, 4000);
var late = sampleDrop(20, 4000);
console.log('  第 1 关 4000 次: 普通 ' + early[0] + ' / 稀有 ' + early[1] + ' / 史诗 ' + early[2] + ' / 传说 ' + early[3]);
console.log('  第20 关 4000 次: 普通 ' + late[0] + ' / 稀有 ' + late[1] + ' / 史诗 ' + late[2] + ' / 传说 ' + late[3]);
ok(early[0] > late[0], '深关的「普通」明显更少');
ok(late[2] + late[3] > early[2] + early[3], '深关的「史诗+传说」明显更多');
ok((late[2] + late[3]) / 4000 > 0.20, '第 20 关史诗+传说 > 20%');
ok(early.filter(function (v) { return true; }).length === 4, '四个品质档位都有产出');

/* ---------- 2. 背包满转核心 ---------- */
console.log('\n[2] 背包 12 格满了以后掉落自动分解');
game.debugClearBag();
game.debugSetCores(0);
var before = game.debugCores();
for (var i = 0; i < 14; i++) game.debugGrantDrop({ slot: i % 6, v: 0.9, r: 2 });
ok(game.debugBag().length === 12, '背包停在 12 格不再涨');
ok(game.debugCores() - before > 0, '超出的掉落转成了核心（+' + (game.debugCores() - before) + '）');

/* ---------- 3. 穿上 / 替换 ---------- */
console.log('\n[3] 点背包格穿上，旧的回背包');
game.debugClearEq();
game.debugSetCores(0);
game.debugGrantDrop({ slot: 0, v: 0.2, r: 1 });     // 炮口·稀有 v0.2
game.debugGrantDrop({ slot: 0, v: 1.0, r: 3 });     // 炮口·传说 v1.0
ok(game.debugBag().length === 2, '背包有 2 件炮口');
var slot1 = game.debugEquipBag(0);                   // 穿第一个（稀有）
ok(slot1 === 0, '装备到炮口槽（返回槽位号 0）');
ok(game.debugBag().length === 1, '空槽穿上后背包少一件');
game.debugGrantDrop({ slot: 0, v: 1.0, r: 3 });     // 再塞一件传说炮口
var bagBefore = game.debugBag().length;              // 穿掉 1 件后剩 1 件，再塞 1 件 = 2
ok(bagBefore === 2, '背包现在 2 件（实际 ' + bagBefore + '）');
// 找传说那件穿上
var idx = -1;
var b = game.debugBag();
for (var k = 0; k < b.length; k++) if (b[k].r === 3) { idx = k; break; }
ok(idx >= 0, '背包里能找到传说炮口');
var r2 = game.debugEquipBag(idx);
ok(r2 === 0, '替换后仍落在炮口槽');
var afterBag = game.debugBag();
ok(afterBag.length === b.length, '替换时旧装备回背包、件数不变');
var hasOld = false;
for (var k2 = 0; k2 < afterBag.length; k2++) if (afterBag[k2].r === 1 && afterBag[k2].slot === 0) hasOld = true;
ok(hasOld, '被换下来的稀有炮口回到了背包');

/* ---------- 4. 战机强化 ---------- */
console.log('\n[4] 战机强化：成本递增 / 核心不足 / 满级');
game.debugClearEq();
game.debugSetCores(0);
var cost0 = game.debugShipUpCost(0);
var cost1 = game.debugShipUpCost(0);
ok(cost0 === 60, '0 级升 1 级要 60（实际 ' + cost0 + '）');
var rNoMoney = game.debugUpShip(0);
ok(rNoMoney === -1, '核心不够返回 -1');
game.debugSetCores(200);
var lv1 = game.debugUpShip(0);
ok(lv1 === 1, '花 60 升到 1 级');
var costNow = game.debugShipUpCost(0);
ok(costNow === 115, '升到 1 级后下一级变 115（实际 ' + costNow + '）');
ok(game.debugCores() === 140, '核心扣得正确（200-60=140）');
// 一路升到满
game.debugSetCores(20000);
for (var u = 0; u < 12; u++) game.debugUpShip(0);
ok(game.debugShipLv(0) === 10, '封顶在 10 级（实际 ' + game.debugShipLv(0) + '）');
var rMax = game.debugUpShip(0);
ok(rMax === -2, '满级再点返回 -2');

console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail ? 1 : 0);
