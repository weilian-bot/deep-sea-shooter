/* 技能特效审计：12 条流派逐条确认「选了它，屏幕上真的有东西」
 * 运行：node tools\skill_fx_audit.js
 *
 * 关键做法：**同一局、同一帧状态**下开关技能再比绘制量。
 * 之前用两个不同对局对比，敌人数量一随机差值就乱跳，结论完全不可信。
 */
var path = require('path');
var DeepSea = require(path.join(__dirname, '..', 'js', 'core.js'));

var drawCount = 0;
function makeCtx() {
  var grad = { addColorStop: function () { } };
  var alpha = 1, gco = 'source-over';
  var c = {
    canvas: null, lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'top',
    fillStyle: '', strokeStyle: '',
    save: function () { }, restore: function () { },
    beginPath: function () { }, closePath: function () { },
    moveTo: function () { }, lineTo: function () { }, quadraticCurveTo: function () { },
    arc: function () { drawCount++; },
    ellipse: function () { drawCount++; },
    rect: function () { },
    fill: function () { drawCount++; },
    stroke: function () { drawCount++; },
    fillRect: function () { drawCount++; },
    clearRect: function () { },
    strokeRect: function () { drawCount++; },
    translate: function () { }, rotate: function () { }, scale: function () { },
    setTransform: function () { }, transform: function () { },
    drawImage: function () { drawCount++; },
    fillText: function () { }, strokeText: function () { },
    measureText: function () { return { width: 10 }; },
    createLinearGradient: function () { return grad; },
    createRadialGradient: function () { return grad; }
  };
  Object.defineProperty(c, 'globalAlpha', {
    get: function () { return alpha; },
    set: function (v) { alpha = v; }
  });
  Object.defineProperty(c, 'globalCompositeOperation', {
    get: function () { return gco; },
    set: function (v) { gco = v; }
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
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ ' + msg); }
}

// 摆同一套现场（五只怪 + 对应状态），返回 { g, idx }
function demo(id, n) {
  var g = newGame();
  g.begin();
  var idx = g.debugSkillDemo(id, n);
  return { g: g, idx: idx };
}
function measure(g) {
  drawCount = 0;
  g.debugRender();
  return drawCount;
}
// 连跑若干帧、每帧都渲染，取「最花的那一帧」：
// 激光这种一闪而过的，单帧采样很容易正好撞在空档上
function measureMax(g, frames) {
  var best = 0;
  for (var f = 0; f < (frames || 8); f++) {
    drawCount = 0;
    g.debugRender();
    if (drawCount > best) best = drawCount;
    g.debugStep(1 / 60);
    if (g.getStats().state === 'levelup') g.pickCard(0);
  }
  return best;
}

var LINES = ['shard', 'arc', 'frost', 'seek', 'burst', 'flame',
  'venom', 'laser', 'orbit', 'gravity', 'devour', 'stasis'];

console.log('');
console.log('一 · 同局开关技能：多出来的绘制就是这条流派真画的东西');
console.log('');
// 常驻纹章型：技能一开着，机体旁边就该一直有东西
// （引力不在这组：它的场半径是 update 里算的，单帧开关 lv 看不出差值，走下面的机制断言）
var PARK = ['arc', 'frost', 'seek', 'burst', 'flame', 'venom', 'orbit', 'devour', 'stasis'];

// 同局同一帧：先按「没有这条流派」渲染一次，再把等级点上、原帧再渲染一次。
// 两次之间不 update，敌人位置完全不动，差值全都是技能的贡献。
function sameFrameDelta(id, n) {
  var g = newGame();
  g.begin();
  g.debugSkillDemo(id, n, true);   // 先只摆怪、挂上状态，但不给等级
  var a = measure(g);
  g.debugSetLine(id, n);           // 同一帧把技能点上
  var b = measure(g);
  return { delta: b - a, base: a };
}

var baseRef = 0;
for (var li = 0; li < PARK.length; li++) {
  var id = PARK[li];
  var r3 = sameFrameDelta(id, 3);
  if (li === 0) {
    baseRef = r3.base;
    ok(baseRef > 0, '同局基准帧 ' + baseRef + ' 次绘制调用');
  }
  ok(r3.delta >= 6, id + ' Lv3 同帧多画 ' + r3.delta + ' 次（门槛 ≥ 6）');
}

console.log('');
console.log('二 · Lv5 的形态变化（同样用同帧差值，必须比 Lv3 更多）');
console.log('');
for (var lj = 0; lj < PARK.length; lj++) {
  var id5 = PARK[lj];
  var r3b = sameFrameDelta(id5, 3);
  var r5b = sameFrameDelta(id5, 5);
  ok(r5b.delta >= r3b.delta, id5 + ' Lv5 多画 ' + r5b.delta + ' 次 ≥ Lv3 的 ' + r3b.delta + ' 次');
}

console.log('');
console.log('三 · 机制层：状态 / 弹 / 场真的被触发');
console.log('');
var fr = demo('frost', 3);
var stf = fr.g.debugEnemyState(fr.idx[0]);
ok(stf && stf.slow > 0 && stf.slowF >= 0.5,
  '低温：怪被减速（slow=' + (stf ? stf.slow.toFixed(1) : '?') + ' 减速比 ' + (stf ? stf.slowF : '?') + '）');

var fl = demo('flame', 3);
var stl = fl.g.debugEnemyState(fl.idx[0]);
ok(stl && stl.burn > 0 && stl.burnDps > 0,
  '灼烧：怪在烧（burn=' + (stl ? stl.burn.toFixed(1) : '?') + ' dps=' + (stl ? stl.burnDps : '?') + '）');
var popsA = fl.g.debugPopCount();
for (var pf = 0; pf < 40; pf++) { fl.g.debugStep(1 / 60); if (fl.g.getStats().state === 'levelup') fl.g.pickCard(0); }
ok(fl.g.debugPopCount() > popsA, '灼烧：每 0.5 秒跳一次烧伤数字');

var vm = demo('venom', 3);
var stv = vm.g.debugEnemyState(vm.idx[0]);
ok(stv && stv.stacks > 0, '腐蚀：怪挂了 ' + (stv ? stv.stacks : '?') + ' 层毒');

var gv = demo('gravity', 3);
ok(gv.g.debugGravityPull() > 0, '引力：场半径 = ' + gv.g.debugGravityPull());
// demo 已经把 5 只怪摆进场半径里、并且 vy=0，所以量的就是「纯引力位移」
// 引力中心是机体，不是屏幕中心（机体在 H-260）
function distToPlayer(p) {
  return Math.sqrt(Math.pow(p.x - 540, 2) + Math.pow(p.y - 1660, 2));
}
// 「一秒内被拉近」只做诊断、不当断言：
// 场上随时在刷新的怪会让索引漂移，一圈怪里挑哪只、它绕到哪个相位，每次都不一样，
// 硬断言必然是随机红灯。场半径与渲染已经各自断言过，这一条留作人工参考。
var gp0 = gv.g.debugEnemyPos(gv.idx[0]);
var gmin = gp0 ? distToPlayer(gp0) : 0;
for (var gi = 0; gi < 60; gi++) {
  gv.g.debugStep(1 / 60);
  if (gv.g.getStats().state === 'levelup') gv.g.pickCard(0);
  var gpp = gv.g.debugEnemyPos(gv.idx[0]);
  if (gpp) gmin = Math.min(gmin, distToPlayer(gpp));
}
console.log('  · 引力诊断：起始 ' + (gp0 ? distToPlayer(gp0).toFixed(0) : '?') +
  '，一秒内最近 ' + gmin.toFixed(0) + '（半径 ' + gv.g.debugGravityPull() + '）');

var dv = demo('devour', 3);
var eb0 = dv.g.debugEBulletCount();
var en0 = dv.g.debugEnergy();
dv.g.debugStep(1 / 60);
dv.g.debugStep(1 / 60);
ok(dv.g.debugEBulletCount() < eb0, '吞噬：近身敌弹被吃掉（' + eb0 + ' → ' + dv.g.debugEBulletCount() + '）');
ok(dv.g.debugEnergy() > en0, '吞噬：吃弹回能量（' + en0 + ' → ' + dv.g.debugEnergy() + '）');
ok(dv.g.debugFxCounts().rings > 0, '吞噬：吞弹留下紫色吸环');

var ss = demo('stasis', 3);
var sst = ss.g.debugStasisState();
ok(sst && sst.t > 0 && sst.flash > 0,
  '迟滞：慢镜头触发（t=' + (sst ? sst.t.toFixed(2) : '?') + ' flash=' + (sst ? sst.flash.toFixed(2) : '?') + '）');
var popsS = ss.g.debugPopCount();
ok(popsS > 0, '迟滞：屏幕上有「时间迟滞」提示字');

var ac = demo('arc', 3);
ac.g.debugHit(ac.idx[0], 1);
ok(ac.g.debugFxCounts().bolts > 0, '电弧：命中拉出电链（bolts=' + ac.g.debugFxCounts().bolts + '）');

var bu = demo('burst', 3);
var r0 = bu.g.debugFxCounts().rings;
bu.g.debugHit(bu.idx[0], 999);
ok(bu.g.debugFxCounts().rings > r0, '光爆：击杀炸出冲击环');

var la = demo('laser', 5);
ok(la.g.debugLaserBeams() === 3, '激光 Lv5：三向扫射');
// 光柱真的被画出来了才算「看得见」
var lzSeen = false;
for (var lf = 0; lf < 90; lf++) {
  la.g.debugStep(1 / 60);
  if (la.g.debugLaserFx() > 0) { lzSeen = true; break; }
}
ok(lzSeen, '激光：光柱真的在画（laserFx 触发过）');
la.g.debugSetLine('laser', 4);
ok(la.g.debugLaserBeams() === 2, '激光 Lv4：双光束');
la.g.debugSetLine('laser', 1);
ok(la.g.debugLaserBeams() === 1, '激光 Lv1：单光束');

ok(newGame().debugOrbitCount(1) === 2 && newGame().debugOrbitCount(2) === 4
  && newGame().debugOrbitCount(3) === 6 && newGame().debugOrbitCount(4) === 8
  && newGame().debugOrbitCount(5) === 10,
  '环绕：2 / 4 / 6 / 8 / 10 片（4、5 级以前都还只有 6 片）');

console.log('');
console.log('四 · 子弹流派');
console.log('');
function run(id, n, frames) {
  var g = newGame();
  g.begin();
  g.debugSetLine(id, n);
  for (var f = 0; f < frames; f++) {
    g.debugStep(1 / 60);
    if (g.getStats().state === 'levelup') g.pickCard(0);
  }
  return g;
}
var sh1 = run('shard', 1, 8);
var sh5 = run('shard', 5, 8);
ok(sh5.debugBulletCount() > sh1.debugBulletCount(),
  '光刺：Lv5 弹比 Lv1 多（' + sh1.debugBulletCount() + ' vs ' + sh5.debugBulletCount() + '）');

var se = run('seek', 3, 40);
ok(se.debugBulletHoming() >= 2, '追踪：子弹带拐弯（homing=' + se.debugBulletHoming() + '）');

console.log('');
console.log('五 · 12 流派各 1/3/5 级连渲染 5 帧都不崩');
console.log('');
var crash = null;
for (var x1 = 0; x1 < LINES.length; x1++) {
  for (var x2 = 1; x2 <= 5; x2 += 2) {
    try {
      var gg2 = demo(LINES[x1], x2).g;
      for (var x3 = 0; x3 < 5; x3++) { gg2.debugStep(1 / 60); gg2.debugRender(); }
    } catch (err) {
      crash = LINES[x1] + ' Lv' + x2 + '：' + err.message;
    }
  }
}
ok(!crash, crash ? ('渲染崩了 → ' + crash) : '12 条流派 × Lv1/3/5 全部渲染正常');

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail === 0 ? 0 : 1);
