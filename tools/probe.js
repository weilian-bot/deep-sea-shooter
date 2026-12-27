/* 复现 play.html 的 auto 预热循环，只为抓异常
 * 运行：node tools/probe.js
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

var ctx = makeCtx();
function makeCanvas() {
  var cv = { width: 1080, height: 607 };
  cv.getContext = function () { return ctx; };
  return cv;
}
var main = makeCanvas();
ctx.canvas = main;

var store = {};
var game = DeepSea.createGame({
  canvas: main, createCanvas: makeCanvas, height: 607,
  storage: { get: function (k) { return store[k] || ''; }, set: function (k, v) { store[k] = v; } }
});

var t = 0;
try {
  for (var i = 0; i < 900; i++) {
    t += 1 / 60;
    game.setPointer(540 + Math.sin(t * 1.15) * 330, 1500 + Math.sin(t * 2.2) * 130, true);
    game.update(1 / 60);
    if (i % 60 === 0) {
      var s = game.getStats();
      console.log('t=' + (i / 60).toFixed(0) + 's state=' + game.getState() + ' lv=' + s.level + ' enemies=' + s.enemies + ' bullets=' + s.bullets);
    }
  }
  game.render();
  console.log('render ok');
} catch (e) {
  console.log('EXCEPTION at frame: ' + e.stack);
}
