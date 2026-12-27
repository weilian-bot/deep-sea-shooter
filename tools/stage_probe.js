/* 关卡制逐秒打点：看每一关的推进节奏和 Boss 血量能不能打掉
 * 运行：node tools/stage_probe.js [关卡数=1] [秒上限=300]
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

var stageWanted = parseInt(process.argv[2] || '1', 10);
var secMax = parseInt(process.argv[3] || '300', 10);

var store = {};
// 直接把 bestStage 拨到目标关，验证深关能不能打
store['deepsea_meta_v1'] = JSON.stringify({ cores: 0, tech: { gun: 0, cd: 0, hull: 0, mag: 0, cap: 0 }, gear: 0, ships: [0], ship: 0, bestStage: stageWanted });

var game = DeepSea.createGame({
  canvas: mainCanvas,
  createCanvas: makeCanvas,
  height: 607,
  storage: { get: function (k) { return store[k] || ''; }, set: function (k, v) { store[k] = v; } }
});

DeepSea.CFG.lives = 5;
game.setPointer(540, 1500, true);
game.begin();

var dt = 1 / 60;
var lastPrint = -99;
var state0 = game.getStats();
console.log('开局 stage=' + state0.stage);

for (var f = 0; f < secMax * 60; f++) {
  var st = game.getState();
  if (st === 'levelup') {
    var cs = game.getCards();
    var stats = game.getStats();
    var pick = 0, bestLv = -1;
    for (var i = 0; i < cs.length; i++) {
      var cur = stats.upgrade[cs[i].id];
      if (cur === undefined) cur = 0;
      if (cur > bestLv) { bestLv = cur; pick = i; }
    }
    game.pickCard(pick);
    continue;
  }
  if (st === 'over') {
    var fin = game.getStats();
    console.log('结束 ' + (f / 60).toFixed(1) + 's  stage=' + fin.stage + ' wave=' + fin.wave +
      ' Lv=' + fin.level + ' lives=' + fin.lives + ' score=' + fin.score);
    break;
  }

  var t = f / 60;
  if (t - lastPrint >= 1) {
    lastPrint = t;
    var s = game.getStats();
    var bossHp = 0, bossMax = 0;
    var arr = game.getWorld().enemies;
    for (var k = 0; k < arr.length; k++) if (arr[k].isBoss) { bossHp = Math.round(arr[k].hp); bossMax = 1; }
    console.log('t=' + t.toFixed(0) + 's stage=' + s.stage + ' wave=' + s.wave +
      ' Lv=' + s.level + ' lives=' + s.lives + ' boss=' + (s.boss ? bossHp : '-') +
      ' enemies=' + s.enemies + ' score=' + s.score);
  }

  game.update(dt);
}
