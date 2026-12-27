/* 星级门槛探针：用「会走位」的机器人打几关，看看正常通关能拿多少分，
 * 星级门槛才好在真实分数上定。
 *
 * 运行：node tools\star_probe.js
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
    setTransform: function () { }, drawImage: function () { },
    fillText: function () { }, strokeText: function () { },
    measureText: function () { return { width: 10 }; },
    createLinearGradient: function () { return grad; },
    createRadialGradient: function () { return grad; },
    clip: function () { }, setLineDash: function () { }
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

function think(w) {
  var p = w.player;
  var desiredX = p.x, desiredY = 607 - 300;
  var attrX = 0, attrW = 0, repX = 0, repY = 0;
  for (var i = 0; i < w.enemies.length; i++) {
    var e = w.enemies[i];
    if (e.y > 300) { attrX += e.x; attrW++; }
    var dx = e.x - p.x, dy = e.y - p.y;
    var d = Math.sqrt(dx * dx + dy * dy) + 0.001;
    if (d < 200) repY += (dy > 0 ? -1 : 1) * (200 - d) / 200;
  }
  for (var j = 0; j < w.ebullets.length; j++) {
    var b = w.ebullets[j];
    var bx = b.x - p.x, by = b.y - p.y;
    var bd = Math.sqrt(bx * bx + by * by) + 0.001;
    if (bd < 190) repX += (bx < 0 ? 1 : -1) * ((190 - bd) / 190) * 2.2;
  }
  if (attrW > 0) desiredX = attrX / attrW;
  desiredX += repX * 260;
  desiredY += repY * 120;
  desiredX = Math.max(70, Math.min(1010, desiredX));
  desiredY = Math.max(300, Math.min(607 - 90, desiredY));
  return { x: desiredX, y: desiredY + 110 };
}

function newGame(tier) {
  DeepSea.CFG.lives = 3;
  var g = DeepSea.createGame({
    canvas: mainCanvas, createCanvas: makeCanvas, height: 607,
    storage: { get: function () { return null; }, set: function () { } }
  });
  // 中配：第 6 关左右的真实进度
  for (var i = 0; i < 5; i++) g.debugUpTech && g.debugUpTech(i);
  g.debugSetShipLv(0, 4);
  g.debugEqSet(2);
  for (var k = 0; k < 6; k++) g.debugSetEqLv(k, 4);
  return g;
}

function run(stage, seed) {
  Math.random = (function (s) {
    s = s % 2147483647; if (s <= 0) s += 2147483646;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483647; };
  })(seed);
  var g = newGame();
  g.debugSetStage(stage);
  g.begin();
  var dt = 1 / 60;
  for (var f = 0; f < 300 * 60; f++) {
    var st = g.getState();
    if (st === 'levelup') {
      var cs = g.getCards(), st0 = g.getStats(), pick = 0;
      for (var c = 0; c < cs.length; c++) {
        var cur = st0.upgrade[cs[c].id] === undefined ? 0 : st0.upgrade[cs[c].id];
        if (c === 0 || cur > (st0.upgrade[cs[pick].id] || 0)) pick = c;
      }
      g.pickCard(pick);
      continue;
    }
    if (st !== 'playing') break;
    var tg = think(g.getWorld());
    g.setPointer(tg.x, tg.y, true);
    g.update(dt);
  }
  var gs = g.getStats();
  g.debugRender();
  return { score: gs.score, wave: gs.wave, kills: g.debugGetKills(), win: g.debugWinFlag ? g.debugWinFlag() : false,
    stars: g.debugStars ? g.debugStars(stage) : -1, first: g.debugFirst ? g.debugFirst(stage) : -1,
    cores: g.debugCores ? g.debugCores() : -1 };
}

var STAGES = [1, 5, 10, 15, 20];
console.log('关卡\t得分(通关)\t击杀\t波次\t通关');
for (var s = 0; s < STAGES.length; s++) {
  var r = run(STAGES[s], 12345 + s * 777);
  console.log(STAGES[s] + '\t' + r.score + '\t\t' + r.kills + '\t' + r.wave + '\t' + (r.win ? '是' : '否') + '\t' + r.stars + '\t' + r.first + '\t' + r.cores);
}
