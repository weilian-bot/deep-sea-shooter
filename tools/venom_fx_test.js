/* 腐蚀（venom）特效与持续伤害验证
 * 运行：node tools\venom_fx_test.js
 * 覆盖：命中挂毒 / 2 级 5 层封顶 / 6 秒持续 / 每 0.5 秒报毒伤 / 3 级毒死扩散 / Boss 不吃毒但仍有反馈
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
function newGame(store) {
  var ctx = makeCtx();
  function makeCanvas() {
    var cv = { width: 1080, height: 607 };
    cv.getContext = function () { return ctx; };
    return cv;
  }
  var mainCanvas = makeCanvas();
  ctx.canvas = mainCanvas;
  var st = store || {};
  return DeepSea.createGame({
    canvas: mainCanvas,
    createCanvas: makeCanvas,
    height: 607,
    storage: {
      get: function (k) { return st[k] === undefined ? null : st[k]; },
      set: function (k, v) { st[k] = v; }
    }
  });
}

var pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ ' + msg); }
}

console.log('');
console.log('腐蚀 · 挂毒');
console.log('');
var g = newGame({});
g.begin();
g.debugSetLine('venom', 1);
var d0 = g.debugSpawnDummy(100);
ok(d0 >= 0, '摆了一只 100 血的毒罐子（前置）');
g.debugHit(d0, 1);
var p1 = g.debugEnemyPoison(d0);
ok(p1 && p1.stacks === 1, '命中一次挂 1 层毒（stacks=' + (p1 ? p1.stacks : 'null') + '）');
ok(p1 && p1.t > 5, '毒持续 6 秒左右（t=' + (p1 ? p1.t.toFixed(1) : '?') + '）');
g.debugHit(d0, 1);
p1 = g.debugEnemyPoison(d0);
ok(p1 && p1.stacks === 2, '再命中一次叠到 2 层');

g.debugSetLine('venom', 2);
for (var i = 0; i < 6; i++) g.debugHit(d0, 1);
p1 = g.debugEnemyPoison(d0);
ok(p1 && p1.stacks === 5, '2 级毒最多 5 层（实际 ' + (p1 ? p1.stacks : '?') + '）');

// 大地图：「可命中」要求靶子落在当前视野里，所以第二只罐子也要按默认的相机相对位置摆
var d1 = g.debugSpawnDummy(100);
g.debugSetLine('venom', 1);
for (var i2 = 0; i2 < 6; i2++) g.debugHit(d1, 1);
var p2 = g.debugEnemyPoison(d1);
ok(p2 && p2.stacks === 3, '1 级毒最多 3 层（实际 ' + (p2 ? p2.stacks : '?') + '）');

console.log('');
console.log('腐蚀 · 每 0.5 秒报毒伤');
console.log('');
var g2 = newGame({});
g2.begin();
g2.debugSetLine('venom', 2);
// 血量给足：割草模式下主角会自动开火，血少的靶子在测量期间就被打死了，索引会落到别的怪身上
var e2hp = 99999;
var e2i = g2.debugSpawnDummy(e2hp);
g2.debugHit(e2i, 1);
g2.debugHit(e2i, 1);
var pops0 = g2.debugPopCount();
// 只看 25 帧（约 0.42 秒）：毒伤数字的 ttl 是 0.58 秒，跑太久旧的已经过期回收，计数会回落
for (var f = 0; f < 25; f++) {
  g2.debugStep(1 / 60);
  if (g2.getStats().state === 'levelup') g2.pickCard(0);
}
var pops1 = g2.debugPopCount();
ok(pops1 > pops0, '毒伤数字有跳出来（pops ' + pops0 + ' → ' + pops1 + '）');
// 池子里怪物死/刷会让下标漂移：按「最大血量」重新找这只靶子，而不是死盯 e2i
function findDummyHp(gg, mx) {
  for (var k = 0; k < gg.debugEnemyCount(); k++) {
    var h = gg.debugEnemyHp(k);
    if (h && h.maxHp === mx) return h.hp;
  }
  return null;
}
var hpBefore = findDummyHp(g2, e2hp);
for (var f2 = 0; f2 < 60; f2++) {
  g2.debugStep(1 / 60);
  if (g2.getStats().state === 'levelup') g2.pickCard(0);
}
var hpAfter = findDummyHp(g2, e2hp);
ok(hpAfter !== null && hpBefore !== null && hpAfter < hpBefore, '持续伤害真的在扣血（' +
  (hpBefore === null ? '丢失' : hpBefore.toFixed(1)) + ' → ' + (hpAfter === null ? '丢失' : hpAfter.toFixed(1)) + '）');

console.log('');
console.log('腐蚀 · 3 级毒死扩散');
console.log('');
var g3 = newGame({});
g3.begin();
g3.debugSetLine('venom', 3);
// 先摆邻居、后摆被毒死的那只：杀掉后面的元素不会让前面的索引错位
// 坐标跟着相机走（大地图下固定坐标会落到视野外，打不动也扩散不到）
var cm3 = g3.debugCam();
var v1 = g3.debugSpawnDummy(100, cm3.x + cm3.vw * 0.5 + 70, cm3.y + cm3.vh * 0.5);
var v0 = g3.debugSpawnDummy(100, cm3.x + cm3.vw * 0.5, cm3.y + cm3.vh * 0.5);
g3.debugHit(v0, 1);
g3.debugHit(v0, 999);      // 毒死它
var p3 = g3.debugEnemyPoison(v1);
ok(p3 && p3.stacks > 0, '3 级：毒死的怪会把毒喷给周围（邻怪 stacks=' + (p3 ? p3.stacks : 'null') + '）');

console.log('');
console.log('腐蚀 · Boss 不吃毒');
console.log('');
var g4 = newGame({});
g4.begin();
g4.debugSetLine('venom', 3);
g4.debugBoss(0);
// Boss 不一定在数组末尾（acquire 会复用空位），得自己找出来
var nb = g4.debugEnemyCount(), bi = -1;
for (var qi = 0; qi < nb; qi++) {
  var st4 = g4.debugEnemyHp(qi);
  if (st4 && st4.isBoss) { bi = qi; break; }
}
ok(bi >= 0, '找到场上的 Boss（index=' + bi + '）');
g4.debugHit(bi, 1);
var bp = g4.debugEnemyPoison(bi);
ok(!bp || bp.stacks === 0, 'Boss 不会被挂毒（stacks=' + (bp ? bp.stacks : 'null') + '）');

console.log('');
console.log('腐蚀 · 渲染');
console.log('');
var g5 = newGame({});
var rErr = null;
try {
  g5.begin();
  g5.debugVenomDemo();
  for (var f3 = 0; f3 < 20; f3++) {
    g5.debugStep(1 / 60);
    if (g5.getStats().state === 'levelup') g5.pickCard(0);
    g5.debugRender();
  }
} catch (e) { rErr = e; }
ok(!rErr, '中毒怪渲染 20 帧不抛异常' + (rErr ? '（' + rErr.message + '）' : ''));

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail > 0) process.exit(1);
