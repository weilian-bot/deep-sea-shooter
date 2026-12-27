/* 星级 / 首通 / 章节奖励 / 资源退回 回归
 * 运行：node tools\star_test.js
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
    canvas: mainCanvas, createCanvas: makeCanvas, height: 607,
    storage: {
      get: function (k) { return store[k] === undefined ? null : store[k]; },
      set: function (k, v) { store[k] = v; }
    }
  });
}

var pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  (' + extra + ')' : '')); }
}

console.log('星级 / 章节 / 退回');
var g = newGame();

// 1) 门槛：第 1 关 4.2 万 / 6.8 万，每深一关都抬高
var th1 = g.debugStarTh(1), th10 = g.debugStarTh(10);
ok(th1.s2 === 42000 && th1.s3 === 68000, '第 1 关门槛 4.2 万 / 6.8 万', JSON.stringify(th1));
ok(th10.s2 > th1.s2 && th10.s3 > th1.s3, '深关门槛更高', JSON.stringify(th10));

// 2) 没通关时不给星，通关后按分数给
g.debugSetStage(1);
ok(g.debugStarsFor(1, 90000) === 0, '没通关不给星');
g.debugStageWin(1);
ok(g.debugStarsFor(1, 1000) === 1, '刚够通关 = 一星');
ok(g.debugStarsFor(1, 45000) === 2, '过二星线 = 二星');
ok(g.debugStarsFor(1, 70000) === 3, '过三星线 = 三星');
ok(g.debugStarsFor(2, 90000) === 0, '第 2 关没通也不给星');

// 3) 首通奖励：第一次给，重打不再给（走 gameOver 同一条链，这里用 stageClear 触发）
g.debugSetStars(1, 2);
ok(g.debugStars(1) === 2, '星级写进存档');

// 4) 章节：每 5 关一章，10 / 12 / 15 星三档
for (var i = 1; i <= 5; i++) g.debugSetStars(i, 2);
var cs = g.debugChapState(1);
ok(cs.stars === 10, '第 1 章累计 10 星', JSON.stringify(cs));
ok(cs.tier === 0, '10 星可以领第一档', JSON.stringify(cs));
var c1 = g.debugChapClaim(1);
ok(c1.tier === 0 && c1.dCores === 300 && c1.dTick === 2, '第一档：◈300 + 券2', JSON.stringify(c1));
var cs2 = g.debugChapState(1);
ok(cs2.tier === -1 && cs2.claimed[0] === true, '领完第一档，10 星还够不到 12 星档', JSON.stringify(cs2));
g.debugSetStars(1, 3);
cs2 = g.debugChapState(1);
ok(cs2.stars === 11 && cs2.tier === -1, '11 星还不够 12 星档（门槛是真抬了）', JSON.stringify(cs2));
g.debugSetStars(5, 3);
cs2 = g.debugChapState(1);
ok(cs2.stars === 12 && cs2.tier === 1, '12 星解锁第二档', JSON.stringify(cs2));
var c2 = g.debugChapClaim(1);
ok(c2.tier === 1 && c2.dCores === 500 && c2.dFrag === 60, '第二档：◈500 + 碎片60', JSON.stringify(c2));
for (var j = 1; j <= 5; j++) g.debugSetStars(j, 3);
var c3 = g.debugChapClaim(1);
ok(c3.tier === 2 && c3.dCores === 800 && c3.dFrag === 150, '第三档：◈800 + 碎片150', JSON.stringify(c3));
ok(g.debugChapState(1).tier === -1, '三档领完就没有可领的了');
var c4 = g.debugChapClaim(1);
ok(c4.tier === -1, '重复领被拦住');
ok(g.debugChapState(2).stars === 0, '第 2 章星星独立统计');

// 5) 资源退回：投 660 退 528（80%），等级清零
g.debugSetCores(5000);
var r0 = g.debugCores();
g.debugSetTech('gun', 1);
var list = g.debugRecycleList();
var techIt = null;
for (var k = 0; k < list.length; k++) if (list[k].kind === 'tech' && list[k].id === 'gun') techIt = list[k];
ok(techIt && techIt.lv === 1 && techIt.spent === 40, '科技 1 级投了 40', JSON.stringify(techIt));
var rr = g.debugRecycleDo('tech', 'gun');
ok(rr.ok && rr.got === 32 && rr.got === Math.floor(techIt.spent * 0.8), '退回 80%（40 → 32）', JSON.stringify(rr));
var again = g.debugRecycleDo('tech', 'gun');
ok(!again.ok, '0 级不能退');

// 6) 装备满 10 级 = 660，退 528
g.debugEqSet(3);
for (var e = 0; e < 10; e++) g.debugUpEq(0);
var rl2 = g.debugRecycleList(), eqIt = null;
for (var m = 0; m < rl2.length; m++) if (rl2[m].kind === 'eq' && rl2[m].i === 0) eqIt = rl2[m];
ok(eqIt && eqIt.lv === 10 && eqIt.spent === 660, '装备满级投了 660', JSON.stringify(eqIt));
var rr2 = g.debugRecycleDo('eq', 0);
ok(rr2.ok && rr2.got === 528, '装备退 528（660 的 80%）', JSON.stringify(rr2));
ok(g.debugMetaEq()[0].lv === 0, '退完等级归零，装备还在');

// 7) 机体强化：60 + 115 = 175 → 退 140
g.debugSetShipLv(0, 0);
 g.debugSetCores(5000);
g.debugUpShip();
g.debugUpShip();
var rl3 = g.debugRecycleList(), shIt = null;
for (var n2 = 0; n2 < rl3.length; n2++) if (rl3[n2].kind === 'ship') shIt = rl3[n2];
ok(shIt && shIt.lv === 2 && shIt.spent === 175, '机体 2 级投了 175', JSON.stringify(shIt));
var rr3 = g.debugRecycleDo('ship', 0);
ok(rr3.ok && rr3.got === 140, '机体退 140（175 的 80%）', JSON.stringify(rr3));

// 8) 超典藏碎片价 1000、两艘典藏各 300
var sup = g.debugSuperList ? g.debugSuperList() : null;
if (sup) {
  var prices = {};
  for (var s3 = 0; s3 < sup.length; s3++) prices[sup[s3].name] = sup[s3].frag;
  ok(prices['星穹'] === 300 && prices['永潮'] === 300 && prices['深渊意志'] === 1000,
    '典藏 300、超典藏 1000', JSON.stringify(prices));
}

// 9) 存档持久化：重开一局星星 / 章节领取都还在
var g2 = newGame();
ok(g2.debugStars(1) === 3, '重开后星级还在');
ok(g2.debugChapState(1).claimed[2] === true, '重开后章节领取状态还在');

console.log('');
console.log(fail === 0 ? ('全部通过 · ' + pass + ' 项') : ('失败 ' + fail + ' 项 / 共 ' + (pass + fail) + ' 项'));
process.exit(fail === 0 ? 0 : 1);
