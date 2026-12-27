/* 装备特性（词缀）验证：真的进了战斗参数，不是只写在界面上
 * 运行：node tools\eq_affix_test.js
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
    storage: {
      get: function (k) { return store[k] === undefined ? null : store[k]; },
      set: function (k, v) { store[k] = v; }
    }
  });
}

var pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ ' + msg); }
}

var g = newGame();
g.begin();

console.log('装备特性');
console.log('');
g.debugClearEq();

// 1. 普通件没有特性
g.debugSetEqLv(0, 0);
var e0 = { slot: 0, v: 0.5, r: 0 };
ok(g.debugAffixOf(0) === null, '普通品质没有特性');

// 2. 稀有起才有，且品质越高越强
g.debugForceEq(0, { v: 0.9, r: 1, lv: 0, ak: 0 });   // 炮口 稀有 + 穿甲
var a1 = g.debugAffixOf(0);
ok(a1 && a1.k === 'pierce', '稀有炮口带「穿甲」（' + a1.nm + ' ' + a1.txt + '）');
g.debugForceEq(0, { v: 0.9, r: 3, lv: 0, ak: 0 });
var a3 = g.debugAffixOf(0);
ok(a3 && a3.m > a1.m, '传说同一条特性更强（' + a1.txt + ' → ' + a3.txt + '）');

// 3. 真的进到战斗参数里
g.debugClearEq();
var base = g.debugCombatParams();
g.debugForceEq(0, { v: 0.9, r: 3, lv: 0, ak: 0 });   // 穿透
g.debugForceEq(1, { v: 0.9, r: 3, lv: 0, ak: 1 });   // 储能（开局能量）
g.debugForceEq(2, { v: 0.9, r: 3, lv: 0, ak: 0 });   // 速射
g.debugForceEq(5, { v: 0.9, r: 3, lv: 0, ak: 0 });   // 延伸（大招时长）
g.begin();                       // 重新开局，让特性被读进去
var now = g.debugCombatParams();
ok(now.pierce >= 1, '穿甲进了穿透数（' + now.pierce + '）');
ok(now.energy > base.energy, '储能进了开局能量（' + base.energy + ' → ' + now.energy + '）');
ok(now.fire < base.fire, '速射缩短了射击间隔（' + base.fire.toFixed(3) + ' → ' + now.fire.toFixed(3) + '）');
ok(now.ultDur > base.ultDur, '延伸拉长了大招持续（' + base.ultDur + ' → ' + now.ultDur + '）');

// 4. 洗练会把特性一起重掷
g.debugClearEq();
g.debugGiveCores(999);
g.debugForceEq(0, { v: 0.8, r: 2, lv: 4, ak: 0 });
var r0 = g.debugEqReroll(0);
var pend = g.debugEqInfo().pend[0];
ok(r0 >= 0 && pend && (pend.ak === 0 || pend.ak === 1 || pend.ak === null), '洗出的候选自带特性位（品质 ' + r0 + '）');
g.debugEqAccept(0);
var after = g.debugEqInfo().eq[0];
ok((after.lv || 0) === 4, '采用后等级仍是 4');
ok(after.ak !== undefined, '采用后特性位跟着写进去了');

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail > 0) process.exit(1);
