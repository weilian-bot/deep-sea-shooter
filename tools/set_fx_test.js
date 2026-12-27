/* 具名套装的「机制」层：撕裂 / 猎杀洪流 / 反震 / 防线重铸 / 雷链 / 疾风态
 * 运行：node tools\set_fx_test.js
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
    storage: { get: function (k) { return store[k] === undefined ? null : store[k]; }, set: function (k, v) { store[k] = v; } }
  });
}

var pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ ' + msg); }
}

var g = newGame();
g.begin();

console.log('具名套装 · 机制层');
console.log('');

/* 1. 深潜 5 件：撕裂会真的多掉血 */
console.log('深潜 · 撕裂');
g.debugClearEq();
g.debugGiveSet(0, 5);
g.debugArena(2, 600);
var e0 = g.debugEnemyHp(0);
g.debugSetRip(0, 0);
g.debugHit(0, 10);
var a = g.debugEnemyHp(0).hp;
g.debugSetRip(0, 4);
g.debugHit(0, 10);
var b = g.debugEnemyHp(0).hp;
var dmgNoRip = e0.hp - a, dmgRip = a - b;
ok(dmgRip > dmgNoRip * 1.15, '被撕裂的目标多挨伤害（' + dmgNoRip.toFixed(2) + ' → ' + dmgRip.toFixed(2) + '）');
// 25% 概率：打 40 下几乎必然挂上伤口
var hit = 0;
for (var i = 0; i < 40; i++) { g.debugSetRip(1, 0); g.debugHit(1, 1); if (g.debugEnemyHp(1).ripT > 0) { hit = 1; break; } }
ok(hit === 1, '命中能在目标身上撕开伤口（ripT > 0）');
g.debugGiveSet(0, 3);
g.debugSetRip(0, 0);
g.debugHit(0, 10);
ok(g.debugEnemyHp(0).ripT === 0, '只穿 3 件时不会撕伤口（机制要 5 件才开）');

/* 2. 深潜 6 件：猎杀洪流 */
console.log('');
console.log('深潜 · 猎杀洪流');
g.debugGiveSet(0, 6);
g.debugArena(9, 1);
var kills0 = g.debugGetKills();
for (var k = 0; k < 24 && g.debugEnemyCount() > 0; k++) g.debugHit(0, 99);
var fx1 = g.debugSetFx();
ok(g.debugGetKills() >= kills0 + 8, '连杀 8 只（实际 ' + (g.debugGetKills() - kills0) + '）');
ok(fx1.overloadT > 0, '杀满 8 只之后拉起了深渊过载（' + fx1.overloadT.toFixed(2) + ' 秒）');
ok(fx1.kill === 0 || fx1.kill < 8, '计数回到 0 重新攒（剩 ' + fx1.kill + '）');

/* 3. 铁壁 5 件：反震 */
console.log('');
console.log('铁壁 · 反震');
g.debugGiveSet(0, 0);
g.debugGiveSet(1, 5);
g.debugArena(1, 400);
var before = g.debugEnemyHp(0).hp;
g.debugLeak(0);
var ec = g.debugEnemyCount();
ok(before > 0 && (ec === 0 || g.debugEnemyHp(0) === null || g.debugEnemyHp(0).hp < before), '啃防线的那只怪被反震打掉血/打死');

/* 4. 铁壁 6 件：防线重铸 */
console.log('');
console.log('铁壁 · 防线重铸');
g.debugGiveSet(1, 6);
var fxA = g.debugSetFx();
ok(fxA.ironSave === 2, '穿上六件立刻给 2 次重铸（' + fxA.ironSave + '）');
g.debugArena(1, 400);
g.debugSetGuard(1);
var lives0 = g.debugSetFx().lives;
g.debugLeak(0);
var fxB = g.debugSetFx();
ok(fxB.ironSave === 1, '用掉一次重铸（剩 ' + fxB.ironSave + '）');
ok(fxB.lives === lives0, '这一下没有扣命（' + lives0 + ' → ' + fxB.lives + '）');
ok(fxB.guard > fxB.guardMax * 0.5, '防线被拉回到六成以上（' + Math.round(fxB.guard) + '/' + Math.round(fxB.guardMax) + '）');
// 把两次用完，第三次就该走原来的整修逻辑（热机期不扣命，所以只看防线回到满值）
g.debugSetGuard(1); g.debugArena(1, 400); g.debugLeak(0);
g.debugSetGuard(1); g.debugArena(1, 400); g.debugLeak(0);
var fxC = g.debugSetFx();
ok(fxC.ironSave === 0, '两次重铸用完了（剩 ' + fxC.ironSave + ' 次）');
ok(fxC.guard >= fxC.guardMax * 0.95, '第三次破防线走回「整修回满」（' + Math.round(fxC.guard) + '/' + Math.round(fxC.guardMax) + '）');

/* 5. 雷引 5 件：大招期间的雷链 */
console.log('');
console.log('雷引 · 雷链');
g.debugClearEq();
g.debugGiveSet(1, 0);
g.debugGiveSet(2, 5);
g.debugArena(4, 200);
g.debugUlt();
var fxD = g.debugSetFx();
ok(fxD.ultT > 0, '开大之后雷链挂上了（' + fxD.ultT.toFixed(1) + ' 秒）');
var hps0 = [];
for (var q = 0; q < 4; q++) { var hq = g.debugEnemyHp(q); hps0.push(hq ? hq.hp : 0); }
for (var s = 0; s < 60; s++) g.debugStep(0.05);   // 推进 3 秒
var anyDrop = false;
for (var q2 = 0; q2 < 4; q2++) { var hz = g.debugEnemyHp(q2); if (!hz || hz.hp < hps0[q2]) anyDrop = true; }
ok(anyDrop, '大招期间电弧真的电到了人');
ok(g.debugSetFx().ultT < fxD.ultT, '雷链时限在走（' + g.debugSetFx().ultT.toFixed(1) + '）');

/* 6. 疾风 5 件：自动进疾风态 */
console.log('');
console.log('疾风 · 风压');
g.debugClearEq();
g.debugGiveSet(2, 0);
g.debugGiveSet(3, 5);
g.debugSetWind(0, 0.2);
for (var w = 0; w < 20; w++) g.debugStep(0.05);   // 推进 1 秒
var fxE = g.debugSetFx();
ok(fxE.windT > 0, '冷却到点后自动进入疾风态（' + fxE.windT.toFixed(2) + ' 秒）');
ok(fxE.windCd > 6, '疾风态结束后要重新等一段冷却（' + fxE.windCd.toFixed(1) + ' 秒）');

/* 7. 疾风 6 件：疾风态里多发 +2 */
console.log('');
console.log('疾风 · 多发');
g.debugGiveSet(3, 6);
g.debugSetWind(0, 0);
var n0 = g.debugFireOnce();
g.debugSetWind(2, 0);
var n1 = g.debugFireOnce();
ok(n1 - n0 >= 2, '疾风态里一次多打出两发（' + n0 + ' → ' + n1 + '）');

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail === 0 ? 0 : 1);
