/* 页面渲染冒烟：node tools/page_render_probe.js shop task tech ship fight
 * 用 mock ctx 真跑一遍渲染，抓异常与耗时（浏览器里每次截图卡死，多半是这里抛错或死循环）
 */
var path = require('path');
var DeepSea = require(path.join(__dirname, '..', 'js', 'core.js'));

var calls = 0;
var grad = { addColorStop: function () { } };
var ctx = {
  canvas: null,
  globalAlpha: 1, globalCompositeOperation: 'source-over',
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'top',
  save: function () { }, restore: function () { }, clip: function () { },
  beginPath: function () { }, closePath: function () { },
  moveTo: function () { }, lineTo: function () { }, quadraticCurveTo: function () { }, arcTo: function () { },
  arc: function () { }, ellipse: function () { }, rect: function () { },
  fill: function () { calls++; }, stroke: function () { calls++; },
  roundRect: function () { calls++; },
  fillRect: function () { }, clearRect: function () { }, strokeRect: function () { },
  translate: function () { }, rotate: function () { }, scale: function () { },
  setTransform: function () { }, transform: function () { },
  drawImage: function () { },
  fillText: function () { }, strokeText: function () { },
  measureText: function (t) { return { width: String(t).length * 10 }; },
  createLinearGradient: function () { return grad; },
  createRadialGradient: function () { return grad; },
  createPattern: function () { return null; }
};

function makeCanvas() { var cv = { width: 1080, height: 607 }; cv.getContext = function () { return ctx; }; return cv; }
var main = makeCanvas();
ctx.canvas = main;

var store = {};
var g = DeepSea.createGame({
  canvas: main, createCanvas: makeCanvas, height: 607,
  storage: { get: function (k) { return store[k] || ''; }, set: function (k, v) { store[k] = v; } }
});

var tabs = process.argv.slice(2);
if (!tabs.length) tabs = ['fight', 'tech', 'ship', 'task', 'shop', 'equip'];
var bad = 0;
for (var i = 0; i < tabs.length; i++) {
  var tab = tabs[i];
  g.setHomeTab(tab);
  var t0 = Date.now();
  calls = 0;
  try {
    for (var f = 0; f < 3; f++) g.debugRender();
    console.log('  ✓ ' + tab + ' 渲染 3 帧 ' + (Date.now() - t0) + 'ms, 绘制调用 ' + calls);
  } catch (e) {
    bad++;
    console.log('  ✗ ' + tab + ' 抛错：' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e));
  }
}
process.exit(bad ? 1 : 0);
