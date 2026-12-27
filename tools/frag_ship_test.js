/* 典藏舰「超模」回归：面板要压常规船，超典藏要等于两艘典藏的三倍，
 * 大招要真的能打出伤害（不是只有光效）。
 * 运行：node tools\frag_ship_test.js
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
    setTransform: function () { }, drawImage: function () { },
    fillText: function () { }, strokeText: function () { },
    measureText: function () { return { width: 10 }; },
    createLinearGradient: function () { return grad; },
    createRadialGradient: function () { return grad; },
    clip: function () { }, setLineDash: function () { }
  };
}

var ctx = makeCtx();
function makeCanvas() {
  var cv = { width: 1080, height: 607 };
  cv.getContext = function () { return ctx; };
  return cv;
}
var mainCanvas = makeCanvas();
ctx.canvas = mainCanvas;

function newGame() {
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

// 舰队索引：0 深潜者 1 猎杀者 2 灯鲸 3 巨口 4 深渊 5 星穹 6 永潮 7 深渊意志
var IDX = { star: 5, tide: 6, void: 7, abyss: 4 };

console.log('典藏舰强度');
var g = newGame();

var base = g.debugShipPower(IDX.abyss);
var star = g.debugShipPower(IDX.star);
var tide = g.debugShipPower(IDX.tide);
var voidP = g.debugShipPower(IDX['void']);
ok(star > base * 3 && tide > base * 3, '两艘典藏面板都压过常规最强船三倍', 'base=' + base + ' star=' + star + ' tide=' + tide);
var mid = (star + tide) / 2;
ok(voidP > mid * 2.7 && voidP < mid * 3.4, '超典藏 ≈ 两艘典藏的三倍', 'void=' + voidP + ' mid=' + mid.toFixed(2));

// 大招系数：超典藏也要是典藏的三倍上下
var ultStar, ultTide, ultVoid;
g.debugSetShip(IDX.star); g.debugSetStage(1); g.begin(); ultStar = g.debugUltState();
g.debugSetShip(IDX.tide); g.begin(); ultTide = g.debugUltState();
g.debugSetShip(IDX['void']); g.begin(); ultVoid = g.debugUltState();
ok(ultStar.mul > 2 && ultTide.mul > 2, '两艘典藏大招系数 > 2', JSON.stringify([ultStar.mul, ultTide.mul]));
ok(ultVoid.mul > ultStar.mul * 2.7 && ultVoid.mul > ultTide.mul * 2.7, '超典藏大招系数是典藏的三倍',
  JSON.stringify([ultStar.mul, ultTide.mul, ultVoid.mul]));
ok(ultVoid.nova > ultStar.nova * 2.5, '超典藏全屏爆也按三倍算', JSON.stringify([ultStar.nova, ultVoid.nova]));
ok(ultVoid.cd < ultStar.cd, '超典藏特性周期更短', JSON.stringify([ultStar.cd, ultVoid.cd]));

// 大招伤害：真的打到怪才算「伤害爆炸」
function ultDamage(shipIdx) {
  Math.random = (function (s) {
    s = s % 2147483647; if (s <= 0) s += 2147483646;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483647; };
  })(99991);
  var g2 = newGame();
  g2.debugSetShip(shipIdx);
  g2.debugSetStage(1);
  g2.begin();
  // 大地图：pin 点要按「世界 → 屏幕」换算（除以 BZ 再减相机），否则写死 540,1500 会被当成地图里的绝对点
  var cpin = g2.debugCam(), bzpin = g2.debugBZ();
  var pinX = (cpin.playerX - cpin.x) * bzpin, pinY = (cpin.playerY - cpin.y) * bzpin;
  for (var f = 0; f < 60 * 40; f++) {
    if (g2.getState() === 'levelup') { g2.pickCard(0); continue; }
    if (g2.getState() !== 'playing') break;
    g2.setPointer(pinX, pinY, true);
    g2.update(1 / 60);
  }
  // 先清场再摆三只靶子：不清场的话，「场上还剩几只怪」取决于这船前面 40 秒清得多快，
  // 越强的船留的靶子越少，伤害反而越低，这条断言就没意义了
  if (g2.debugFreezeExp) g2.debugFreezeExp(true);   // 测大招伤害期间冻结升级弹卡，别让选卡暂停世界
  if (g2.debugClearEnemies) g2.debugClearEnemies();
  // 靶子要摆在「当前视野」里：大地图下视野只是整张地图的一部分，写死世界坐标会摆到画面外，
  // 而画面外的目标不结算伤害（damageEnemy 有视野判定），测出来就永远是 0
  var cm3 = g2.debugCam();
  var tcx = cm3.playerX - 140, tcy = cm3.playerY;
  // 注意 debugSpawnDummy 的参数顺序是 (hp, x, y)
  g2.debugSpawnDummy(600, tcx, tcy - 300);
  g2.debugSpawnDummy(520, tcx, tcy);
  g2.debugSpawnDummy(600, tcx, tcy + 300);
  g2.update(1 / 60);
  var before = g2.debugGetDamage ? g2.debugGetDamage() : 0;
  var enemies = g2.getWorld().enemies.length;
  g2.debugFireUlt();
  // 星陨是延迟落地的弹幕、虚空坍缩要 2.4 秒才引爆：这里跑到 3.5 秒，看完整一发大招
  for (var f2 = 0; f2 < 210; f2++) g2.update(1 / 60);
  var after = g2.debugGetDamage ? g2.debugGetDamage() : 0;
  return { dmg: Math.round(after - before), enemies: enemies };
}

var uStar = ultDamage(IDX.star), uVoid = ultDamage(IDX['void']);
ok(uStar.dmg > 300, '星穹开大有实打实的伤害', JSON.stringify(uStar));
ok(uVoid.dmg > uStar.dmg * 2, '深渊意志同一时刻伤害是典藏的两倍以上', 'star=' + uStar.dmg + ' void=' + uVoid.dmg);

// 星穹的全屏爆会扫到 Boss：以前这里把 bossAlive 当成 Boss 对象用，Boss 一波直接崩
(function () {
  try {
    var gBoss = newGame();
    gBoss.debugSetShip(IDX.star);
    gBoss.debugSetStage(10);
    gBoss.begin();
    gBoss.debugBoss(0);
    gBoss.debugFireUlt();
    for (var fb = 0; fb < 210; fb++) gBoss.update(1 / 60);
    ok(true, '星穹全屏爆命中 Boss 不崩');
  } catch (e) {
    ok(false, '星穹全屏爆命中 Boss 不崩', e.message);
  }
})();

// 特性：潮涌要打出伤害（不是只有光圈）
(function () {
  var g3 = newGame();
  g3.debugSetShip(IDX.tide);
  g3.debugSetStage(1);
  g3.begin();
  for (var f = 0; f < 60 * 30; f++) {
    if (g3.getState() === 'levelup') { g3.pickCard(0); continue; }
    if (g3.getState() !== 'playing') break;
    g3.setPointer(540, 1500, true);
    g3.update(1 / 60);
  }
  // 环弹要打真靶：场上怪物稀疏时一圈弹本来就只能蹭到两发，先把靶子摆好再测。
  // 大地图下 debugSpawnDummy 吃的是世界坐标，写死 (300,1000) 会摆到视野外；且 150 帧内若弹
  // 升级选卡会把世界冻住，所以先冻结经验、清场，再按相机位置摆三只真靶。
  if (g3.debugFreezeExp) g3.debugFreezeExp(true);
  if (g3.debugClearEnemies) g3.debugClearEnemies();
  var c3 = g3.debugCam();
  g3.debugSpawnDummy(400, c3.playerX - 240, c3.playerY);
  g3.debugSpawnDummy(400, c3.playerX, c3.playerY - 140);
  g3.debugSpawnDummy(400, c3.playerX + 240, c3.playerY);
  g3.update(1 / 60);
  var b0 = g3.debugGetDamage();
  var trait = g3.debugShipTraitFire();
  for (var f2 = 0; f2 < 150; f2++) {
    if (g3.getState() === 'levelup') { g3.pickCard(0); continue; }
    g3.update(1 / 60);
  }
  var d0 = g3.debugGetDamage() - b0;
  ok(d0 > 30, '潮涌环弹是真伤害', 'trait=' + trait + ' dmg=' + Math.round(d0));
})();

console.log('');
console.log(fail === 0 ? ('全部通过 · ' + pass + ' 项') : ('失败 ' + fail + ' 项 / 共 ' + (pass + fail) + ' 项'));
process.exit(fail === 0 ? 0 : 1);
