/* 割草肉鸽回归探针
 * 运行：node tools/rogue_probe.js
 * 验收：
 *   1) 全屏自由移动：机体能到屏幕最下/最上（原来被手指偏移锁死底部 110px）
 *   2) 四面合围 + 追击：刷出的怪分布在四个方向的边缘，并且会朝玩家靠近
 *   3) 贴身碰撞会扣命（肉鸽里唯一的失败线），怪跑出屏幕不扣命
 *   4) 无限研习：流派满级后卡池仍出「超载」卡，选了等级 > 5
 *   5) 无限融合：已拿过的融合仍能作为「升华」卡再次出现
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
  var g = DeepSea.createGame({
    canvas: mainCanvas,
    createCanvas: makeCanvas,
    height: 607,
    storage: {
      get: function (k) { return store[k] === undefined ? null : store[k]; },
      set: function (k, v) { store[k] = v; }
    }
  });
  // begin() 之后再钉指针：局内 setPointer 走「屏幕 → 世界」换算（除以 BZ 再加相机偏移）
  // 所以传的是「玩家世界坐标换算回屏幕」的位置，等价于「把机体钉在地图正中不动」
  g.begin();
  var cm0 = g.debugCam();
  var bz0 = g.debugBZ();
  g.setPointer((cm0.playerX - cm0.x) * bz0, (cm0.playerY - cm0.y) * bz0, true);
  return g;
}

var pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (detail ? '　' + detail : '')); }
}

var W = 1080, H = 607;

console.log('一、全屏自由移动');
(function () {
  var g = newGame();
  g.debugFreezeExp(true);
  // 航速有上限（CFG.playerMaxSpd ≈ 1450 世界/秒），横穿整张 3 倍地图要 2.5 秒以上，
  // 所以这里跑 220 帧（≈3.7s），测的是「能不能到」，不是「多快到」
  for (var i = 0; i < 220; i++) { g.setPointer(540, H - 10, true); g.update(1 / 60); }
  var p = g.getWorld().player;
  ok('机体能拖到屏幕最底部（y > H-90）', p.y > H - 90, 'y=' + Math.round(p.y));
  for (var j = 0; j < 220; j++) { g.setPointer(540, 10, true); g.update(1 / 60); }
  p = g.getWorld().player;
  ok('机体能拖到屏幕最上方（y < 130）', p.y < 130, 'y=' + Math.round(p.y));
})();

console.log('二、四面合围 + 追踪玩家');
(function () {
  var g = newGame();
  g.debugFreezeExp(true);
  g.debugSetLives(30);                      // 只统计四边刷怪，不让静站玩家中途死亡
  var sides = { top: 0, bottom: 0, left: 0, right: 0 };
  // 第 1 波（0–10 秒）不刷脚下，只可能看到上/右/左；第 2 波起四边齐刷，再看下边
  for (var f = 0; f < 840; f++) {
    if (f === 600) g.debugSetWave(2);
    g.update(1 / 60);
    if (f % 20 !== 0) continue;
    var es = g.getWorld().enemies;
    var cm = g.debugCam();                    // 大地图：刷怪点是贴在「当前视野」四边外沿的
    var vx0 = cm.x, vy0 = cm.y, vx1 = cm.x + cm.vw, vy1 = cm.y + cm.vh;
    for (var i = 0; i < es.length; i++) {
      var e = es[i];
      if (e.isBoss) continue;
      if (e.x < vx0) sides.left++;
      else if (e.x > vx1) sides.right++;
      else if (e.y < vy0) sides.top++;
      else if (e.y > vy1) sides.bottom++;
    }
  }
  ok('上边有刷怪', sides.top > 0, JSON.stringify(sides));
  ok('下边有刷怪', sides.bottom > 0, JSON.stringify(sides));
  ok('左边有刷怪', sides.left > 0, JSON.stringify(sides));
  ok('右边有刷怪', sides.right > 0, JSON.stringify(sides));

  // 直接验证「追踪」：把一只水母放在远处，跑 1 秒后它与玩家的距离必须显著缩短
  var g2 = newGame();
  g2.debugFreezeExp(true);
  g2.debugClearEnemies();
  var w0 = g2.getWorld();
  var px = w0.player.x, py = w0.player.y;
  var bz = g2.debugBZ();                    // 走位指针是屏幕坐标：(世界 − 相机) × BZ
  var cm0 = g2.debugCam();
  g2.setPointer((px - cm0.x) * bz, (py - cm0.y) * bz, true);    // 钉住玩家，纯测「怪在追」
  g2.debugSpawnMob('jelly', px + 420, py - 200);   // 放在 460 像素外：在射程内，但子弹还要飞一会儿
  var mover = g2.getWorld().enemies[0];
  var d0 = Math.sqrt((mover.x - px) * (mover.x - px) + (mover.y - py) * (mover.y - py));
  // 横屏 360° 自动开火下这只水母活不过 1 秒（会被打死，enemies[0] 换成新刷的边怪），
  // 所以只跑 0.16 秒，并在它被打死前测完「距离明显缩短」
  for (var f2 = 0; f2 < 12; f2++) g2.update(1 / 60);
  var w2 = g2.getWorld();
  // 水母挨第一下会分裂成两只并顿帧，所以取「离玩家最近的那只」来量 proximity
  var d1 = 9e9;
  for (var ei2 = 0; ei2 < w2.enemies.length; ei2++) {
    var em2 = w2.enemies[ei2];
    var dm2 = Math.sqrt((em2.x - w2.player.x) * (em2.x - w2.player.x) + (em2.y - w2.player.y) * (em2.y - w2.player.y));
    if (dm2 < d1) d1 = dm2;
  }
  ok('怪会朝玩家靠近（0.2 秒内距离明显缩短）', w2.enemies.length > 0 && d1 < d0 - 15, 'd0=' + Math.round(d0) + ' d1=' + Math.round(d1));
})();

console.log('三、贴身碰撞才扣命，怪离场不扣命');
(function () {
  var g = newGame();
  g.debugFreezeExp(true);
  var lives0 = g.getStats().lives;
  g.debugClearEnemies();
  g.debugSpawnMob('jelly', 140, 100);        // 远处一只怪，短时间内碰不到玩家
  for (var i = 0; i < 30; i++) g.update(1 / 60);
  ok('怪离得远不扣命', g.getStats().lives === lives0, 'lives ' + lives0 + '→' + g.getStats().lives);
  var w = g.getWorld();
  g.debugSpawnMob('jelly', w.player.x, w.player.y);   // 直接贴脸
  g.update(1 / 60);
  ok('怪贴脸撞到玩家扣 1 命', g.getStats().lives === lives0 - 1, 'lives ' + lives0 + '→' + g.getStats().lives);
})();

console.log('四、无限研习（超载卡）');
(function () {
  var g = newGame();
  g.debugFreezeExp(true);
  g.debugSetLine('shard', 5);
  var seenOver = 0, overIdx = -1;
  for (var t = 0; t < 200 && overIdx < 0; t++) {
    g.debugForceCards();
    var cs = g.getCards();
    for (var k = 0; k < cs.length; k++) {
      if (cs[k].id === 'shard' && cs[k].name.indexOf('超载') >= 0) { overIdx = k; break; }
    }
  }
  ok('满级流派还能抽到「光刺·超载」', overIdx >= 0, 'seen ' + overIdx);
  if (overIdx >= 0) {
    g.pickCard(overIdx);
    ok('选了超载后光刺等级突破 5 级', g.getStats().upgrade.shard === 6, 'shard=' + g.getStats().upgrade.shard);
  }
})();

console.log('五、无限融合（升华卡）');
(function () {
  var g = newGame();
  g.debugFreezeExp(true);
  g.debugSetLine('frost', 3);
  g.debugSetLine('burst', 3);
  var has1 = false;
  for (var i = 0; i < 20; i++) {
    var cs = g.debugRollCards();
    for (var j = 0; j < cs.length; j++) if (cs[j].id === 'fu_frostburst') has1 = true;
  }
  ok('第一次满足条件时给霜爆', has1);
  g.debugGiveFuse('fu_frostburst');
  var asc = false, name = '';
  for (var t = 0; t < 20; t++) {
    var c2 = g.debugRollCards();
    for (var k = 0; k < c2.length; k++) if (c2[k].id === 'fu_frostburst') { asc = true; name = c2[k].name; }
  }
  ok('已拿过的融合还能再次作为「升华」出现', asc && name.indexOf('升华') >= 0, name);
})();

console.log('');
if (fail) { console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项'); process.exit(1); }
console.log('割草肉鸽探针全部通过 · ' + pass + ' 项');