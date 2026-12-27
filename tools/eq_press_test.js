/* 装备页「长按看详情 / 抬手才结算」验证
 * 运行：node tools\eq_press_test.js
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

var g = newGame();          // 不进局：留在主界面（ready 状态）才能点装备页
g.debugGoTab('equip');
g.debugClearEq();
g.debugGiveCores(999);
g.debugForceEq(0, { v: 0.72, r: 1, lv: 3, ak: 0 });

var rects = g.debugEqRects();
var hot = { x: rects.slot0.x + rects.slot0.w / 2, y: rects.slot0.y + rects.slot0.h / 2 };

console.log('长按看详情');
console.log('');

// 1. 短按（0.2 秒）→ 抬手执行一次洗练
var coresA = g.debugEqInfo().cores;
g.setPointer(hot.x, hot.y, true);
for (var i = 0; i < 4; i++) g.update(0.05);          // 0.2s
var mid = g.debugHoldState();
ok(mid.hold && !mid.hold.done, '短按期间只挂起，还没弹详情');
g.release();
var coresB = g.debugEqInfo().cores;
ok(coresB < coresA, '短按抬手正常执行洗练（◈' + coresA + ' → ' + coresB + '）');
ok(g.debugHoldState().hold === null, '抬手后按住状态清空');

// 2. 长按（0.6 秒）→ 弹详情，抬手不执行操作（钱一分不能动）
g.debugClearEq();
g.debugGiveCores(999);
g.debugForceEq(0, { v: 0.72, r: 1, lv: 3, ak: 0 });
g.debugEqKeep(0);                                   // 清掉上一步的候选，避免干扰
var coresC = g.debugEqInfo().cores;
g.setPointer(hot.x, hot.y, true);
for (var j = 0; j < 12; j++) g.update(0.05);         // 0.6s
var hs = g.debugHoldState();
ok(hs.tip !== null, '按住 0.5 秒弹出详情浮层');
ok(hs.hold.done === true, '长按已标记为「只看不做」');
var pendBefore = g.debugEqInfo().pend[0];
g.release();
var coresD = g.debugEqInfo().cores;
ok(coresD === coresC, '长按松手不扣钱（◈' + coresC + ' 保持不变）');
ok(g.debugEqInfo().pend[0] === pendBefore, '长按松手也没有产生洗练候选');

// 3. 详情浮层会在松手后自己淡出
var tipAlive = g.debugHoldState().tip;
ok(tipAlive !== null, '松手瞬间详情还在（给人看完）');
for (var k2 = 0; k2 < 20; k2++) g.update(0.1);      // 2 秒
ok(g.debugHoldState().tip === null, '详情约 1.6 秒后自动消失');

// 4. 状态机不中毒：连续短按三次都能正常执行
g.debugClearEq();
g.debugGiveCores(999);
g.debugForceEq(0, { v: 0.72, r: 1, lv: 3, ak: 0 });
var n0 = g.debugEqInfo().cores;
for (var c = 0; c < 3; c++) {
  g.setPointer(hot.x, hot.y, true);
  g.update(0.05); g.update(0.05);
  g.release();
  if (g.debugEqInfo().pend[0]) g.debugEqKeep(0);
}
ok(g.debugEqInfo().cores < n0, '连续点击三次每次都扣了钱（' + n0 + ' → ' + g.debugEqInfo().cores + '）');

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail > 0) process.exit(1);
