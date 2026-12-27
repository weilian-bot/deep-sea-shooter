/* 终极技召唤僚机测试
 * 运行：node tools\sum_test.js
 *
 * 验的是「开大之后身边真的多出几个炮口，而且它们真的在开火」：
 *   - 五艘船的大招名不同（不能五艘一个样）
 *   - 每艘船召出来的数量 / 形态对
 *   - 召唤物在跑满一秒后会打出自己的弹种（sumTide / sumHound / sumMaw / sumRift）
 *   - 到时自动回收，不会一直挂在场上
 */
var path = require('path');
var DeepSea = require(path.join(__dirname, '..', 'js', 'core.js'));

var pass = 0, fail = 0;
function ok(name, cond, info) {
  if (cond) { pass++; console.log('  通过 ' + name); }
  else { fail++; console.log('  失败 ' + name + (info === undefined ? '' : ' -> ' + info)); }
}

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

function boot(ship) {
  var ctx = makeCtx();
  function makeCanvas() {
    var cv = { width: 1080, height: 607 };
    cv.getContext = function () { return ctx; };
    return cv;
  }
  var mainCanvas = makeCanvas();
  ctx.canvas = mainCanvas;
  var store = { deepsea_cores: '999999' };
  var game = DeepSea.createGame({
    canvas: mainCanvas,
    createCanvas: makeCanvas,
    height: 607,
    storage: {
      get: function (k) { return store[k] || ''; },
      set: function (k, v) { store[k] = v; }
    }
  });
  if (ship !== undefined && game.debugSetShip) game.debugSetShip(ship);
  game.begin();
  return game;
}

function tick(game, frames) {
  for (var i = 0; i < frames; i++) {
    if (game.getState() === 'levelup') { game.pickCard(0); continue; }
    game.update(1 / 60);
    game.render();
  }
}

/* ---------------------------------------------------------------- *
 * 1) 五艘船的大招不能是同一个
 * ---------------------------------------------------------------- */
console.log('\n[1] 五艘船的大招名');
var names = [];
for (var s = 0; s < 5; s++) {
  var gi = boot(s);
  var info = gi.debugUltInfo();
  names.push(info.name);
  console.log('    船 ' + s + ' -> ' + info.name);
}
ok('五艘船的终极技名互不相同', new Set(names).size === 5, names.join(' / '));

/* ---------------------------------------------------------------- *
 * 2) 每艘船召出来的形态与数量
 * ---------------------------------------------------------------- */
console.log('\n[2] 召唤形态');
var exp = [
  { ship: 0, kind: 0, n: 3, gun: 'sumTide', label: '深潜者 · 潮汐裂阵' },
  { ship: 1, kind: 1, n: 2, gun: 'sumHound', label: '猎杀者 · 猎食编队' },
  { ship: 3, kind: 3, n: 1, gun: 'sumMaw', label: '巨口 · 吞噬风暴' },
  { ship: 4, kind: 4, n: 4, gun: 'sumRift', label: '深渊 · 深渊裂空' }
];
for (var e = 0; e < exp.length; e++) {
  var it = exp[e];
  var g = boot(it.ship);
  g.debugUlt();
  var ws = g.getWorld();
  ok(it.label + ' 召出 ' + it.n + ' 架', ws.summons.length === it.n, ws.summons.length);
  var allKind = ws.summons.length === it.n;
  for (var k = 0; k < ws.summons.length; k++) {
    if (ws.summons[k].kind !== it.kind) allKind = false;
  }
  ok(it.label + ' 形态代码 = ' + it.kind, allKind);
  // 跑一秒：召唤物应该已经打出自己的弹种（子弹飞得快，只看一帧可能已经出屏，所以累积统计）
  var seen = 0;
  for (var q2 = 0; q2 < 62; q2++) {
    if (g.getState() === 'levelup') { g.pickCard(0); continue; }
    g.update(1 / 60);
    g.render();
    var live = g.getWorld().bullets;
    for (var q3 = 0; q3 < live.length; q3++) if (live[q3].gun === it.gun) seen++;
  }
  ok(it.label + ' 一秒内打出自己的子弹', seen > 0, seen);
  // 召唤物在机身之外（不是和机体重合，否则「多出几个炮口」看着就没发生过）
  if (ws.summons.length > 0) {
    var ppos = ws.player;
    var off = Math.sqrt(Math.pow(ws.summons[0].x - ppos.x, 2) + Math.pow(ws.summons[0].y - ppos.y, 2));
    ok(it.label + ' 召唤物在机身之外', off > 60, off.toFixed(0));
  }
}

/* ---------------------------------------------------------------- *
 * 3) 灯鲸保留诱饵鱼群（不召实体为设计如此，不该冒出 0 架以外的结果）
 * ---------------------------------------------------------------- */
console.log('\n[3] 灯鲸');
var gl = boot(2);
gl.debugUlt();
var wl = gl.getWorld();
ok('灯鲸不额外召实体僚机（走诱饵鱼旧路径）', wl.summons.length === 0, wl.summons.length);

/* ---------------------------------------------------------------- *
 * 4) 到时自动回收
 * ---------------------------------------------------------------- */
console.log('\n[4] 到时回收');
var gd = boot(0);
gd.debugUlt();
var wd = gd.getWorld();
ok('刚放出来时场上有召唤物', wd.summons.length === 3);
// 命中顿帧会冻结世界（合理设计），所以「真实 9 秒」不等于 600 帧，跑够 16 秒上限为止
for (var q4 = 0; q4 < 60 * 16 && gd.getWorld().summons.length > 0; q4++) {
  if (gd.getState() === 'levelup') { gd.pickCard(0); continue; }
  gd.update(1 / 60);
}
var wf = gd.getWorld();
if (wf.summons.length) {
  console.log('    诊断 state=' + gd.getState() + ' n=' + wf.summons.length +
    ' t=' + wf.summons[0].t.toFixed(2) + '/' + wf.summons[0].ttl.toFixed(2));
}
ok('9 秒后回收干净', wf.summons.length === 0, wf.summons.length);

/* ---------------------------------------------------------------- *
 * 5) 一直跑，不该出 NaN
 * ---------------------------------------------------------------- */
console.log('\n[5] 稳定性');
var gs = boot(4);
gs.debugUlt();
var nan = 0;
for (var z = 0; z < 60 * 20; z++) {
  if (gs.getState() === 'levelup') { gs.pickCard(0); continue; }
  gs.update(1 / 60);
  gs.render();
  var st = gs.getStats();
  if (!isFinite(st.energy) || !isFinite(st.score)) nan++;
}
ok('20 秒连跑无 NaN', nan === 0, nan);

console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail === 0 ? 0 : 1);
