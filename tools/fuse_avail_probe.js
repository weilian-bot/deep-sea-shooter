/* 专门验证「融合卡到底能不能进三选一面板」
 * 运行：node tools\fuse_avail_probe.js
 *
 * 走位机器人按「先把一条流派点到 3 级、再把配对那条点到 3 级」的策略选卡，
 * 每次打开三选一都记录卡面 id，看融合卡有没有真的插进来。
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
var mainCanvas = makeCanvas();
ctx.canvas = mainCanvas;

var store = {};
var game = DeepSea.createGame({
  canvas: mainCanvas,
  createCanvas: makeCanvas,
  height: 607,
  storage: { get: function (k) { return store[k] === undefined ? null : store[k]; }, set: function (k, v) { store[k] = v; } }
});

DeepSea.CFG.lives = 9;
// 直接开局（不点主页按钮，用 debug 起局）
if (game.debugSetStage) game.debugSetStage(1);
game.begin();

var targetPair = ['frost', 'burst'];
var seen = [];
var fuseCardSeen = 0, picks = 0, maxLv = 0;
var dt = 1 / 60;
var frames = 400 * 60;

for (var f = 0; f < frames; f++) {
  if (game.getState() === 'levelup') {
    var cs = game.getCards();
    picks++;
    seen.push(cs.map(function (c) { return c.id; }).join(','));
    for (var k = 0; k < cs.length; k++) {
      if (cs[k].id && cs[k].id.indexOf('fu_') === 0) fuseCardSeen++;
    }
    // 选卡：优先把 frost / burst 各推到 3 级（next 值 = 当前等级 + 1）
    var pick = 0, chosen = false;
    for (var t = 0; t < targetPair.length && !chosen; t++) {
      for (var c2 = 0; c2 < cs.length; c2++) {
        if (cs[c2].id === targetPair[t] && cs[c2].next <= 3) { pick = c2; chosen = true; break; }
      }
    }
    if (cs[pick] && cs[pick].next > maxLv) maxLv = cs[pick].next;
    game.pickCard(pick);
    continue;
  }
  if (game.getState() !== 'playing') break;
  game.update(dt);
}

console.log('三选一次数：' + picks);
console.log('出现过融合卡（fu_*）：' + fuseCardSeen + ' 次');
console.log('最后一次三选一卡面：' + (seen[seen.length - 1] || '无'));
console.log('');
console.log('前 12 次卡面：');
for (var s = 0; s < Math.min(12, seen.length); s++) console.log('  ' + (s + 1) + '. ' + seen[s]);
