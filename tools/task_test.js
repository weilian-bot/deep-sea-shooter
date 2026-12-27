/* 任务系统回归（一关一条版）：node tools/task_test.js
 * 只测逻辑与点击链路：顺序放出 / 达成判定 / 领奖入账 / 重复领取拦截 / 跳转（含副本）/
 * 等级线口径 / 存档持久化。
 */
var path = require('path');
var DeepSea = require(path.join(__dirname, '..', 'js', 'core.js'));

function makeCtx() {
  var grad = { addColorStop: function () { } };
  return {
    canvas: null,
    globalAlpha: 1, globalCompositeOperation: 'source-over',
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'top',
    save: function () { }, restore: function () { }, clip: function () { },
    beginPath: function () { }, closePath: function () { },
    moveTo: function () { }, lineTo: function () { }, quadraticCurveTo: function () { }, arcTo: function () { },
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

var fails = 0;
function ok(cond, msg) {
  if (!cond) { fails++; console.log('  ✗ ' + msg); } else { console.log('  ✓ ' + msg); }
}

function newGame(store) {
  var ctx = makeCtx();
  function makeCanvas() { var cv = { width: 1080, height: 607 }; cv.getContext = function () { return ctx; }; return cv; }
  var main = makeCanvas();
  ctx.canvas = main;
  return DeepSea.createGame({
    canvas: main, createCanvas: makeCanvas, height: 607,
    storage: { get: function (k) { return store[k] || ''; }, set: function (k, v) { store[k] = v; } }
  });
}

var store = {};
var g = newGame(store);
function info(id) {
  return g.debugTaskInfo().filter(function (t) { return t.id === id; })[0];
}

console.log('任务系统回归（一关一条）');
// 20 关主线 + 9 条养成 + 4 条支线
var allTasks = g.debugTaskInfo();
ok(allTasks.length === 33, '任务表共 33 条（实际 ' + allTasks.length + '）');
ok(allTasks.filter(function (t) { return t.cat === 0; }).length === 20, '主线一关一条，共 20 条');
ok(allTasks.filter(function (t) { return t.cat === 1; }).length === 9, '养成线 9 条');
ok(allTasks.filter(function (t) { return t.cat === 2; }).length === 4, '支线（装备副本）4 条');

// 1. 新号只放出每条线的第一条，后面全压着
ok(info('m1').unlocked, '主线第一条已放出');
ok(!info('m2').unlocked, '主线第二条还压着');
ok(info('g1').unlocked && !info('g2').unlocked, '养成线同样只放第一条');
ok(info('s1').unlocked && !info('s3').unlocked, '支线副本同样只放第一条');
ok(!info('m1').done && !info('m1').claimed, '新号没有可领/已领');

// 2. 打完第 1 关：第一条达成，第 2 关那条自动出现
g.debugStageWin(1);
ok(info('m1').done, '通关第 1 关后 m1 达成');
ok(info('m2').unlocked, '打完第 1 关后，第 2 关那条自动出现');
ok(!info('m3').unlocked, '但第 3 关那条仍然压着');

// 3. 领奖：核心 + 招募券入账
g.setHomeTab('task');
g.setTaskCat(0);
var c0 = g.debugCores();
var beforeTick = g.debugGacha().tick;
var tb0 = g.debugTaskRowBtn(0); g.setPointer(tb0.x, tb0.y, true);
g.release();
ok(info('m1').claimed, '点第一行按钮把 m1 领了');
ok(g.debugCores() === c0 + 55, '核心 +55 到账（' + c0 + ' → ' + g.debugCores() + '）');
ok(g.debugGacha().tick === beforeTick + 1, '招募券 +1（' + beforeTick + ' → ' + g.debugGacha().tick + '）');

// 4. 重复领取拦得住（领过的卡会被下一条顶掉，点之前先回任务页）
var c1 = g.debugCores();
g.setHomeTab('task');
var tb1 = g.debugTaskRowBtn(0); g.setPointer(tb1.x, tb1.y, true); g.release();
ok(g.debugCores() === c1, '再点一次不会重复发奖');

// 5. 养成线：点「前往」去飞船页（g1 的目标是强化机体）
g.setHomeTab('task');
g.setTaskCat(1);
var tb2 = g.debugTaskRowBtn(0); g.setPointer(tb2.x, tb2.y, true);
g.release();
ok(g.debugGetTab() === 'ship', '养成第一条点「前往」跳到飞船页（实际 ' + g.debugGetTab() + '）');

// 6. 计数达标后下一条放出来
g.debugTaskBump('shipUp');
ok(info('g1').done, '机体强化计数让 g1 达成');
ok(info('g2').unlocked, 'g1 达成后 g2 放出来');

// 7. 支线：副本打到第 1 档才算，重复刷同一档不顶后面的任务
g.debugDgMark('eq', 1);
ok(info('s1').done, '装备副本第 1 档 -> s1 达成');
g.debugDgMark('eq', 1);
ok(!info('s3').done, '再刷一遍第 1 档不算第 2 档，s3 仍是 ' + info('s3').prog + '/2');
g.debugTaskGo('s1');
ok(g.debugGetTab() === 'stage', '副本任务的「前往」落到关卡页（实际 ' + g.debugGetTab() + '）');

// 8. 主线一关一条：第 5 关、第 10 关各自对应 m5 / m10
g.debugStageWin(5);
ok(info('m5').done, '通关第 5 关 -> m5 达成');
ok(!info('m10').done, '第 10 关那条还没达成（' + info('m10').prog + '/10）');
g.debugStageWin(10);
ok(info('m10').done, '通关第 10 关 -> m10 达成');

// 9. 养成等级线：战机 / 装备各自按「升到几级」判定
g.debugTaskBump('eqUp');
ok(info('g2').done, '装备强化一次 -> g2 达成');
g.debugTaskBump('pull');
ok(info('g3').done, '招募一次 -> g3 达成');
g.debugTaskLevels(3, 3);
ok(info('g5').done, '战机 Lv3 -> g5 达成');
ok(info('g6').done, '装备 Lv3 -> g6 达成');
ok(!info('g8').done, '战机 Lv3 还不到 Lv6，g8 停在 ' + info('g8').prog + '/6');
g.debugTaskLevels(6, 6);
ok(info('g8').done && info('g9').done, 'Lv6 / Lv6 -> g8、g9 达成');
g.debugTaskLevels(10, 10);
ok(info('g11').done && info('g12').done, '满级 -> g11、g12 达成');

// 10. 支线四档走完
g.debugDgMark('eq', 4);
ok(info('s7').done, '四档都打过后 s7 达成');

// 11. 存档持久化
var g2 = newGame(store);
var after = g2.debugTaskInfo();
ok(after.filter(function (t) { return t.id === 'm1'; })[0].claimed, '重启后 m1 仍是已领取');
ok(after.filter(function (t) { return t.id === 'm2'; })[0].unlocked, '重启后 m2 依然是放出来的');
ok(after.filter(function (t) { return t.id === 's1'; })[0].done, '重启后副本档位进度还在');

console.log(fails === 0 ? '\n任务系统回归通过' : '\n失败 ' + fails + ' 项');
process.exit(fails === 0 ? 0 : 1);
