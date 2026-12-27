/* 渲染探针：进装备页画一帧，把抛出的异常原样打出来
 * 运行：node tools\equip_render_probe.js
 */
var path = require('path');
var DeepSea = require(path.join(__dirname, '..', 'js', 'core.js'));

function makeCtx() {
  var grad = { addColorStop: function () { } };
  var calls = 0;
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
    setLineDash: function () { }, getLineDash: function () { return []; },
    drawImage: function () { },
    fillText: function (t) { calls++; },
    strokeText: function () { },
    measureText: function () { return { width: 10 }; },
    createLinearGradient: function () { return grad; },
    createRadialGradient: function () { return grad; },
    _calls: function () { return calls; }
  };
}

var ctx = makeCtx();
function makeCanvas() {
  var cv = { width: 1080, height: 607 };
  cv.getContext = function () { return ctx; };
  return cv;
}
var mainCanvas = makeCanvas();
ctx.canvas = mainCanvas;
var store = {};
var g = DeepSea.createGame({
  canvas: mainCanvas,
  createCanvas: makeCanvas,
  height: 607,
  storage: { get: function (k) { return store[k] === undefined ? null : store[k]; }, set: function (k, v) { store[k] = v; } }
});

g.debugEnableHome();
g.goHome();
g.setHomeTab('equip');
// 第三个参数给 "id,n" 时按件数摆主套（验证 3/5/6 各档的渲染）
var arg = process.argv[2];
if (arg && arg.indexOf(',') > 0) {
  var a = arg.split(',');
  g.debugEqSetN(parseInt(a[0], 10), parseInt(a[1], 10));
} else {
  g.debugEqSet(6);
}
g.debugBagDemo();

try {
  if (process.argv[3] === 'tip') g.debugEqTip('slot', 0);
  console.log('state=' + g.getState() + '  tab=' + g.debugGetTab());
  g.render();
  console.log('渲染成功，fillText 次数 = ' + ctx._calls());
} catch (e) {
  console.log('渲染抛异常：' + e.message);
  console.log(e.stack.split('\n').slice(0, 6).join('\n'));
  process.exit(1);
}
