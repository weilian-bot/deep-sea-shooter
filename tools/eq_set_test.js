/* 具名套装 + 掉落随关卡变强 + 暴击词条 + 战机血条，验证它们真的生效
 * 运行：node tools\eq_set_test.js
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
  return DeepSea.createGame({
    canvas: mainCanvas,
    createCanvas: makeCanvas,
    height: 607,
    storage: { get: function (k) { return store[k] === undefined ? null : store[k]; }, set: function (k, v) { store[k] = v; } }
  });
}

var pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ ' + msg); }
}

var g = newGame();
g.begin();

console.log('具名套装 / 掉落 / 暴击 / 血条');
console.log('');

// 1. 掉落：越往后的关，掉出来的东西越强
var i, st1 = 0, st15 = 0, lv1 = 0, lv15 = 0;
for (i = 0; i < 400; i++) {
  var d1 = g.debugDrop(1), d15 = g.debugDrop(15);
  st1 += d1.r; st15 += d15.r;
  lv1 += (d1.lv || 0); lv15 += (d15.lv || 0);
}
ok(st15 / 400 > st1 / 400, '第 15 关的平均品质高于第 1 关（' + (st1 / 400).toFixed(2) + ' → ' + (st15 / 400).toFixed(2) + '）');
ok(lv15 / 400 > lv1 / 400, '第 15 关掉下来的自带等级（' + (lv1 / 400).toFixed(2) + ' → ' + (lv15 / 400).toFixed(2) + '）');
var d30 = g.debugDrop(1);
ok(d30.r < 1 || (d30.st >= 0 && d30.sl === 1), '稀有以上才带套装，且记着掉落关卡');
var dHi = g.debugDrop(15);
ok(dHi.st >= 0 ? dHi.sl === 15 : true, '深关掉落的套装记着「掉落自第 15 关」');

// 2. 同套 3 件起生效，6 件更强
g.debugClearEq();
g.debugSetEqLv(0, 0);
g.begin();
var base = g.debugCombatParams();
g.debugForceEq(0, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 1 });
g.debugForceEq(1, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 1 });
g.debugForceEq(2, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 1 });
g.begin();
var s3 = g.debugCombatParams();
ok(s3.dmg > base.dmg, '深潜 3 件给了攻击加成（' + base.dmg.toFixed(2) + ' → ' + s3.dmg.toFixed(2) + '）');

g.debugForceEq(3, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 1 });
g.debugForceEq(4, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 1 });
g.debugForceEq(5, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 1 });
g.begin();
var s6 = g.debugCombatParams();
ok(s6.dmg > s3.dmg, '凑满 6 件比 3 件更强（' + s3.dmg.toFixed(2) + ' → ' + s6.dmg.toFixed(2) + '）');
ok(s6.pierce > s3.pierce, '深潜 6 件多给 1 层穿透（' + s3.pierce + ' → ' + s6.pierce + '）');

// 3. 同一套，掉得越深越强
g.debugClearEq();
g.debugForceEq(0, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 1 });
g.debugForceEq(1, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 1 });
g.debugForceEq(2, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 1 });
g.begin();
var shallow = g.debugCombatParams();
g.debugForceEq(0, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 15 });
g.debugForceEq(1, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 15 });
g.debugForceEq(2, { v: 0.9, r: 3, lv: 0, ak: 0, st: 0, sl: 15 });
g.begin();
var deep = g.debugCombatParams();
ok(deep.dmg > shallow.dmg, '第 15 关掉出来的同一套更猛（' + shallow.dmg.toFixed(2) + ' → ' + deep.dmg.toFixed(2) + '）');

// 4. 铁壁套：血量上限真的抬上去了
g.debugClearEq();
g.begin();
var b2 = g.debugCombatParams();
g.debugForceEq(0, { v: 0.9, r: 3, lv: 0, ak: 0, st: 1, sl: 1 });
g.debugForceEq(1, { v: 0.9, r: 3, lv: 0, ak: 0, st: 1, sl: 1 });
g.debugForceEq(2, { v: 0.9, r: 3, lv: 0, ak: 0, st: 1, sl: 1 });
g.begin();
var a2 = g.debugCombatParams();
ok(a2.guardMax > b2.guardMax, '铁壁 3 件抬了血上限（' + b2.guardMax + ' → ' + Math.round(a2.guardMax) + '）');

// 6. 战机血条：开局总命数记下来了
g.debugClearEq();
g.begin();
var h2 = g.debugCombatParams();
ok(h2.lifeMax === h2.lives && h2.lifeMax > 0, '血条总命数 = 开局命数（' + h2.lifeMax + '）');

// 7. 洗练也会给装备配一个套装
g.debugClearEq();
g.debugGiveCores(9999);
var rr2 = 0, af2 = null;
for (var tr2 = 0; tr2 < 40; tr2++) {
  g.debugForceEq(0, { v: 0.5, r: 1, lv: 2, ak: 0, st: -1, sl: 1 });
  rr2 = g.debugEqReroll(0);
  if (rr2 >= 1) { g.debugEqAccept(0); af2 = g.debugEqInfo().eq[0]; break; }
  g.debugEqAccept(0);
  af2 = g.debugEqInfo().eq[0];
}
ok(af2 && af2.st >= 0, '洗到稀有以上会带上一套（' + (af2 ? af2.st : '?') + '）');
ok(af2 && (af2.lv || 0) === 2, '洗练后等级还在（Lv' + (af2 ? af2.lv : '?') + '）');

// 8. 分解：先申请再确认（确认后才真的进核心）
g.debugClearBag();
g.debugSetCores(0);
var dropped = g.debugDrop(1);
g.debugGrantDrop(dropped);
var bag0 = g.debugBag().length;
ok(bag0 === 1, '背包里有一件待分解');
var cores0 = g.debugCores();
ok(cores0 === 0, '分解前核心是 ' + cores0);

// 点「分解」按钮 → 只是挂起，不动数据
g.debugEqTap('scrap', 0);
var ask = g.debugScrapAsk();
ok(ask && ask.i === 0, '点分解后进入待确认状态');
ok(g.debugBag().length === 1, '待确认时背包里还在（没被直接拆掉）');
ok(g.debugCores() === 0, '待确认时核心没变（还是 0）');

// 点「取消」→ 什么都不发生
g.debugEqTap('scrapNo', -1);
ok(g.debugScrapAsk() === null && g.debugBag().length === 1, '取消后背包还是 1 件');

// 再点一次，这次确认
g.debugEqTap('scrap', 0);
g.debugEqTap('scrapYes', 0);
ok(g.debugBag().length === 0, '确认后背包清空');
ok(g.debugCores() > 0, '确认后核心到手（◈' + g.debugCores() + '）');
ok(g.debugScrapAsk() === null, '确认后浮层自动关掉');

// 点在浮层外 = 取消，不会误拆
g.debugGrantDrop(g.debugDrop(1));
g.debugBag();
g.debugEqTap('scrap', 0);
var hitOut = g.debugEqHit(10, 10);
ok(hitOut && hitOut.kind === 'scrapBlock', '浮层开着时点别处返回 scrapBlock（不会误拆）');

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail > 0) process.exit(1);
