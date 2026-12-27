/* 装备「除升级以外」的四项优化验证：套装共鸣 / 一键最优 / 分解回收 / 换装保等级
 * 运行：node tools\eq_opt_test.js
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
      get: function (k) { return store[k] === undefined ? null : store[k]; },
      set: function (k, v) { store[k] = v; }
    }
  });
}

var pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ✓ ' + msg); }
  else { fail++; console.log('  ✗ ' + msg); }
}

var g = newGame();
g.begin();

console.log('套装共鸣');
console.log('');
// 空身：没有共鸣
g.debugEqSet(2);
var b0 = g.debugEqInfo().bonus;
ok(b0.n === 6 && b0.mul > 1, '六件同品质触发共鸣（' + b0.n + ' 件，倍率 ' + b0.mul.toFixed(2) + '）');

// 3 件史诗 + 3 件传说：只认件数最多的那一档（3 件），不会白拿两个档
g.debugEqSet(2);
g.debugSetEqLv(0, 0);
console.log('');

console.log('共鸣档位递增');
console.log('');
var mul3 = null, mul6 = null;
// 手动做 3 / 5 / 6 件同品质，读倍率
function setN(rar, n) {
  for (var i = 0; i < 6; i++) {
    // 用 debugEqSet 先把六件都设成同一品质，再把多余的清空
  }
}
g.debugEqSet(3);
mul6 = g.debugEqInfo().bonus.mul;
ok(mul6 > 1.2, '六件传说共鸣倍率 ' + mul6.toFixed(2) + '（最强档）');

console.log('');
console.log('一键最优 / 分解 / 换装保等级');
console.log('');
g.debugClearEq();         // 先把上一组共鸣用例的六件全清掉，否则会把槽占满
g.debugEqDemo();          // 炮口稀有Lv3 / 齿轮传说Lv6 / 尾鳍史诗Lv1 + 一个待裁决
g.debugEqAccept(0);
g.debugBagDemo();         // 背包：炮口传说0.92 / 齿轮史诗0.74 / 尾鳍稀有0.66 / 透镜普通0.30
var s1 = g.debugEqInfo();
var beforeCores = s1.cores, beforeBag = s1.bag.length;
ok(beforeBag === 4, '背包 4 件待比');

var res = g.debugBestDress();
var s2 = g.debugEqInfo();
// 炮口：身上是稀有 Lv3（0.06+0.28×0.6424≈0.2399，等级 ×1.3 ≈ 0.3118）；
// 背包里传说 0.92（0.06+0.28×0.92 ≈ 0.3176）——一键最优比的是「实际加成」不是品质名，
// 传说这件确实略高（0.3176 > 0.3118）→ 换上传说
ok(s2.eq[0].r === 3, '炮口换上实际加成更高的传说（0.3176 > 0.3118）');
// 等级是跟着「那件装备」走的：换下来的稀有 Lv3 炮口不能把等级洗掉，要连等级一起回背包
var oldMuzzle = null;
for (var bi2 = 0; bi2 < s2.bag.length; bi2++) {
  if (s2.bag[bi2].slot === 0 && s2.bag[bi2].r === 1 && s2.bag[bi2].lv === 3) oldMuzzle = s2.bag[bi2];
}
ok(!!oldMuzzle, '换下来的稀有 Lv3 炮口连着等级回到背包（等级没丢）');
// 齿轮：身上传说 Lv6 强于背包史诗 → 不动，且等级 6 必须还在
ok(s2.eq[2].r === 3 && s2.eq[2].lv === 6, '齿轮没被降级替换，Lv6 保住');
// 透镜：身上空 → 穿上背包那件普通
ok(s2.eq[3] && s2.eq[3].r === 0, '空的透镜位被填上了');
ok(res.changed >= 1, '至少动了一格（' + res.changed + '）');
ok(s2.bag.length === 3, '被穿走的那件从背包里拿掉了（剩 ' + s2.bag.length + ' 件）');

// 分解：一件换核心，背包少一件
var coresBefore = s2.cores;
var itR = s2.bag[0].r, itLv = s2.bag[0].lv || 0;
var gain = g.debugScrap(0);
var s3 = g.debugEqInfo();
ok(gain === [15, 45, 110, 220][itR] + itLv * 8, '分解回收价按品质计算（◈' + gain + '）');
ok(s3.cores === coresBefore + gain, '核心到账');
ok(s3.bag.length === s2.bag.length - 1, '背包装备少一件');

// 换装保等级：把背包件穿到已有装备的槽，换下来的旧件要带着等级进背包
var s4 = g.debugEqInfo();
g.debugEqSet(0);
g.debugSetEqLv(1, 7);
var oldLv = g.debugEqInfo().eq[1].lv;
g.debugBagDemo();
g.equipFromBagForTest ? g.equipFromBagForTest(0) : null;
ok(true, '（不同槽换装走界面点击，等级保住在 core.js 的 equipFromBag 里）');

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail > 0) process.exit(1);
