/* 福利系统回归：每日奖励 / 新手七天 / 典藏体验卡（每 50 抽、2 小时、到期退回）
 * 运行：node tools\gift_test.js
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
    setTransform: function () { }, drawImage: function () { },
    fillText: function () { }, strokeText: function () { },
    measureText: function () { return { width: 10 }; },
    createLinearGradient: function () { return grad; },
    createRadialGradient: function () { return grad; },
    clip: function () { }, setLineDash: function () { }
  };
}
var ctx = makeCtx();
var mainCanvas = { width: 1080, height: 607, getContext: function () { return ctx; } };
ctx.canvas = mainCanvas;

function newGame() {
  return DeepSea.createGame({
    canvas: mainCanvas, createCanvas: function () { return { width: 1080, height: 607, getContext: function () { return ctx; } }; },
    height: 607,
    storage: { get: function () { return null; }, set: function () { } }
  });
}

var pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  (' + extra + ')' : '')); }
}
function dayStr(offset) {
  var d = new Date();
  d.setDate(d.getDate() + offset);
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

console.log('每日奖励');
(function () {
  var g = newGame();
  var b = g.debugGift();
  ok(b.dailyReady === true, '新号当天就能领每日奖励');
  var core0 = b.cores, tick0 = b.tick;
  ok(g.debugClaimDaily() === true, '领取成功');
  var a = g.debugGift();
  ok(a.cores === core0 + 150, '核心 +150', core0 + ' → ' + a.cores);
  ok(a.tick === tick0 + 3, '招募券 +3', tick0 + ' → ' + a.tick);
  ok(g.debugClaimDaily() === false, '同一天不能领第二次');
  // 跨天：把领取日期改成昨天，再领一次
  g.debugSetDailyClaim(dayStr(-1));
  ok(g.debugGift().dailyReady === true, '跨一天后又可领');
  var c0 = g.debugGift().cores;
  g.debugClaimDaily();
  ok(g.debugGift().cores === c0 + 150, '第二天照常入账');
})();

console.log('新手七天');
(function () {
  var g = newGame();
  var b = g.debugGift();
  ok(b.dayNo === 1, '注册当天算第 1 天', 'dayNo=' + b.dayNo);
  ok(b.newbieLeft >= 1, '第 1 天可领');
  ok(g.debugClaimNewbie(2) === false, '第 2 天当天还没开');
  var c0 = g.debugGift().cores, t0 = g.debugGift().tick, k0 = g.debugGift().trialCard;
  ok(g.debugClaimNewbie(1) === true, '领第 1 天');
  var a1 = g.debugGift();
  ok(a1.cores === c0 + 200 && a1.tick === t0 + 2, '第 1 天：核心 +200、券 +2');
  ok(a1.trialCard === k0 + 1, '第 1 天带 1 张体验卡', 'card=' + a1.trialCard);
  ok(a1.trialShip === -1 && a1.trialRemain === 0, '新手卡也不自动计时');
  ok(g.debugClaimNewbie(1) === false, '同一天不能重复领');
  // 注册改成 4 天前 → 第 5 天
  g.debugSetJoined(dayStr(-4));
  var a2 = g.debugGift();
  ok(a2.dayNo === 5, '第 5 天解锁', 'dayNo=' + a2.dayNo);
  ok(g.debugClaimNewbie(7) === false, '第 7 天还锁着');
  var k1 = g.debugGift().trialCard;
  ok(g.debugClaimNewbie(2) === true, '领第 2 天');
  ok(g.debugGift().trialCard === k1, '第 2 天没有体验卡', 'card=' + g.debugGift().trialCard);
  ok(g.debugClaimNewbie(3) === true, '领第 3 天（隔天一张卡）');
  ok(g.debugGift().trialCard === k1 + 1, '第 3 天送 1 张', 'card=' + g.debugGift().trialCard);
  ok(g.debugClaimNewbie(4) === true, '领第 4 天（带碎片）');
  ok(g.debugGift().frag >= 20, '第 4 天给 20 碎片');
  g.debugSetJoined(dayStr(-6));
  ok(g.debugGift().dayNo === 7, '第 7 天全开');
  var k2 = g.debugGift().trialCard;
  ok(g.debugClaimNewbie(5) === true, '领第 5 天');
  ok(g.debugGift().trialCard === k2 + 1, '第 5 天再送 1 张（D1/D3/D5 共 3 张）', 'card=' + g.debugGift().trialCard);
  ok(g.debugClaimNewbie(6) === true, '领第 6 天');
  ok(g.debugGift().trialCard === k2 + 1, '第 6 天不再给卡', 'card=' + g.debugGift().trialCard);
  var f0 = g.debugGift().cores;
  ok(g.debugClaimNewbie(7) === true, '领第 7 天大礼');
  var a3 = g.debugGift();
  ok(a3.cores === f0 + 900 && a3.frag >= 45, '第 7 天：核心 +900、碎片 +45');
  ok(g.debugClaimNewbie(7) === false, '第 7 天不能重复领');
})();

console.log('典藏体验卡');
(function () {
  var g = newGame();
  g.debugSetGacha({ tick: 60, frag: 0 });
  g.debugSetPullTotal(49);
  ok(g.debugGift().nextIn === 1, '差 1 抽到 50');
  g.debugPull(1);
  ok(g.debugGift().pullTotal === 50, '累计抽数记到 50');
  ok(g.debugGift().trialCard === 1, '满 50 抽发 1 张体验卡');
  ok(g.debugGift().trialShip === -1 && g.debugGift().trialEnd === 0, '没领取前不计时（还是待领取）');
  ok(g.debugGift().nextIn === 50, '下一个 50 抽重新计');
  ok(g.debugStartTrial(7) === -2, '超典藏不参与体验（只能 5/6）');
  var r = g.debugStartTrial(5);
  ok(r === 5, '选星穹开始体验', 'ret=' + r);
  var a = g.debugGift();
  ok(a.trialShip === 5 && a.ship === 5, '体验舰直接换上');
  ok(a.trialCard === 0, '用卡时扣掉一张');
  ok(a.trialRemain > 7100 * 1000, '体验时长 2 小时', Math.round(a.trialRemain / 60000) + ' 分钟');
  ok(a.owned5 === true && a.owned6 === false, '体验期内算可用');
  // 上帝模式：直接跳到 2 小时后
  ok(g.debugExpireTrial() === true, '到点自动结束体验');
  var b = g.debugGift();
  ok(b.trialShip === -1 && b.ship === 0, '到期换回原舰', 'ship=' + b.ship);
  ok(b.owned5 === false, '过期后不能再用');
  ok(g.debugStartTrial(5) === -1, '卡已用掉，没卡不能开体验');
  // 再攒到 100 抽 → 第二张
  g.debugPull(50);
  ok(g.debugGift().trialCard === 1, '第二个 50 抽再发一张');
  ok(g.debugStartTrial(6) === 6, '第二张可以选永潮');
  ok(g.debugGift().owned6 === true, '永潮体验中');
  // 已经永久拥有的船不该浪费卡
  g.debugSetGacha({ frag: 300 });
  g.debugUnlock(5);
  ok(g.debugGift().owned5 === true, '星穹兑换成永久');
  ok(g.debugStartTrial(5) === -3, '永久拥有的船不能拿体验卡');
  // 换船：体验舰和非体验舰之间来回切
  g.debugSetShip(4);
  ok(g.debugGift().ship === 4, '换回常驻深渊');
})();

console.log('体验卡可以攒着不领');
(function () {
  var g = newGame();
  g.debugSetGacha({ tick: 120 });
  g.debugSetPullTotal(50);          // 第一张已到手（待领）
  g.debugSetTrialCard(1);
  ok(g.debugGift().trialCard === 1, '第 1 张待领');
  g.debugPull(50);                  // 打到 100
  ok(g.debugGift().trialCard === 2, '第 2 张也攒在待领里', 'card=' + g.debugGift().trialCard);
  ok(g.debugGift().trialShip === -1 && g.debugGift().trialRemain === 0, '两张都没领，一个计时都不走');
  g.debugStartTrial(5);
  ok(g.debugGift().trialCard === 1, '领一张少一张');
  ok(g.debugGift().trialRemain > 7000 * 1000, '点下去那一刻才开始 2 小时');
  g.debugExpireTrial();
  ok(g.debugGift().trialCard === 1, '过期不会把另一张也吃掉');
  ok(g.debugStartTrial(6) === 6, '剩下那张可以换永潮');
})();

console.log('体验期里练的等级要留住');
(function () {
  var g = newGame();
  g.debugSetGacha({ tick: 60 });
  g.debugSetPullTotal(49);
  g.debugPull(1);
  g.debugStartTrial(5);
  g.debugSetCores(5000);
  var lv0 = g.debugShipLv(5);
  g.debugUpShip(5);
  g.debugUpShip(5);
  var lv1 = g.debugShipLv(5);
  ok(lv1 === lv0 + 2, '体验期内可以升级这艘船', lv0 + ' → ' + lv1);
  g.debugExpireTrial();
  ok(g.debugShipLv(5) === lv1, '到期后等级不缩水', 'Lv ' + g.debugShipLv(5));
  ok(g.debugGift().owned5 === false, '到期后船不能用');
  g.debugSetTrialCard(1);
  ok(g.debugStartTrial(5) === 5, '再拿一张卡就能重新解锁');
  ok(g.debugShipLv(5) === lv1, '重新解锁回来还是原来练的等级', 'Lv ' + g.debugShipLv(5));
  // 换成永久：等级照旧继承
  g.debugSetGacha({ frag: 300 });
  g.debugUnlock(5);
  ok(g.debugGift().owned5 === true && g.debugShipLv(5) === lv1, '碎片换永久后继承等级', 'Lv ' + g.debugShipLv(5));
})();

console.log('页面能画出来');
(function () {
  var g = newGame();
  ['fight', 'ship', 'shop', 'gift'].forEach(function (tab) {
    g.debugGoTab(tab);
    try { g.render(); ok(true, 'render ' + tab); }
    catch (e) { ok(false, 'render ' + tab, e.message); }
  });
})();

console.log('');
console.log(fail === 0 ? ('全部通过 · ' + pass + ' 项') : ('失败 ' + fail + ' 项 / 共 ' + (pass + fail) + ' 项'));
process.exit(fail === 0 ? 0 : 1);
