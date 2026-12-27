/* 自动战斗回归：测试用的那个开关，别做成「点开就卡死」
 * 运行：node tools\auto_battle_test.js
 *
 * 重点验三件事：
 *   1) 自动选卡不会把游戏卡在 levelup（否则测试跑不下去）
 *   2) 自动走位不会飞出屏幕、也不会站着不动
 *   3) 终极技满了真的会自己放
 */
var path = require('path');
var DeepSea = require(path.join(__dirname, '..', 'js', 'core.js'));

function makeCtx() {
  var grad = { addColorStop: function () { } };
  var alpha = 1, gco = 'source-over';
  var c = {
    canvas: null, lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'top',
    fillStyle: '', strokeStyle: '',
    save: function () { }, restore: function () { },
    beginPath: function () { }, closePath: function () { },
    moveTo: function () { }, lineTo: function () { }, quadraticCurveTo: function () { },
    arc: function () { }, ellipse: function () { }, rect: function () { },
    fill: function () { }, stroke: function () { },
    fillRect: function () { }, clearRect: function () { }, strokeRect: function () { },
    translate: function () { }, rotate: function () { }, scale: function () { },
    setTransform: function () { }, transform: function () { },
    drawImage: function () { }, fillText: function () { }, strokeText: function () { },
    measureText: function () { return { width: 10 }; },
    createLinearGradient: function () { return grad; },
    createRadialGradient: function () { return grad; },
    setLineDash: function () { }
  };
  Object.defineProperty(c, 'globalAlpha', {
    get: function () { return alpha; }, set: function (v) { alpha = v; }
  });
  Object.defineProperty(c, 'globalCompositeOperation', {
    get: function () { return gco; }, set: function (v) { gco = v; }
  });
  return c;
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
  return DeepSea.createGame({
    canvas: mainCanvas, createCanvas: makeCanvas, height: 607,
    storage: { get: function () { return null; }, set: function () { } }
  });
}

var pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  (' + extra + ')' : '')); }
}

function run(g, frames) {
  for (var i = 0; i < frames; i++) {
    g.update(1 / 60);
    if (g.getState() === 'over') return i;
  }
  return frames;
}

console.log('自动战斗');

// 1) 默认是关的（不能影响正常玩家的局）
var g0 = newGame();
ok(g0.debugAutoState().on === false, '默认关闭，不影响正常对局');

// 2) 开关能开
g0.debugAuto(true);
ok(g0.debugAutoState().on === true, 'debugAuto(true) 打开');

// 3) 自动跑 25 秒，不会卡在选卡界面（末尾多给 2 秒缓冲，避开正好弹卡的那一帧）
var g = newGame();
g.begin();
g.debugAuto(true);
run(g, 25 * 60);
run(g, 300);
// 前面升级来得密时，最后一两秒可能刚好又弹卡：把队列跑到空（最多再等 6 秒）再断言
for (var wq = 0; wq < 60 * 6 && g.getState() === 'levelup'; wq++) run(g, 1);
var st = g.getStats();
ok(g.getState() === 'playing', '跑 25 秒仍在战斗（没有卡在 levelup）', 'state=' + g.getState());
ok(st.level >= 2, '等级自然长到 2 级以上（每张卡都被自动点掉了）', 'level=' + st.level);
ok(g.debugAutoState().cards === 0, '选卡队列已清空', 'cards=' + g.debugAutoState().cards);

// 3b) 关键：自动点的必须是「★推荐」那张，不是随便一张
var g3b = newGame();
g3b.begin();
g3b.debugAuto(true);
var lcSeen = null;
for (var f3 = 0; f3 < 40 * 60; f3++) {
  g3b.update(1 / 60);
  if (g3b.getState() === 'levelup' && !lcSeen) {
    var info = g3b.debugLevelCards();
    if (info.list.length === 3 && info.best >= 0) lcSeen = info;
  }
  if (lcSeen && g3b.getState() === 'playing') break;
}
ok(!!lcSeen, '能抓到一次正常的三选一');
if (lcSeen) {
  var pickName = g3b.debugLevelCards().lastPick;
  ok(pickName === lcSeen.list[lcSeen.best].name,
    '自动选的是推荐那张（★）',
    '推荐=' + lcSeen.list[lcSeen.best].name + ' 实选=' + pickName);
}

// 4) 走位：在屏幕内、并且真的在动
var g2 = newGame();
g2.begin();
g2.debugAuto(true);
var cam2 = g2.debugCam();   // 大地图：玩家的合法范围是整张地图，不是一屏
  var WW2 = cam2.ww, WH2 = cam2.wh;
var minX = 9e9, maxX = -9e9, minY = 9e9, maxY = -9e9, outOfBound = 0;
for (var f = 0; f < 600; f++) {
  g2.update(1 / 60);
  var au = g2.debugAutoState();
  if (au.px < 0 || au.px > WW2 || au.py < 0 || au.py > WH2) outOfBound++;
  minX = Math.min(minX, au.px); maxX = Math.max(maxX, au.px);
  minY = Math.min(minY, au.py); maxY = Math.max(maxY, au.py);
}
ok(outOfBound === 0, '自动走位从不飞出屏幕', 'out=' + outOfBound);
ok(maxX - minX > 40 || maxY - minY > 40, '真的在动（不是站桩）',
  'spanX=' + Math.round(maxX - minX) + ' spanY=' + Math.round(maxY - minY));
ok(maxY - minY > 10, '纵向也在微调', 'spanY=' + Math.round(maxY - minY));
ok(g2.debugAutoState().why.indexOf('grid') === 0, '决策理由有记录', g2.debugAutoState().why);

// 5) 终极技：充能满了自己放
var g3 = newGame();
g3.begin();
g3.debugAuto(true);
if (g3.debugSetUltCharge) g3.debugSetUltCharge(9999);
run(g3, 20);
ok(g3.debugUltCharge() < 100, '充能满了会自动放掉（充能归零）', 'charge=' + Math.round(g3.debugUltCharge()));

// 6) 关掉之后不再接管走位
var g4 = newGame();
g4.begin();
g4.debugAuto(true);
run(g4, 120);
g4.debugAuto(false);
var pxBefore = g4.debugAutoState().px;
run(g4, 90);
var pxAfter = g4.debugAutoState().px;
ok(Math.abs(pxAfter - pxBefore) < 60, '关闭后机体不再被自动挪走',
  'dx=' + Math.round(Math.abs(pxAfter - pxBefore)));

// 7) 真能打通关吗（诊断项，不作为硬断言：自动走位只躲不抢）
var g5 = newGame();
g5.begin();
g5.debugAuto(true);
var died = -1, clearedAt = -1;
for (var f5 = 0; f5 < 200 * 60; f5++) {
  g5.update(1 / 60);
  if (g5.getState() === 'over') { died = f5; break; }
  if (clearedAt < 0 && g5.getStats().stage > 1) { clearedAt = f5; break; }
}
var s5 = g5.getState();
var ov = g5.debugDungeonState ? g5.debugDungeonState() : {};
console.log('  · 诊断：第 1 关 ' + (s5 === 'over'
  ? (ov.win ? '通关于 ' : '阵亡于 ') + (died / 60).toFixed(1) + ' 秒'
  : '200 秒内未结束') + '，等级 ' + g5.getStats().level + '，波次 ' + g5.getStats().wave);

console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail ? 1 : 0);
