/* 三选一「★ 推荐」的打分自测
 * 运行：node tools\rec_rank_test.js
 *
 * 重点验证用户反馈的那一幕：已经投了 2 级的紫色流派卡，
 * 不能输给「射速 -6%」这种通用数值卡。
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

var ctx = makeCtx();
var cv = { width: 1080, height: 607, getContext: function () { return ctx; } };
ctx.canvas = cv;
var store = {};
var game = DeepSea.createGame({
  canvas: cv,
  createCanvas: function () { return { width: 1080, height: 607, getContext: function () { return ctx; } }; },
  height: 607,
  storage: { get: function (k) { return store[k] === undefined ? null : store[k]; }, set: function (k, v) { store[k] = v; } }
});

var pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) { pass++; console.log('  ✓ ' + name + (extra ? '（' + extra + '）' : '')); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '（' + extra + '）' : '')); }
}
function score(id, rar, tag, isGlobal) {
  var r = game.debugCardScore([{ id: id, rar: rar, tag: tag || '', global: !!isGlobal }]);
  return r[0];
}

// 1. 用户截图那一幕：紫卡已投 1 级（选完到 2 级、还没质变）vs 普通射速
game.debugSetLv('shard', 1);
var shard = score('shard', 'rare', '单体');
var rate = score('g_rate', 'common', '基础', true);
check('已投 1 级的紫流派卡 > 普通射速', shard.score > rate.score, 'shard=' + shard.score + ' vs rate=' + rate.score);
check('同分的紫卡理由写「已投 1 级」', shard.note.indexOf('已投 1 级') === 0, shard.note);
check('射速标成「通用数值」', rate.note === '通用数值', rate.note);

// 2. 同等级下：紫 > 蓝（用两条没被改过等级的新流派）
var blueNew = score('orbit', 'common', '近防');
var purpleNew = score('seek', 'rare', '追踪');
check('紫色新流派 > 蓝色新流派', purpleNew.score > blueNew.score, purpleNew.score + ' vs ' + blueNew.score);

// 3. 机制型通用卡（僚机）要压过普通数值卡
var wing = score('g_wing', 'rare', '僚机', true);
check('僚机卡 > 普通射速', wing.score > rate.score, wing.score + ' vs ' + rate.score);

// 4. 质变那一级优先级最高（除融合外）
var lv3 = (function () {
  game.debugSetLv('frost', 2);
  return score('frost', 'rare', '控制');
})();
check('选完这一级就质变（96 分）', lv3.score === 96, 'score=' + lv3.score + ' ' + lv3.note);
check('质变 > 僚机卡', lv3.score > wing.score);

// 5. 融合引导 / 选完即融合 更高
game.debugSetLv('burst', 3);
game.debugSetLv('frost', 2);
var guide = score('frost', 'rare', '控制');
check('选完直接出融合（118 分）', guide.score === 118, 'score=' + guide.score + ' ' + guide.note);

console.log('');
console.log(fail === 0 ? '通过 ' + pass + ' 项，失败 0 项' : '通过 ' + pass + ' 项，失败 ' + fail + ' 项');
