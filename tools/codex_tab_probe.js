/* 验证技能图鉴四个页签都能真的点开（第 4 个「融合 6」以前点不动）
 * 运行：node tools\codex_tab_probe.js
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
var cv = { width: 1080, height: 607, getContext: function () { return ctx; } };
ctx.canvas = cv;

var store = {};
var game = DeepSea.createGame({
  canvas: cv,
  createCanvas: function () { return { width: 1080, height: 607, getContext: function () { return ctx; } }; },
  height: 607,
  storage: { get: function (k) { return store[k] === undefined ? null : store[k]; }, set: function (k, v) { store[k] = v; } }
});

var W = 1080, H = 607;
function tabCenter(i) {
  var w = (W * 0.92) / 4;
  return { x: W * 0.04 + i * w + w / 2, y: H * 0.139 + H * 0.044 / 2 };
}

game.setHomeTab('codex');
var pass = 0, fail = 0;
for (var i = 0; i < 4; i++) {
  var c = tabCenter(i);
  game.setPointer(c.x, c.y, true);
  game.release();
  var got = game.debugCodexTab();
  if (got === i) { pass++; console.log('  页签 ' + i + ' → codexTab=' + got + '  ✓'); }
  else { fail++; console.log('  页签 ' + i + ' → codexTab=' + got + '  ✗'); }
}
console.log('');
console.log(fail === 0 ? '通过 ' + pass + ' 项，失败 0 项' : '通过 ' + pass + ' 项，失败 ' + fail + ' 项');
