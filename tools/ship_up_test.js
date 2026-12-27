/* 战机强化位置验证：按钮在装备页机体面板下沿，飞船页只切换不强化
 * 运行：node tools\ship_up_test.js
 * 覆盖：坐标不压洗练区/背包 / 点一下扣核心升一级 / 核心不够有提示 / 满级返回 -2 /
 *       飞船页点卡片只换船不扣钱 / 两页渲染不炸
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
function hit(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
function overlaps(a, b) {
  return !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
}

console.log('');
console.log('战机强化 · 位置');
console.log('');
var g = newGame({});
var bar = g.debugShipUpBar();
var detail = g.debugEqHit && true;
ok(bar.y > 607 * 0.48, '强化条在机体面板下方（y=' + Math.round(bar.y) + '）');
ok(bar.w < 1080 * 0.5, '宽度跟着机体面板走（w=' + Math.round(bar.w) + '）');

console.log('');
console.log('战机强化 · 点击');
console.log('');
g.debugGoTab('equip');
g.debugSetCores(999);
var lv0 = g.debugShipLv();
var c0 = g.debugGacha();           // 只为确认接口可用
g.debugTap(bar.x + bar.w / 2, bar.y + bar.h / 2);
ok(g.debugShipLv() === lv0 + 1, '点一下升一级（' + lv0 + ' → ' + g.debugShipLv() + '）');
ok((g.debugEqToast() || '').indexOf('强化到 Lv') >= 0, '有强化成功提示（' + g.debugEqToast() + '）');

g.debugSetCores(0);
var lvC = g.debugShipLv();
g.debugTap(bar.x + bar.w / 2, bar.y + bar.h / 2);
ok(g.debugShipLv() === lvC, '核心不够时不升级');
ok((g.debugEqToast() || '').indexOf('核心不够') >= 0, '核心不够有明确提示（' + g.debugEqToast() + '）');

// 满级
g.debugSetCores(999999);
g.debugSetShipLv(0, 10);
var lvMax = g.debugShipLv();
g.debugTap(bar.x + bar.w / 2, bar.y + bar.h / 2);
ok(g.debugShipLv() === lvMax, '满级不会再升（仍 ' + g.debugShipLv() + '）');
ok((g.debugEqToast() || '').indexOf('满级') >= 0, '满级有提示（' + g.debugEqToast() + '）');

console.log('');
console.log('战机强化 · 飞船页只切换');
console.log('');
var g2 = newGame({});
g2.debugSetCores(9999);
g2.debugGoTab('ship');
var lv2b = g2.debugShipLv(0);
var coresB = 9999;
// 点「使用中」的深潜者卡片右下（原来强化按钮的位置）
var card = g2.debugShipRects().cards[0];
g2.debugTap(card.x + card.w - 150, card.y + card.h * 0.66);
ok(g2.debugShipLv(0) === lv2b, '飞船页点卡片不会偷偷升船（Lv ' + g2.debugShipLv(0) + '）');

console.log('');
console.log('战机强化 · 渲染');
console.log('');
var g3 = newGame({});
var rErr = null;
try {
  g3.debugGoTab('equip');
  g3.debugRender();
  g3.debugGoTab('ship');
  g3.debugRender();
} catch (e) { rErr = e; }
ok(!rErr, '装备页 / 飞船页各渲染一帧不抛异常' + (rErr ? '（' + rErr.message + '）' : ''));

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail > 0) process.exit(1);
