/* 融合技强度基准（靶场版）
 * 场景：一排固定不动、血量 99999 的靶子，玩家站着自动开火，跑 12 秒。
 * 这样不会因为「敌人被提前打死」截断伤害，也不会被随机刷怪干扰，
 * 测出来的就是这套构筑的真实输出。
 * 熔核要有敌方子弹才触发，所以它额外在靶场里放两只会开火的靶子。
 * 运行：node tools\fusion_bench.js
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

var CASES = [
  { id: 'fu_frostburst', name: '霜爆', need: ['frost', 'burst'] },
  { id: 'fu_toxicspark', name: '导电毒云', need: ['arc', 'venom'] },
  { id: 'fu_gravityblade', name: '重力漩涡', need: ['orbit', 'gravity'] },
  { id: 'fu_beampierce', name: '千针贯穿', need: ['shard', 'laser'] },
  { id: 'fu_meltcore', name: '熔核', need: ['flame', 'devour'], shooters: true },
  { id: 'fu_timelock', name: '时间锁', need: ['seek', 'stasis'] }
];

var FRAMES = 720;    // 12 秒
var ROUNDS = 5;

function measure(c, fuseId) {
  var sum = 0;
  for (var r = 0; r < ROUNDS; r++) {
    var game = newGame();
    DeepSea.CFG.lives = 20;
    game.begin();
    game.debugSetLine(c.need[0], 3);
    game.debugSetLine(c.need[1], 3);
    if (fuseId) game.debugGiveFuse(fuseId);
    game.debugArena(5, 99999, !!c.shooters);
    var px = game.getWorld().player.x;
    for (var n = 0; n < FRAMES; n++) {
      if (game.getState() === 'levelup') { game.pickCard(0); continue; }
      if (game.getState() !== 'playing') break;
      game.setPointer(px, 1650, true);
      game.update(1 / 60);
      // 靶子会互相重叠/被击退，每 2 秒重新摆一次，保证一直在射程内
      if (n % 120 === 119) game.debugArena(5, 99999, !!c.shooters);
    }
    sum += game.debugGetDamage ? game.debugGetDamage() : 0;
  }
  return sum / ROUNDS;
}

console.log('融合前后「靶场 12 秒输出」对比（固定靶、无僚机、5 次平均）');
console.log('');
console.log('融合技\t\t融合前\t\t融合后\t\t增幅');
var fails = [];
for (var i = 0; i < CASES.length; i++) {
  var c = CASES[i];
  var b = measure(c, null);
  var f = measure(c, c.id);
  var gain = b > 0 ? (f / b - 1) * 100 : 0;
  console.log('  ' + c.name + (c.name.length < 5 ? '\t' : '') + '\t' +
    Math.round(b) + '\t\t' + Math.round(f) + '\t\t' + gain.toFixed(1) + '%' +
    (c.shooters ? '   （带会开火的靶子）' : ''));
  if (gain < 10) fails.push(c.name + ' 只有 ' + gain.toFixed(1) + '%');
}
console.log('');
if (fails.length) {
  console.log('!! 增幅不足 10%：');
  for (var k = 0; k < fails.length; k++) console.log('   - ' + fails[k]);
  process.exit(1);
}
console.log('全部融合技输出增幅 ≥ 10%：融合后确实比融合前强。');
