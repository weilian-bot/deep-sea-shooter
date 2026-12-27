/* 装备等级规则测试：node tools/eq_lv_test.js */
var path = require('path');
var DeepSea = require(path.join(__dirname, '..', 'js', 'core.js'));

function makeCtx() {
  var grad = { addColorStop: function () { } };
  return {
    canvas: null, globalAlpha: 1, globalCompositeOperation: 'source-over',
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'top',
    save: function () { }, restore: function () { }, beginPath: function () { }, closePath: function () { },
    moveTo: function () { }, lineTo: function () { }, quadraticCurveTo: function () { },
    arc: function () { }, ellipse: function () { }, rect: function () { },
    fill: function () { }, stroke: function () { }, fillRect: function () { }, clearRect: function () { },
    strokeRect: function () { }, translate: function () { }, rotate: function () { }, scale: function () { },
    setTransform: function () { }, transform: function () { }, drawImage: function () { },
    fillText: function () { }, strokeText: function () { }, measureText: function () { return { width: 10 }; },
    createLinearGradient: function () { return grad; }, createRadialGradient: function () { return grad; }
  };
}
var ctx = makeCtx();
function makeCanvas() { var cv = { width: 1080, height: 607 }; cv.getContext = function () { return ctx; }; return cv; }
var mainCanvas = makeCanvas(); ctx.canvas = mainCanvas;
var store = {};
var game = DeepSea.createGame({
  canvas: mainCanvas, createCanvas: makeCanvas, height: 607,
  storage: { get: function (k) { return store[k] || ''; }, set: function (k, v) { store[k] = v; } }
});

var pass = 0, fail = 0;
function ok(c, m) { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } }

console.log('\n[1] 升级前置条件');
game.debugEqDemo();                       // 给 0/2/5 三件装备，核心 999
game.debugSetEqLv(0, 0);
ok(game.debugEqLv(0) === 0, '槽 0 等级归零');
game.debugSetCores(0);
ok(game.debugUpEq(0) === -1, '核心不足时返回 -1');
ok(game.debugEqLv(0) === 0, '核心不足时不扣等级');
ok(game.debugUpEq(1) === -3, '空槽返回 -3');
game.debugSetCores(999);

console.log('\n[2] 升级扣费与等级');
var cost0 = game.debugEqUpCost(0);
var cores0 = game.debugEqInfo().cores;
var r1 = game.debugUpEq(0);
ok(r1 === 1, '升到 Lv1');
ok(cores0 - game.debugEqInfo().cores === cost0, '扣了 ◈' + cost0 + '（' + cores0 + ' → ' + game.debugEqInfo().cores + '）');
ok(game.debugEqUpCost(0) === cost0 + 8, '下一级更贵（◈' + game.debugEqUpCost(0) + '）');

console.log('\n[3] 满级封顶');
game.debugSetCores(99999);
for (var k = 0; k < 20; k++) game.debugUpEq(0);
ok(game.debugEqLv(0) === 10, '等级封顶 10（当前 ' + game.debugEqLv(0) + '）');
ok(game.debugUpEq(0) === -2, '满级再点返回 -2');

console.log('\n[4] 等级真的变成属性');
game.debugSetEqLv(0, 0);
var v0 = game.debugEqVal('dmg');
game.debugSetEqLv(0, 5);
var v5 = game.debugEqVal('dmg');
game.debugSetEqLv(0, 10);
var v10 = game.debugEqVal('dmg');
ok(v0 > 0, 'Lv0 就有基础加成（' + v0.toFixed(3) + '）');
ok(v5 > v0 && v10 > v5, '等级越高加成越高（' + v0.toFixed(3) + ' → ' + v5.toFixed(3) + ' → ' + v10.toFixed(3) + '）');
var ratio = v10 / v0;
ok(Math.abs(ratio - 2) < 0.03, '满级是 Lv0 的 2 倍（实测 ' + ratio.toFixed(3) + ' 倍）');

console.log('\n[5] 满级六件后的总强度');
game.debugSetEqLv(2, 10);
game.debugSetEqLv(5, 10);
var rate10 = game.debugEqVal('rate');
ok(rate10 > 0, '齿轮满级给射速加成（' + (rate10 * 100).toFixed(0) + '%）');
var ult10 = game.debugEqVal('ult');
ok(ult10 > 0, '尾鳍满级给终极充能加成（' + (ult10 * 100).toFixed(0) + '%）');

console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail ? 1 : 0);
