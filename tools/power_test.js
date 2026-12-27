/* 综合战力回归：装备 / 装备等级 / 机体强化 都要让战力数字往上走。
 * 运行：node tools\power_test.js
 */
var path = require('path');
var DeepSea = require(path.join(__dirname, '..', 'js', 'core.js'));

function makeCtx() {
  var grad = { addColorStop: function () { } };
  return {
    canvas: null, globalAlpha: 1, globalCompositeOperation: 'source-over',
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'top',
    save: function () { }, restore: function () { },
    beginPath: function () { }, closePath: function () { },
    moveTo: function () { }, lineTo: function () { }, quadraticCurveTo: function () { },
    arc: function () { }, ellipse: function () { }, rect: function () { },
    fill: function () { }, stroke: function () { },
    fillRect: function () { }, clearRect: function () { }, strokeRect: function () { },
    translate: function () { }, rotate: function () { }, scale: function () { },
    setTransform: function () { }, drawImage: function () { },
    fillText: function () { }, strokeText: function () { },
    measureText: function () { return { width: 10 }; },
    createLinearGradient: function () { return grad; },
    createRadialGradient: function () { return grad; },
    clip: function () { }, setLineDash: function () { }
  };
}
var ctx = makeCtx();
function makeCanvas() { var cv = { width: 1080, height: 607 }; cv.getContext = function () { return ctx; }; return cv; }
var cv = makeCanvas(); ctx.canvas = cv;
function newGame() {
  return DeepSea.createGame({
    canvas: cv, createCanvas: makeCanvas, height: 607,
    storage: { get: function () { return null; }, set: function () { } }
  });
}
var pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  (' + extra + ')' : '')); }
}

var g = newGame();
var base = g.debugCombatPower();
ok(base === 1000, '新号深潜者综合战力 1,000', 'base=' + base);

g.setHomeTab('equip');
g.render();
var toast0 = g.debugPowerToast();
ok(toast0.txt === '', '首次进装备页不误报「战力提升」', 'txt=' + toast0.txt);

g.debugGiveCores(99999);
var beforeEq = g.debugCombatPower();
g.debugEqSet(2);
var afterEq = g.debugCombatPower();
ok(afterEq > beforeEq, '穿满六件装备战力提升', beforeEq + ' -> ' + afterEq);
g.render();
var toast1 = g.debugPowerToast();
ok(/^战力 \+/.test(toast1.txt) && toast1.t > 0, '装备提升后显示 +N 战力', 'txt=' + toast1.txt);

var beforeLv = g.debugCombatPower();
g.debugUpEq(0);
var afterLv = g.debugCombatPower();
ok(afterLv > beforeLv, '装备升 1 级战力提升', beforeLv + ' -> ' + afterLv);

var beforeShip = g.debugCombatPower();
g.debugUpShip(0);
var afterShip = g.debugCombatPower();
ok(afterShip > beforeShip, '机体强化 1 级战力提升', beforeShip + ' -> ' + afterShip);

var beforeTech = g.debugCombatPower();
g.debugSetTech('gun', 1);
var afterTech = g.debugCombatPower();
ok(afterTech > beforeTech, '科技炮术 1 级战力提升', beforeTech + ' -> ' + afterTech);

g.debugSetShip(7);
ok(g.debugCombatPower() > base, '换深渊意志后战力显著高于新号', 'void=' + g.debugCombatPower());
g.render();
g.debugSetShip(0);
g.render();
var toastDown = g.debugPowerToast();
ok(/^战力 -/.test(toastDown.txt) && !/^战力 -0$/.test(toastDown.txt), '降级/换弱船显示负数战力', 'txt=' + toastDown.txt);

console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail ? 1 : 0);
