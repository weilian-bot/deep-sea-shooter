/* 副本（装备副本）规则验证
 * 运行：node tools\dungeon_test.js
 * 覆盖：解锁规则 / 1.25 倍强度 / 特性同步强化 / 存档保真 / 通关不推主线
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
function newGame(store) {
  var ctx = makeCtx();
  function makeCanvas() {
    var cv = { width: 1080, height: 607 };
    cv.getContext = function () { return ctx; };
    return cv;
  }
  var mainCanvas = makeCanvas();
  ctx.canvas = mainCanvas;
  var st = store || {};
  return DeepSea.createGame({
    canvas: mainCanvas,
    createCanvas: makeCanvas,
    height: 607,
    storage: {
      get: function (k) { return st[k] === undefined ? null : st[k]; },
      set: function (k, v) { st[k] = v; }
    }
  });
}

var pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ ' + msg); }
}

var store = {};
var g = newGame(store);

console.log('副本 · 解锁规则');
console.log('');
// 全新档：一关没通，全锁
ok(g.debugBestStage() === 1, '新档 bestStage = 1');
ok(g.debugDungeonOpen('eq', 1) === false, '装备副本第 1 档未解锁（第 5 关还没通）');
// 通关到第 5 关
g.debugStageWin(5);
ok(g.debugDungeonOpen('eq', 1) === true, '通关第 5 关 → 装备副本第 1 档解锁');
ok(g.debugDungeonOpen('eq', 2) === false, '第 2 档（第 10 关）仍未解锁');

console.log('');
console.log('副本 · 强度 1.25 倍');
console.log('');
// 同一件底子：q=1 vs q=1.25，强度必须正好差 1.25
var base = { v: 0.7, r: 2, lv: 0 };
var plain = g.debugEqStrength(0, { v: base.v, r: base.r, lv: 0, q: 1 });
var strong = g.debugEqStrength(0, { v: base.v, r: base.r, lv: 0, q: 1.25 });
ok(Math.abs(strong / plain - 1.25) < 1e-6, '同底子副本件强度 = 主线件 ×1.25（' +
  plain.toFixed(4) + ' → ' + strong.toFixed(4) + '）');

// 掉落 60 次：倍率都在、来源层数都记着（品质不做额外保底，分布与主线一致）
var badQ = 0, badDn = 0;
for (var i = 0; i < 60; i++) {
  var d = g.debugRollDungeon(7);
  if (!(Math.abs(d.q - 1.25) < 1e-6)) badQ++;
  if (d.dn !== 7) badDn++;
}
ok(badQ === 0, '副本掉落全部带 ×1.25 倍率（60 次）');
ok(badDn === 0, '副本掉落记录了来源层数（60 次）');

// 副本件的强度全部来自 q，所以「品质 / 数值分布必须与主线一致」——
// 分布一致 + 单件精确 1.25，综合倍率才真的是 1.25（不做保底，避免叠成 1.5）
var cntP = [0, 0, 0, 0], cntD = [0, 0, 0, 0], vP = 0, vD = 0, N = 3000;
for (var j = 0; j < N; j++) {
  var a1 = g.debugRollDrop(7), a2 = g.debugRollDungeon(7);
  cntP[a1.r]++; cntD[a2.r]++; vP += a1.v; vD += a2.v;
}
var maxGap = 0;
for (var q2 = 0; q2 < 4; q2++) maxGap = Math.max(maxGap, Math.abs(cntD[q2] / N - cntP[q2] / N));
ok(maxGap < 0.05, '品质分布与主线一致（' + N + ' 次，最大档位偏差 ' + (maxGap * 100).toFixed(1) + ' 个百分点）');
ok(Math.abs(vD / N - vP / N) < 0.05, '数值分布与主线一致（平均 v ' + (vP / N).toFixed(2) + ' vs ' + (vD / N).toFixed(2) + '）');

console.log('');
console.log('副本 · 特性也跟着强化');
console.log('');
// 炮口 slot0 的 1 号词缀是「超载 +15% 威力」，pct 型不会被取整
// 用 debugForceEq 穿上一件，再读特性
g.debugForceEq(0, { v: 0.6, r: 1, lv: 0, ak: 1, q: 1, st: -1, sl: 7 });
var af1 = g.debugAffixOf(0);
g.debugForceEq(0, { v: 0.6, r: 1, lv: 0, ak: 1, q: 1.25, st: -1, sl: 7 });
var af125 = g.debugAffixOf(0);
ok(af1 && af125, '两件都读到了特性');
if (af1 && af125) {
  ok(Math.abs(af125.m / af1.m - 1.25) < 1e-6,
    '特性强度同样 ×1.25（' + af1.txt + ' → ' + af125.txt + '）');
}
g.debugClearEq();

console.log('');
console.log('副本 · 洗练 / 穿脱不丢强化');
console.log('');
// 穿上一件副本件，洗一次再采用，q 必须还在
g.debugGiveCores(9999);
g.debugGiveDrop({ slot: 2, v: 0.8, r: 2, lv: 3, st: 3, sl: 7, ak: 1, q: 1.25, dn: 7 });
g.debugEqTap('bag', 0);
var worn = g.debugMetaEq()[2];
ok(Math.abs((worn.q || 1) - 1.25) < 1e-6, '背包 → 身上：强化倍率跟着走（q=' + worn.q + '）');
ok((worn.lv || 0) === 3, '背包 → 身上：装备等级跟着走');
ok(worn.st === 3, '背包 → 身上：套装归属没丢');
g.debugEqReroll(2);
g.debugEqAccept(2);
var afterWash = g.debugMetaEq()[2];
ok(Math.abs((afterWash.q || 1) - 1.25) < 1e-6, '洗练采用后仍是强化件（q=' + afterWash.q + '）');
ok(afterWash.dn === 7, '洗练采用后仍记得来自第 7 层');

console.log('');
console.log('副本 · 存档保真');
console.log('');
var g2 = newGame(store);   // 同一份存储，模拟重启
var eq2 = g2.debugMetaEq()[2];
ok(Math.abs((eq2.q || 1) - 1.25) < 1e-6, '重启后强化倍率还在（q=' + eq2.q + '）');
ok((eq2.lv || 0) === afterWash.lv, '重启后装备等级还在');
ok(eq2.st === afterWash.st, '重启后套装归属还在');

console.log('');
console.log('副本 · 通关结算');
console.log('');
var g4 = newGame({});
g4.debugStageWin(5);                    // 第 5 关已通
var bsBefore = g4.debugBestStage();
ok(g4.debugEnterDungeon('eq', 1) === true, '第 1 档（第 5 关）可以进');
var ds = g4.debugDungeonState();
ok(ds.dungeon && ds.dungeon.kind === 'eq' && ds.dungeon.tier === 1, '本局标记为装备副本第 1 档');
ok(ds.stage === 5, '副本实际打的是第 5 关（难度按这一关 ×2）');
g4.debugStageClear();
ds = g4.debugDungeonState();
ok(ds.drops === 3, '装备副本通关掉 3 件');
ok(ds.note.indexOf('装备副本') >= 0, '结算文案标注了装备副本');
ok(g4.debugBestStage() === bsBefore, '打副本不推进主线进度（' + bsBefore + ' → ' + g4.debugBestStage() + '）');
var bagAll = g4.debugBag();
var allStrong = bagAll.length === 3 && bagAll.every(function (it) { return Math.abs((it.q || 1) - 1.25) < 1e-6; });
ok(allStrong, '掉进背包的 3 件都是强化件');

// 未解锁不能进
var g6 = newGame({});
ok(g6.debugEnterDungeon('eq', 4) === false, '未解锁的档位进不去（返回 false）');

console.log('');
console.log('副本 · 难度 2 倍');
console.log('');
// 同一个关卡：主线进一次、副本进一次，血量倍率应当刚好 2 倍
var g7 = newGame({});
g7.debugSetStage(5);
g7.begin();
var hpPlain = g7.debugHpMul();
g7.debugStageWin(5);
g7.debugEnterDungeon('eq', 1);
var hpDg = g7.debugHpMul();
ok(Math.abs(hpDg / hpPlain - 2) < 1e-6,
  '装备副本血量 = 同关卡 ×2（' + hpPlain.toFixed(2) + ' → ' + hpDg.toFixed(2) + '）');

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail > 0) process.exit(1);
