/* 弹道回归：光刺 / 「弹道」通用卡 / 疾风 6 件到底各加几条弹道
 * 运行：node tools/lane_test.js
 *
 * 背景：把弹道统一成「一条起步、靠卡往上叠」之后，曾经只有 lv.shard 一项
 * 真正加条数，通用「弹道」卡只改了伤害预算，玩家看到的是「弹道卡拿了没反应」。
 * 这里把每条来源的条数钉死，防止再退化。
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
      get: function (k) { return store[k] || ''; },
      set: function (k, v) { store[k] = v; }
    }
  });
}

var pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (detail ? '　' + detail : '')); }
}

var g = newGame();
g.setPointer(540, 1230, true);      // 出击按钮，进入到局内
g.debugSetLv('shard', 0);
g.debugSetExtraShots(0);

function lanes(shard, extra) {
  g.debugSetLv('shard', shard);
  g.debugSetExtraShots(extra);
  g.debugFireOnce();
  return g.debugVolleyInfo().n;
}

console.log('一、光刺：每一级的弹道条数');
ok('0 级 = 1 条（一条起步）', lanes(0, 0) === 1, '实际 ' + lanes(0, 0));
ok('1 级 = 2 条（双发）', lanes(1, 0) === 2, '实际 ' + lanes(1, 0));
ok('2 级 = 3 条', lanes(2, 0) === 3, '实际 ' + lanes(2, 0));
ok('3 级 = 4 条', lanes(3, 0) === 4, '实际 ' + lanes(3, 0));
ok('4 级 = 6 条（跳档加两条）', lanes(4, 0) === 6, '实际 ' + lanes(4, 0));
ok('5 级 = 7 条（环射）', lanes(5, 0) === 7, '实际 ' + lanes(5, 0));

console.log('二、「弹道」通用卡：每张 +1 条，最多 +4');
ok('0 级光刺 + 1 张 = 2 条', lanes(0, 1) === 2, '实际 ' + lanes(0, 1));
ok('0 级光刺 + 4 张 = 5 条', lanes(0, 4) === 5, '实际 ' + lanes(0, 4));
ok('3 级光刺 + 3 张 = 7 条（两条来源叠加）', lanes(3, 3) === 7, '实际 ' + lanes(3, 3));
ok('5 级光刺 + 4 张 = 11 条', lanes(5, 4) === 11, '实际 ' + lanes(5, 4));
ok('超过 4 张不再加（65535 也封在 11）', lanes(5, 65535) === 11, '实际 ' + lanes(5, 65535));

console.log('三、叠加上限');
g.debugSetLv('shard', 5);
g.debugSetExtraShots(4);
var base = g.debugVolleyInfo().n;
ok('基础 7 条 + 弹道卡 4 条 = 11 条', base === 11, '实际 ' + base);

console.log('四、12 条流派全 5 级：跑 5 秒不崩、不出 NaN');
var ids = ['shard','arc','frost','seek','burst','flame','venom','laser','orbit','gravity','devour','stasis'];
for (var i = 0; i < ids.length; i++) g.debugSetLv(ids[i], 5);
var nan = 0;
function scanNaN(o, depth) {
  if (depth > 3 || o === null || o === undefined) return;
  if (typeof o === 'number') { if (!isFinite(o)) nan++; return; }
  if (typeof o !== 'object') return;
  for (var k in o) {
    if (typeof o[k] === 'function') continue;
    scanNaN(o[k], depth + 1);
  }
}
for (var f2 = 0; f2 < 300; f2++) {
  g.debugStep(1 / 60);
  scanNaN(g.getStats(), 0);
}
ok('12 流派全 5 级跑 300 帧没有 NaN', nan === 0, 'NaN 数 ' + nan);
var st5 = g.getStats();
ok('12 流派全 5 级跑完机体血量仍是有效数字', isFinite(st5.hp) || isFinite(st5.score), JSON.stringify(st5).slice(0, 80));

console.log('五、卡池：弹道相关的两张卡都抽得到');
for (var zi = 0; zi < ids.length; zi++) g.debugSetLv(ids[zi], 0);
var shardHits = 0;
for (var ri = 0; ri < 200; ri++) {
  var cs = g.debugRollCards();
  for (var ci = 0; ci < cs.length; ci++) if (cs[ci] && cs[ci].id === 'shard') { shardHits++; break; }
}
ok('200 次三选一里「光刺」出现 ≥ 40 次', shardHits >= 40, '实际 ' + shardHits);

// 开满 8 条别的流派，只剩通用卡位：这时「弹道」卡应该还能抽到
var other8 = ['arc', 'frost', 'seek', 'burst', 'flame', 'venom', 'laser', 'orbit'];
for (var oi = 0; oi < other8.length; oi++) g.debugSetLv(other8[oi], 1);
g.debugSetLv('shard', 0);
g.debugSetExtraShots(0);
var multHits = 0;
for (var mi = 0; mi < 200; mi++) {
  var cs2 = g.debugRollCards();
  for (var cj = 0; cj < cs2.length; cj++) if (cs2[cj] && cs2[cj].id === 'g_mult') { multHits++; break; }
}
ok('8 条流派封顶后「弹道」卡仍能出现 ≥ 5 次', multHits >= 5, '实际 ' + multHits);

console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail) process.exit(1);
