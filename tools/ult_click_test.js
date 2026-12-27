/* 终极技：改成「充能满 → 按钮跳动 → 玩家点击释放」后的行为验证
 * 运行：node tools\ult_click_test.js
 *
 * 检查四件事：
 *   1. 充能满了不会自己放（以前是自动的）
 *   2. 点按钮才真的放出去
 *   3. 点按钮不会把机体拽到右下角
 *   4. 放完之后充能归零、又能重新攒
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

var pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) { pass++; console.log('  ✓ ' + name + (extra ? '（' + extra + '）' : '')); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '（' + extra + '）' : '')); }
}

DeepSea.CFG.lives = 9;
game.begin();
var W = 1080, H = 607;
var btn = { x: W * 0.90, y: H - 86 };   // 横屏：大招按钮改到右下 (W*0.90, H-86)

// 1. 充能推满，跑一秒：不能自己放出去
game.debugSetUltCharge(9999);
var fx0 = game.debugUltFx();
game.update(1 / 60);
check('充能满后不会自动释放', game.debugUltFx() === fx0 && fx0 === 0, 'ultFx=' + game.debugUltFx());
check('此时按钮处于可点击状态', game.debugUltReady() === true);

// 2. 点按钮：释放
var px0 = game.getWorld().player.x, py0 = game.getWorld().player.y;
game.setPointer(btn.x, btn.y, true);
game.release();
check('点击按钮后真的释放了', game.debugUltFx() > 0, 'ultFx=' + game.debugUltFx().toFixed(2));
check('点击按钮没有把机体拽过去',
  Math.abs(game.getWorld().player.x - px0) < 0.6 && Math.abs(game.getWorld().player.y - py0) < 0.6,
  'dx=' + (game.getWorld().player.x - px0).toFixed(2) + ' dy=' + (game.getWorld().player.y - py0).toFixed(2));
check('放完之后充能归零', game.debugUltCharge() < 1, 'charge=' + game.debugUltCharge().toFixed(1));

// 3. 放完后能继续攒（等余波过去）
for (var f = 0; f < 120; f++) game.update(1 / 60);
game.debugSetUltCharge(0);
game.setPointer(540, 1500, true);   // 正常走位位置
for (var f2 = 0; f2 < 240; f2++) game.update(1 / 60);
check('重新开始攒充能', game.debugUltCharge() > 0, 'charge=' + game.debugUltCharge().toFixed(1));

console.log('');
console.log(fail === 0 ? '通过 ' + pass + ' 项，失败 0 项' : '通过 ' + pass + ' 项，失败 ' + fail + ' 项');
