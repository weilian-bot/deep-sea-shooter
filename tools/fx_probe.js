/* 技能特效探针：确认「闪电 / 火花」这一类瞬时特效真的在生成
 * 运行：node tools/fx_probe.js
 *
 * 无头截图的 still 模式只渲染一帧，闪电只活 0.22 秒，很难恰好抓到。
 * 这里直接跑 900 帧，统计每一帧的电弧折线数与火花数峰值，
 * 再顺手核对每一类特效是否都被触发过（电弧 / 冰环 / 火苗 / 毒液 / 星芒）。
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
    createRadialGradient: function () { return grad; },
    setLineDash: function () { }
  };
}

function run(label, opts) {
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
    storage: {
      get: function (k) { return store[k] || ''; },
      set: function (k, v) { store[k] = v; }
    }
  });

  game.begin();                              // 直接开局（横屏改造后按钮坐标会漂，别再用点击）
  if (game.debugMaxLines) game.debugMaxLines();  // 12 条流派全 3 级
  if (game.debugGiveWings) game.debugGiveWings();

  var dt = 1 / 60;
  var maxBolts = 0, maxSparks = 0, boltFrames = 0, sparkFrames = 0, nan = 0;
  var maxWalls = 0, wallFrames = 0, maxFrz = 0, frzFrames = 0;

  for (var f = 0; f < opts.frames; f++) {
    if (game.getState() === 'levelup') { game.pickCard(0); continue; }
    var w = game.getWorld();
    game.setPointer(w.player.x, 1650, true);
    game.update(dt);
    var c = game.debugFxCounters ? game.debugFxCounters() : { bolts: 0, sparks: 0, walls: 0, frz: 0 };
    if (c.bolts > 0) boltFrames++;
    if (c.sparks > 0) sparkFrames++;
    if (c.walls > 0) wallFrames++;
    if (c.frz > 0) frzFrames++;
    if (c.bolts > maxBolts) maxBolts = c.bolts;
    if (c.sparks > maxSparks) maxSparks = c.sparks;
    if (c.walls > maxWalls) maxWalls = c.walls;
    if (c.frz > maxFrz) maxFrz = c.frz;
    var s = game.getStats();
    if (!isFinite(s.score) || !isFinite(s.energy)) nan++;
  }

  console.log('【' + label + '】');
  console.log('  电弧折线峰值 : ' + maxBolts + ' 条（有折线的帧 ' + boltFrames + ' / ' + opts.frames + '）');
  console.log('  火花峰值     : ' + maxSparks + ' 个（有火花的帧 ' + sparkFrames + ' / ' + opts.frames + '）');
  console.log('  火墙峰值     : ' + maxWalls + ' 片（有火墙的帧 ' + wallFrames + ' / ' + opts.frames + '）');
  console.log('  冻结敌人峰值 : ' + maxFrz + ' 只（有冻结的帧 ' + frzFrames + ' / ' + opts.frames + '）');
  console.log('  NaN          : ' + nan);
  console.log('');

  return {
    maxBolts: maxBolts, maxSparks: maxSparks, maxWalls: maxWalls,
    maxFrz: maxFrz, nan: nan
  };
}

var r = run('12 条流派全 3 级 · 三台满级僚机', { frames: 900 });
if (r.nan > 0) { console.log('!! 出现 NaN'); process.exit(1); }
if (r.maxBolts <= 0) { console.log('!! 电弧折线从未生成，检查 arcChain'); process.exit(1); }
if (r.maxSparks <= 0) { console.log('!! 火花从未生成，检查 skillSpark'); process.exit(1); }
if (r.maxWalls <= 0) { console.log('!! 火墙从未生成，检查燃火炮台 3 级'); process.exit(1); }
if (r.maxFrz <= 0) { console.log('!! 冻结从未生效，检查减速炮台 3 级'); process.exit(1); }
console.log('技能特效与僚机终极形态验证通过：电弧、火花、火墙、冻结都在真实触发。');
