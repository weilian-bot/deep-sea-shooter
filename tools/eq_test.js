/* 装备洗练的规则验证：锁定 / 保留 / 采用
 * 运行：node tools\eq_test.js
 * 只测状态机，不测画面。断言失败就抛错，退出码非 0。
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
g.debugEqDemo();          // 给足核心，并摆出演示状态
g.debugEqAccept(0);       // 清掉演示留下的那个候选
ok(g.debugEqInfo().cores >= 30, '测试起始核心充足（◈ ' + g.debugEqInfo().cores + '）');

console.log('装备洗练状态机');
console.log('');

// 1. 洗一次只产生候选，原属性不动
var before = JSON.parse(JSON.stringify(g.debugEqInfo().eq[1]));   // 快照，避免被引用串改
g.debugSetEqLv(1, 5);                  // 先给这格升到 5 级，专门盯着「洗练会不会把等级洗掉」
var lvBefore = g.debugEqInfo().eq[1].lv || 0;
var r = g.debugEqReroll(1);
var st = g.debugEqInfo();
ok(r >= 0, '洗练返回品质 ' + r);
ok(st.eq[1].v === before.v && st.eq[1].r === before.r, '洗练后原属性没被覆盖');
ok(st.pend[1] && st.pend[1].r === r, '候选已生成，等裁决');

// 2. 采用：候选写进原属性
var pick = st.pend[1];
g.debugEqAccept(1);
st = g.debugEqInfo();
ok(st.eq[1] && st.eq[1].v === pick.v && st.eq[1].r === pick.r, '采用后原属性 = 候选');
// 采用的是「词条」，这件装备自己升过的级必须保住，不许被洗练清零
ok((st.eq[1].lv || 0) === lvBefore, '采用后等级保留（洗练不清等级）');
ok(st.pend[1] === null, '采用后候选清空');

// 3. 保留：原属性不变，候选丢弃
var before2 = g.debugEqInfo().eq[2];
g.debugEqReroll(2);
g.debugEqKeep(2);
st = g.debugEqInfo();
ok(JSON.stringify(st.eq[2]) === JSON.stringify(before2), '保留后原属性不变');
ok(st.pend[2] === null, '保留后候选清空');

// 4. 锁定：锁上后不能再洗
g.debugEqLock(3);
st = g.debugEqInfo();
ok(st.lock[3] === 1, '锁定状态写入存档');
var lockedRet = g.debugEqReroll(3);
ok(lockedRet === -2, '锁定部位洗练被拒绝（返回 -2）');
ok(g.debugEqInfo().cores === st.cores, '被拒绝的洗练不扣核心');

// 5. 解锁后能洗
g.debugEqLock(3);
st = g.debugEqInfo();
ok(st.lock[3] === 0, '再点一次解锁');
ok(g.debugEqReroll(3) >= 0, '解锁后可以正常洗');

// 6. 核心不够时不产生候选
var broke = newGame();
broke.begin();
broke.debugEqDemo();
var guard = 0;
while (broke.debugEqReroll(0) >= 0 && guard < 100) guard++;   // 一直洗到钱不够
ok(broke.debugEqReroll(0) === -1, '核心不足时返回 -1');
var cBefore = broke.debugEqInfo().cores;
ok(broke.debugEqReroll(0) === -1 && broke.debugEqInfo().cores === cBefore, '核心不足时不扣钱');

// 7. 洗练只抬数值，不跨品质：白件洗十次还是白件，顶也顶到白件的上限
var cap = newGame();
cap.begin();
cap.debugEqDemo();                 // 炮口是「稀有」
var baseR = cap.debugEqInfo().eq[0].r;
var cross = 0;
for (var ci = 0; ci < 12; ci++) {
  cap.debugGiveCores(9999);
  var rr2 = cap.debugEqReroll(0);
  if (rr2 !== baseR) cross++;
  cap.debugEqAccept(0);
}
ok(cross === 0, '洗练 12 次都没跳出「' + baseR + '」这一档品质（越档 ' + cross + ' 次）');
var bandTop = 0.66;                // 稀有件满值档 44%~66%
ok(cap.debugEqInfo().eq[0].v <= bandTop + 1e-6, '稀有件的数值封在 66% 满值（实际 ' + (cap.debugEqInfo().eq[0].v).toFixed(3) + '）');

console.log('');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail > 0) process.exit(1);
