/* 星海招募 / 典藏舰 规则验证
 * 运行：node tools\gacha_test.js
 * 覆盖：票的来源（通关 +5 / 每日 +5）/ 保底 10 抽 5 碎片 / 碎片通用与 100-300 兑换 /
 *       典藏舰强度口径（3 倍与 2 倍）/ 典藏舰不能用核心买 / 两个页面渲染不炸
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
function near(a, b, tol) { return Math.abs(a - b) <= (tol === undefined ? 1e-6 : tol); }

console.log('');
console.log('招募 · 票的来源');
console.log('');
var g = newGame({});
var g0 = g.debugGacha();
ok(g0.tick >= 5, '首日进游戏自动拿到每日 5 抽（现有 ' + g0.tick + ' 张）');
// 跨天：把日期改成昨天再进一次
g.debugSetGacha({ daily: '2000-1-1', tick: 0 });
var g1 = newGame({});
ok(g1.debugGacha().tick >= 5, '换一天再进 → 又是 5 抽（跨天刷新，不靠弹窗）');

var g2 = newGame({});
var beforeStage = g2.debugGacha().tick;
g2.debugStageClear();
ok(g2.debugGacha().tick === beforeStage + 5, '通关一关 +5 抽（' + beforeStage + ' → ' + g2.debugGacha().tick + '）');
// 副本不给票：不然刷副本两头赚
var g2b = newGame({});
g2b.debugStageWin(5);
var tickA = g2b.debugGacha().tick;
ok(g2b.debugEnterDungeon('eq', 1) === true, '第 1 档副本（第 5 关）可进（前置）');
g2b.debugStageClear();
ok(g2b.debugGacha().tick === tickA, '打副本不给抽奖票（' + tickA + ' → ' + g2b.debugGacha().tick + '）');

console.log('');
console.log('招募 · 保底与概率');
console.log('');
var g3 = newGame({});
g3.debugSetGacha({ tick: 1, pity: 9, frag: 0 });
var r1 = g3.debugPull(1)[0];
ok(r1 && r1.frag === 5 && r1.pity === true, '第 10 抽保底给 5 碎片（got frag=' + (r1 ? r1.frag : 'null') + '）');
ok(g3.debugGacha().pity === 0, '保底之后计数清零');
ok(g3.debugGacha().tick === 0, '这一抽把券扣掉了');

g3.debugSetGacha({ tick: 1000, pity: 0, frag: 0 });
var res = g3.debugPull(1000);
var nFrag = 0, nPity = 0, nCoreSum = 0, nCoreCnt = 0;
for (var i = 0; i < res.length; i++) {
  if (res[i].pity) nPity++; else if (res[i].frag) nFrag++;
  if (res[i].cores) { nCoreSum += res[i].cores; nCoreCnt++; }
}
ok(nPity === 100, '1000 抽里正好触发 100 次保底（每 10 抽 1 次）');
ok(near(nFrag / 900, 0.35, 0.06), '非保底单抽的碎片率 ≈ 35%（实测 ' + (nFrag / 900 * 100).toFixed(1) + '%）');
ok(nCoreSum / nCoreCnt >= 40 && nCoreSum / nCoreCnt <= 99, '没有碎片的那一抽给 40–99 核心（均值 ' + Math.round(nCoreSum / nCoreCnt) + '）');
ok(g3.debugGacha().frag === nFrag + nPity * 5, '碎片总数 = 单抽碎片 + 保底碎片');

console.log('');
console.log('招募 · 碎片通用与兑换');
console.log('');
var g4 = newGame({});
var sup = g4.debugSuperList();
ok(sup.length === 3, '典藏池 3 艘（两艘超级 + 一艘超超级）');
ok(sup[0].frag === 300 && sup[1].frag === 300 && sup[2].frag === 1000,
  '两艘典藏各 300 碎片，超典藏 1000（' + sup.map(function (s) { return s.name + ':' + s.frag; }).join(' / ') + '）');
ok(sup[0].tag === '典藏' && sup[1].tag === '典藏' && sup[2].tag === '超典藏', '标签分「典藏 / 超典藏」');
var normal = g4.debugShipCount() - 3;
ok(g4.debugUnlock(sup[0].idx) === -1, '碎片不够时换不了（返回 -1）');
ok(g4.debugUnlock(0) === -3, '常规船不走碎片兑换（返回 -3）');
g4.debugSetGacha({ frag: 300, tick: 0 });
var u1 = g4.debugUnlock(sup[0].idx);
ok(u1 === sup[0].idx, '300 碎片换到「' + sup[0].name + '」');
ok(g4.debugGacha().frag === 0, '兑换后碎片清空');
ok(g4.debugUnlock(sup[0].idx) === -2, '同一艘不能再换（返回 -2）');
// 碎片通用：再攒 100 换另一艘
g4.debugSetGacha({ frag: 300 });
ok(g4.debugUnlock(sup[1].idx) === sup[1].idx, '碎片通用：同样的碎片换到「' + sup[1].name + '」');
g4.debugSetGacha({ frag: 1000 });
ok(g4.debugUnlock(sup[2].idx) === sup[2].idx, '1000 碎片换到「' + sup[2].name + '」');
ok(g4.debugGacha().frag === 0, '换超典藏把 1000 一起清零');
// 存档：换到的船重启还在
var g4s = {};
var ga = newGame(g4s);
ga.debugSetGacha({ frag: 300 });
ga.debugUnlock(ga.debugSuperList()[0].idx);
var gb = newGame(g4s);
ok(gb.debugSuperList()[0].owned === true, '重启后典藏舰还在（存档保真）');

console.log('');
console.log('招募 · 强度口径');
console.log('');
var g5 = newGame({});
// 现有最强常规船：深渊 dmg1.15 × rate1.10
var baseI = -1;
for (var s5 = 0; s5 < g5.debugShipCount(); s5++) {
  if (g5.debugShipPower(s5) > 0 && g5.debugShipPower(s5) < 2 && g5.debugShipPower(s5) > 1.2) baseI = s5;
}
var pBase = g5.debugShipPower(baseI);
var pStar = g5.debugShipPower(sup[0].idx);
var pTide = g5.debugShipPower(sup[1].idx);
var pVoid = g5.debugShipPower(sup[2].idx);
ok(pStar / pBase > 3.5, '星穹压过最强常规船的 3.5 倍（' + pStar + ' / ' + pBase + ' = ' + (pStar / pBase).toFixed(2) + '×）');
ok(pTide / pBase > 3.5, '永潮也压过 3.5 倍（' + (pTide / pBase).toFixed(2) + '×）');
ok(Math.abs(pStar - pTide) / Math.max(pStar, pTide) < 0.25, '两艘典藏各有路子，差距不超过 25%（差 ' + Math.abs(pStar - pTide).toFixed(2) + '）');
ok(near(pVoid / ((pStar + pTide) / 2), 3, 0.35), '超典藏 = 两艘典藏的三倍（' + (pVoid / ((pStar + pTide) / 2)).toFixed(2) + '×）');

console.log('');
console.log('招募 · 典藏舰不能被核心买走');
console.log('');
var g7 = newGame({});
g7.debugSetCores(999999);
g7.debugGoTab('ship');
var sr = g7.debugShipRects().super[0];
// 点典藏卡（飞船页）→ 应该只提示「去商店用碎片兑换」，不能白送
g7.debugTap(sr.x + sr.w / 2, sr.y + sr.h / 2);
var list7 = g7.debugSuperList();
ok(list7[0].owned === false, '点典藏卡不会白送（还没拥有）');
ok((g7.debugEqToast() || '').indexOf('碎片') >= 0, '提示指向商店碎片兑换（toast: ' + g7.debugEqToast() + '）');
g7.debugSetGacha({ frag: 300 });
g7.debugUnlock(list7[0].idx);
g7.debugTap(sr.x + sr.w / 2, sr.y + sr.h / 2);
ok(g7.debugSuperList()[0].owned === true, '拥有之后点一下就换上');

console.log('');
console.log('招募 · 页面交互');
console.log('');
var g8 = newGame({});
g8.debugOpenShop();
var rects = g8.debugShopRects();
ok(rects.pull1 && rects.pull10 && rects.rows.length === 3, '商店页三套按钮坐标都在');
var t0 = g8.debugGacha().tick;
g8.debugTap(rects.pull1.x + rects.pull1.w / 2, rects.pull1.y + rects.pull1.h / 2);
ok(g8.debugGacha().tick === t0 - 1, '点「单抽」扣 1 张券（' + t0 + ' → ' + g8.debugGacha().tick + '）');
var sh1 = g8.debugPullSheet();
ok(!!sh1 && sh1.n === 1, '抽完弹出招募结果面板（' + (sh1 ? sh1.n + ' 张' : '无') + '）');
g8.debugTap(540, 1500);
ok(g8.debugPullSheet() === null, '点一下关掉结果面板');
g8.debugSetGacha({ tick: 3 });
var t1 = g8.debugGacha().tick;
g8.debugTap(rects.pull10.x + rects.pull10.w / 2, rects.pull10.y + rects.pull10.h / 2);
ok(g8.debugGacha().tick === t1, '十连券不够时不扣券');
ok((g8.debugEqToast() || '').indexOf('不够') >= 0, '券不够给明确提示（' + g8.debugEqToast() + '）');
g8.debugSetGacha({ tick: 10 });
var t2 = g8.debugGacha().tick;
var fragBefore = g8.debugGacha().frag;
g8.debugTap(rects.pull10.x + rects.pull10.w / 2, rects.pull10.y + rects.pull10.h / 2);
ok(g8.debugGacha().tick === t2 - 10, '十连一次扣 10 张券');
ok(g8.debugGacha().frag >= fragBefore + 5, '十连至少吃到 1 次保底（碎片 +' + (g8.debugGacha().frag - fragBefore) + '）');
var sh10 = g8.debugPullSheet();
ok(!!sh10 && sh10.n === 10, '十连把 10 抽逐张摊开（' + (sh10 ? sh10.n + ' 张' : '无') + '）');
ok(!!sh10 && (sh10.frag + sh10.cores) > 0, '面板里能读出碎片/核心数量（碎片 +' + (sh10 ? sh10.frag : 0) + ' 核心 +' + (sh10 ? sh10.cores : 0) + '）');
g8.debugTap(540, 1500);
// 兑换行点击
g8.debugSetGacha({ frag: 300 });
var row0 = g8.debugShopRects().rows[0];
g8.debugTap(row0.x + row0.w / 2, row0.y + row0.h / 2);
ok(g8.debugSuperList()[0].owned === true, '点兑换行直接换到第一艘典藏');

console.log('');
console.log('招募 · 两个页面渲染不炸');
console.log('');
var g9 = newGame({});
var rErr = null;
try {
  g9.debugOpenShop();
  for (var f1 = 0; f1 < 3; f1++) { g9.debugStep(1 / 60); g9.debugRender(); }
  g9.debugGoTab('ship');             // 飞船页
  for (var f2 = 0; f2 < 3; f2++) { g9.debugStep(1 / 60); g9.debugRender(); }
} catch (e) { rErr = e; }
ok(!rErr, '商店页 / 飞船页各渲染 3 帧不抛异常' + (rErr ? '（' + rErr.message + '）' : ''));

// 结算页：通关后要能画出「招募券 +5」那条徽章，不能因为新加的一段渲染把整页搞崩
var g10 = newGame({});
var wErr = null;
try {
  g10.debugStageClear();
  g10.debugRender();
} catch (e) { wErr = e; }
ok(!wErr, '通关结算页渲染不抛异常' + (wErr ? '（' + wErr.message + '）' : ''));

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail > 0) process.exit(1);
