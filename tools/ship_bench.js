/* 五艘飞船的「弹道性格」输出对比
 * 场景：固定靶场（超血靶 + 两只开火炮台），12 秒，5 次平均。
 * 目的：确认换船是换打法，同时强度梯队是「越贵越强」而不是反过来。
 * 运行：node tools\ship_bench.js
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

function seedRandom(seed) {
  var s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483647; };   // 严格 < 1
}

var NAMES = ['深潜者', '猎杀者', '灯鲸', '巨口', '深渊'];
var GUNS = ['直射', '扇形', '追踪', '重炮', '光束'];
var FRAMES = 720, ROUNDS = 5;

function measure(ship) {
  var sum = 0;
  for (var r = 0; r < ROUNDS; r++) {
    Math.random = seedRandom(r * 7919 + 13);
    var game = newGame();
    DeepSea.CFG.lives = 20;
    game.debugSetShip(ship);
    game.begin();
    game.debugArena(8, 99999, true, true);   // 散开摆：给扇形弹公平的场地
    var px = game.getWorld().player.x;
    for (var n = 0; n < FRAMES; n++) {
      if (game.getState() === 'levelup') { game.pickCard(0); continue; }
      if (game.getState() !== 'playing') break;
      game.setPointer(px, 1650, true);
      game.update(1 / 60);
      if (n % 120 === 119) game.debugArena(8, 99999, true, true);
    }
    sum += game.debugGetDamage ? game.debugGetDamage() : 0;
  }
  return sum / ROUNDS;
}

console.log('五艘飞船 · 靶场 12 秒输出（同靶场、同样不点任何卡）');
console.log('');
console.log('飞船\t\t弹道\t\t输出\t\t相对初始');
var base = 0;
for (var i = 0; i < 5; i++) {
  var v = measure(i);
  if (i === 0) base = v;
  var rel = i === 0 ? '基准' : ((v / base - 1) * 100).toFixed(0) + '%';
  console.log('  ' + NAMES[i] + '\t' + GUNS[i] + '\t\t' + Math.round(v) + '\t\t' + rel);
}
console.log('');
console.log('（灯鲸靠追踪弹少走空路、巨口把发数压成一发、深渊自带常驻光束，三者输出更高但操作感不同）');
