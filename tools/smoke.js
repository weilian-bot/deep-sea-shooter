/* 无头冒烟测试 + 难度采样
 * 运行：node tools/smoke.js
 *
 * 用一个「会走位」的机器人试玩，代替瞎晃的假玩家：
 *   - 在敌方子弹和敌机附近产生排斥力（躲）
 *   - 对上方敌机产生吸引力（对准了打）
 * 跑 3 局，看存活时长与波次分布，据此判断难度是不是人玩得了的。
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

/* 会走位的机器人：返回期望的指针位置
 * 割草肉鸽模式（全屏自由移动 + 四周刷怪 + 贴身才扣命）：
 * 怪从 360° 围上来，所以排斥按「背离怪的方向」全向算，不再只躲上方；
 * 站位默认放在画面 62% 高度（全屏中央区域），不再固定贴底。 */
function think(w, H) {
  var p = w.player;
  var desiredX = p.x, desiredY = H * 0.62;
  var repX = 0, repY = 0;

  for (var i = 0; i < w.enemies.length; i++) {
    var e = w.enemies[i];
    var dx = e.x - p.x, dy = e.y - p.y;
    var d = Math.sqrt(dx * dx + dy * dy) + 0.001;
    // 近处敌机：背离它躲（Boss 判定圈更大）
    var danger = e.isBoss ? 380 : 230;
    if (d < danger) {
      var rw = (danger - d) / danger;
      repX += (dx < 0 ? 1 : -1) * rw * 2.2;
      repY += (dy < 0 ? 1 : -1) * rw * 2.2;
    }
  }
  // 敌方子弹：只会躲（左右 + 上下都让）
  for (var j = 0; j < w.ebullets.length; j++) {
    var b = w.ebullets[j];
    var bx = b.x - p.x, by = b.y - p.y;
    var bd = Math.sqrt(bx * bx + by * by) + 0.001;
    if (bd < 210) {
      var bw = (210 - bd) / 210;
      repX += (bx < 0 ? 1 : -1) * bw * 2.6;
      repY += (by < 0 ? 1 : -1) * bw * 2.6;
    }
  }

  desiredX += repX * 260;
  desiredY += repY * 260;

  desiredX = Math.max(70, Math.min(1010, desiredX));
  desiredY = Math.max(140, Math.min(H - 90, desiredY));
  return { x: desiredX, y: desiredY };   // playerOffsetY 已为 0，指针即机体坐标
}

function run(label, opts) {
  DeepSea.CFG.lives = opts.lives || 3;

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

  var dt = 1 / 60;
  var frames = opts.seconds * 60;
  var maxEnemies = 0, maxBullets = 0, maxParticles = 0, nanHit = 0;
  var bossSeen = false, bossKilled = false, wasBoss = false;
  var kills = 0, lastScore = 0, picks = 0, overloads = 0, wasOverload = false;

  // 新主页把「点任意处开始」改成只有出击大按钮能开局（居中，y 约 H*0.605~0.683）
  game.setPointer(540, 1230, true);
  // 僚机：正式流程靠抽卡解锁，冒烟里直接挂满三台，专门验证这条分支不出 NaN
  if (opts.wings && game.debugGiveWings) game.debugGiveWings();
  var f = 0;
  for (; f < frames; f++) {
    // 升级弹卡时世界暂停，机器人得先把卡选了
    if (game.getState() === 'levelup') {
      var cs = game.getCards();
      var st0 = game.getStats();
      var pick = 0, bestLv = -1;
      for (var c2 = 0; c2 < cs.length; c2++) {
        var cur = st0.upgrade[cs[c2].id];
        if (cur > bestLv) { bestLv = cur; pick = c2; }
      }
      game.pickCard(pick);
      picks++;
      continue;
    }

    var w = game.getWorld();
    var target = think(w, 607);
    game.setPointer(target.x, target.y, true);

    game.update(dt);
    game.render();

    var s = game.getStats();
    if (s.enemies > maxEnemies) maxEnemies = s.enemies;
    if (s.bullets > maxBullets) maxBullets = s.bullets;
    if (s.particles > maxParticles) maxParticles = s.particles;
    if (!isFinite(s.energy) || !isFinite(s.score)) nanHit++;
    if (s.score > lastScore) { kills++; lastScore = s.score; }
    if (s.boss) { bossSeen = true; wasBoss = true; }
    else if (wasBoss) { bossKilled = true; wasBoss = false; }
    if (s.overload && !wasOverload) overloads++;
    wasOverload = s.overload;

    if (s.lives <= 0) break;
    // 关卡制：Boss 一死就是这一局结束（state 转 over），这里直接收工
    if (game.getState() === 'over') break;
  }

  var s2 = game.getStats();
  var cleared = game.getState() === 'over' && s2.lives > 0;
  console.log('【' + label + '】');
  console.log('  存活        : ' + Math.round((f + 1) / 60) + ' 秒' +
    (cleared ? '（通关）' : (s2.lives > 0 ? '（未死）' : '（死亡）')));
  console.log('  关卡 / 波次 : 第 ' + s2.stage + ' 关 / ' + s2.wave + ' 波   等级 Lv ' + s2.level);
  console.log('  流派        : 光刺' + s2.upgrade.shard + ' 电弧' + s2.upgrade.arc +
    ' 低温' + s2.upgrade.frost + ' 追踪' + s2.upgrade.seek + ' 光爆' + s2.upgrade.burst);
  console.log('  选卡 / 过载 : ' + picks + ' 次 / ' + overloads + ' 次');
  console.log('  敌人峰值    : ' + maxEnemies + '  (上限 ' + DeepSea.CFG.enemyCap + ')');
  console.log('  子弹峰值    : ' + maxBullets);
  console.log('  粒子峰值    : ' + maxParticles + '  (上限 ' + DeepSea.CFG.maxParticles + ')');
  console.log('  NaN 次数    : ' + nanHit);
  console.log('  Boss        : ' + (bossSeen ? (bossKilled ? '出现并被击杀' : '出现但未击杀') : '未出现'));
  console.log('');

  return {
    sec: (f + 1) / 60, wave: s2.wave, score: s2.score, nan: nanHit,
    bossSeen: bossSeen, bossKilled: bossKilled, level: s2.level, picks: picks
  };
}

var runs = [];
for (var i = 1; i <= 3; i++) {
  runs.push(run('第 ' + i + ' 局 · 会走位的机器人 + 三台僚机', { seconds: 300, wings: true }));
}

var totalNan = runs.reduce(function (a, r) { return a + r.nan; }, 0);
var avgSec = runs.reduce(function (a, r) { return a + r.sec; }, 0) / runs.length;
var avgWave = runs.reduce(function (a, r) { return a + r.wave; }, 0) / runs.length;
var anyBoss = runs.some(function (r) { return r.bossSeen; });

console.log('=== 汇总 ===');
console.log('  平均存活   : ' + Math.round(avgSec) + ' 秒');
console.log('  平均波次   : ' + avgWave.toFixed(1));
console.log('  平均等级   : Lv ' + (runs.reduce(function (a, r) { return a + r.level; }, 0) / runs.length).toFixed(1));
console.log('  最高分     : ' + Math.max.apply(null, runs.map(function (r) { return r.score; })));
console.log('  Boss 覆盖  : ' + (anyBoss ? '已覆盖' : '未覆盖（需要更长局或调波次间隔）'));
console.log('  NaN 总数   : ' + totalNan);

if (totalNan > 0) { console.log('!! 存在 NaN，需修复'); process.exit(1); }
console.log('\n冒烟测试通过。');
