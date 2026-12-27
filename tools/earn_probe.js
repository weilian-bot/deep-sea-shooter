/* 按现行公式估算每局收益（公式与 core.js 的 earnCores / lastStageGain 保持一致）
 * 一局收益 = floor(score/1200) + stage + 1        （结算）
 *          + (4 + stage*2)                        （通关额外）
 * 中途退出没有通关部分。
 */
function perRun(stage, score, win) {
  var base = Math.floor(score / 1200) + stage + 1;
  return win ? base + (4 + stage * 2) : base;
}
[[1,3200],[3,7000],[5,9500],[10,16000],[15,22000],[20,28000]].forEach(function (p) {
  console.log('第' + p[0] + '关  score ' + p[1] + '  通关一局 ≈ ' + perRun(p[0], p[1], true) + ' 核心');
});
console.log('---- 中途死掉（无通关奖励）----');
[[1,1800],[10,5000]].forEach(function (p) {
  console.log('第' + p[0] + '关  死在第3波 ≈ ' + perRun(p[0], p[1], false) + ' 核心');
});
/* 飞船价目：从 core.js 的 SHIPS 段直接读，改价之后不用手动同步这里 */
var fs = require('fs');
var path = require('path');
var src = fs.readFileSync(path.join(__dirname, '..', 'js', 'core.js'), 'utf8');
var seg = src.slice(src.indexOf('var SHIPS = ['), src.indexOf('var ULT_UPGRADES = '));
var re = /name: '([^']+)'[\s\S]{0,90}?cost: (\d+)(?:, req: (\d+))?/g;
var list = [], total = 0, m;
while ((m = re.exec(seg)) !== null) {
  var cost = parseInt(m[2], 10), req = m[3] ? parseInt(m[3], 10) : 0;
  list.push({ name: m[1], cost: cost, req: req });
  total += cost;
}
console.log('---- 飞船价目 ----');
list.forEach(function (s) {
  console.log('  ' + s.name + '  ◈ ' + s.cost + (s.req ? ('  需通关 ' + s.req + ' 关') : '  无门槛'));
});
console.log('  合计 ◈ ' + total);
console.log('按中期约 27/局：约 ' + Math.ceil(total / 27) + ' 局；按后期约 48/局：约 ' + Math.ceil(total / 48) + ' 局');
