/* 八艘舰的大招：必须一人一套，不能全是激光
 * 运行：node tools/ult_test.js
 *
 * 验收口径：
 *   1. 8 艘舰映射到 8 个不同的终极技（类型/名字都不重复）
 *   2. 每个大招都能真的打出伤害、跑 5 秒不出 NaN
 *   3. 三个新大招的实体真的出现了（星陨 / 潮墙 / 黑洞）
 *   4. 激光只留给深渊舰：深渊裂空有光柱，潮汐裂阵没有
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

function newGame(shipIdx) {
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
      get: function (k) { return store[k] || ''; },
      set: function (k, v) { store[k] = v; }
    }
  });
  if (g.debugSetShip) g.debugSetShip(shipIdx);
  if (g.debugGo) g.debugGo(); else g.setPointer(540, 1230, true);   // 出击按钮（横屏后走调试入口）
  if (g.debugMix) g.debugMix();        // 摆六只怪，保证大招有目标
  if (g.debugFreezeExp) g.debugFreezeExp(true);   // 只测大招：击杀升级弹卡会把世界暂停，别干扰读数
  return g;
}

var pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (detail ? '　' + detail : '')); }
}

var SHIP_NAMES = ['深潜者', '猎杀者', '灯鲸', '巨口', '深渊', '星穹', '永潮', '深渊意志'];
var EXPECT = ['潮汐裂阵', '猎食编队', '灯笼鱼群', '吞噬风暴', '深渊裂空', '星陨天幕', '永潮淹没', '虚空坍缩'];

console.log('一、八艘舰 → 八个不同的大招');
var types = [];
for (var i = 0; i < 8; i++) {
  var g0 = newGame(i);
  var u0 = g0.debugUltInfo();
  types.push(u0.type);
  ok(SHIP_NAMES[i] + ' → ' + EXPECT[i], u0.name === EXPECT[i], '实际 ' + u0.name);
}
ok('8 个 ultType 互不重复', (function () {
  var seen = {};
  for (var k = 0; k < types.length; k++) {
    if (seen[types[k]]) return false;
    seen[types[k]] = 1;
  }
  return true;
})(), '类型 ' + types.join('/'));

console.log('二、每个大招都真的能打、跑 5 秒不出 NaN');
for (var s = 0; s < 8; s++) {
  var g = newGame(s);
  var dmg0 = g.debugGetDamage();
  g.debugFireUlt();
  var info = g.debugUltInfo();
  var nan = 0;
  for (var f = 0; f < 300; f++) {
    g.debugStep(1 / 60);
    var st = g.getStats();
    if (!isFinite(st.score) || !isFinite(st.lives) || !isFinite(st.energy) ||
        !isFinite(st.enemies) || !isFinite(st.bullets) || !isFinite(st.level)) nan++;
  }
  var dmg1 = g.debugGetDamage();
  ok(SHIP_NAMES[s] + ' 的大招打出伤害', dmg1 > dmg0, (dmg1 - dmg0).toFixed(1) + ' 伤害');
  ok(SHIP_NAMES[s] + ' 的大招 300 帧无 NaN', nan === 0, 'NaN ' + nan);
}

console.log('三、三个新大招的实体真的落地');
var gs = newGame(5); gs.debugFireUlt();
ok('星穹开大立刻有陨星', gs.debugUltInfo().meteors >= 12, '陨星 ' + gs.debugUltInfo().meteors);
var gw = newGame(6); gw.debugFireUlt();
ok('永潮开大立刻有三道潮墙', gw.debugUltInfo().waves === 3, '潮墙 ' + gw.debugUltInfo().waves);
var gv = newGame(7); gv.debugFireUlt();
ok('深渊意志开大立刻有黑洞', gv.debugUltInfo().voidT > 0, 'voidT ' + gv.debugUltInfo().voidT.toFixed(2));
for (var f2 = 0; f2 < 300 && gv.debugUltInfo().boom !== true; f2++) gv.debugStep(1 / 60);   // 命中顿帧会占用帧数，多跑一点
ok('黑洞 2.4 秒后确实坍缩引爆', gv.debugUltInfo().boom === true);

console.log('四、激光只属于深渊舰');
var gd = newGame(0); gd.debugFireUlt();
ok('深潜者·潮汐裂阵没有激光', gd.debugUltInfo().beamT === 0, 'beamT ' + gd.debugUltInfo().beamT);
var ga = newGame(4); ga.debugFireUlt();
ok('深渊·深渊裂空保留唯一光柱', ga.debugUltInfo().beamT > 0, 'beamT ' + ga.debugUltInfo().beamT);

console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail) process.exit(1);
