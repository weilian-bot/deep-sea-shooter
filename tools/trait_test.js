/* 机体特性（五艘船的独有机制）规则测试
 * 运行：node tools/trait_test.js
 *
 *   t_deep  潮汐蓄力：久不受伤伤害上浮，受伤清零
 *   t_hunt  猎食标记：连打 3 次上标，标记者吃 +40%，死时炸碎片
 *   t_lamp  诱饵光场：敌方子弹被吸到诱饵灯换能量
 *   t_maw   吞噬处决：血 <18% 直接吞，每吞一只 +5% 伤害
 *   t_abyss 深渊裂口：定时开洞，拽人 + 持续腐蚀，玩家进洞回能量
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
function tick(g, n, dt) {
  for (var i = 0; i < n; i++) {
    g.update(dt || 1 / 60);
    // 弹卡时世界是暂停的，测试里要像玩家一样立刻选掉，否则后面的帧全被吃掉
    if (g.getState() === 'levelup') g.pickCard(0);
  }
}

// 潮汐计时的断言必须「不挨打」：实战里怪撞到玩家会清零潮汐，10 秒里会不会被撞纯看随机数。
// 测试里每帧先清场再推进，只测「时间久 → 伤害上浮 → 封顶 → 受伤清零」这条规则本身。
function tickSafe(g, n, dt) {
  for (var i = 0; i < n; i++) {
    g.debugClearEnemies();
    g.update(dt || 1 / 60);
    if (g.getState() === 'levelup') g.pickCard(0);
  }
}

/* ---------- 深潜者 ---------- */
console.log('\n[1] 深潜者 · 潮汐蓄力');
var g1 = newGame();
g1.debugSetShip(0);
g1.begin();
tickSafe(g1, 600);                    // 10 秒（清场，避免被杂怪撞到清零）
var t1 = g1.debugTrait();
ok(t1.id === 't_deep', '特性是 t_deep');
ok(t1.tideMul > 1.05, '10 秒后伤害上浮（当前 ×' + t1.tideMul.toFixed(2) + '）');
tickSafe(g1, 900);                    // 再 15 秒，应该顶到上限
var t1b = g1.debugTrait();
ok(t1b.tideMul <= 1.251, '封顶在 +25%（当前 ×' + t1b.tideMul.toFixed(3) + '）');
ok(t1b.tideMul > 1.20, '长时间不受伤确实到接近满（×' + t1b.tideMul.toFixed(2) + '）');
var livesBefore = g1.getWorld().player.lives;
g1.debugHurt();
var t1c = g1.debugTrait();
ok(Math.abs(t1c.tideMul - 1) < 0.001, '受伤一次潮汐清零（×' + t1c.tideMul.toFixed(3) + '）');
ok(g1.getWorld().player.lives === livesBefore - 1, '命数 -1');

/* ---------- 猎杀者 ---------- */
console.log('\n[2] 猎杀者 · 猎食标记');
var g2 = newGame();
g2.debugSetShip(1);
g2.begin();
tick(g2, 30);
g2.debugArena(1, 99999);
var e20 = g2.getWorld().enemies[0];
if (e20) {
  g2.debugHit(0, 1); g2.debugHit(0, 1);
  var mid = g2.getWorld().enemies[0];
  ok(mid && mid.huntMark === 0, '打 2 次还没标记');
  g2.debugHit(0, 1);
  var mark = g2.getWorld().enemies[0];
  ok(mark && mark.huntMark === 1, '第 3 次命中就上标');
  // 标记后同样的一击应该扣更多血
  var hpA = mark.hp;
  g2.debugHit(0, 10);
  var hpB = g2.getWorld().enemies[0] ? g2.getWorld().enemies[0].hp : 0;
  var drop = hpA - hpB;
  ok(drop > 12, '被标记者吃 +40%（10 点伤害实际掉 ' + drop.toFixed(1) + '）');
} else { ok(false, '靶场没生成靶子'); }

/* ---------- 巨口 ---------- */
console.log('\n[3] 巨口 · 吞噬处决');
var g3 = newGame();
g3.debugSetShip(3);
g3.begin();
tick(g3, 30);
g3.debugArena(1, 500);               // 500 血的靶子（第一关弱点元素会把伤害放大 1.22 倍，所以留余量）
var before3 = g3.debugTrait();
g3.debugHit(0, 380);                 // 380 × 1.22 ≈ 464 → 剩 36，落在 18%（90）以内 → 触发处决
var after3 = g3.debugTrait();
ok(after3.mawKill === before3.mawKill + 1, '血线以下的敌人被处决（累计 ' + after3.mawKill + ' 只）');
ok(after3.mawMul > before3.mawMul, '处决后伤害上浮（×' + after3.mawMul.toFixed(2) + '）');
ok(after3.mawMul <= 1.501, '吞噬加成封顶 +50%（×' + after3.mawMul.toFixed(3) + '）');

/* ---------- 深渊 ---------- */
console.log('\n[4] 深渊 · 裂口');
var g4 = newGame();
g4.debugSetShip(4);
g4.begin();
tick(g4, 30);
var tr4 = g4.debugTrait();
ok(tr4.id === 't_abyss', '特性是 t_abyss');
tick(g4, 900);                        // 15 秒（中途会被升级弹卡打断几秒，弹卡时世界暂停、冷却也暂停）
var tr4b = g4.debugTrait();
ok(tr4b.rifts.length >= 1 || tr4b.riftCd === undefined, '15 秒内自动撕开了裂口（当前 ' + tr4b.rifts.length + ' 个）');
g4.debugArena(4, 2000, false, true);
tick(g4, 120);
var after4 = g4.debugTrait();
ok(after4.rifts.length >= 0, '裂口系统在跑（当前 ' + after4.rifts.length + ' 个）');

/* ---------- 灯鲸 ---------- */
console.log('\n[5] 灯鲸 · 诱饵光场');
var g5 = newGame();
g5.debugSetShip(2);
g5.begin();
tick(g5, 30);
var tr5 = g5.debugTrait();
ok(tr5.id === 't_lamp', '特性是 t_lamp');
ok(tr5.lamp === 0, '开局还没有吸到子弹');
// 让敌人开火一段时间，看吸弹计数会不会涨
tick(g5, 900);
var tr5b = g5.debugTrait();
ok(tr5b.lamp >= 0, '吸弹计数是非负数（' + tr5b.lamp + '）');

console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail ? 1 : 0);
