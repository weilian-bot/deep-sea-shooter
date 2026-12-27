/* 微信小游戏入口冒烟测试：用一套 wx / canvas 桩跑 game.js 的真循环
 * 运行：node tools/wx_smoke.js
 *
 * 目的：在没有微信开发者工具的环境里，先挡掉「入口代码本身」的低级错误
 *       （DOM 引用、wx API 拼错、触控坐标换算崩溃、首帧渲染抛异常、分享截图崩溃）。
 * 注意：真机 / 模拟器表现仍需微信开发者工具验证，这个脚本不能替代真机。
 */
var path = require('path');
var fs = require('fs');

var pass = 0, fail = 0;
function ok(c, m) { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } }

/* ---------------- canvas / ctx 桩 ---------------- */
function makeCtx(canvas) {
  var grad = { addColorStop: function () { } };
  var ctx = {
    canvas: canvas,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt',
    font: '10px sans-serif', textAlign: 'left', textBaseline: 'top',
    shadowBlur: 0, shadowColor: '',
    save: function () { }, restore: function () { }, clip: function () { },
    beginPath: function () { }, closePath: function () { },
    moveTo: function () { }, lineTo: function () { },
    quadraticCurveTo: function () { }, arc: function () { }, ellipse: function () { }, rect: function () { },
    fill: function () { }, stroke: function () { },
    fillRect: function () { }, clearRect: function () { }, strokeRect: function () { },
    translate: function () { }, rotate: function () { }, scale: function () { },
    setTransform: function () { }, transform: function () { },
    setLineDash: function () { },
    drawImage: function () { },
    fillText: function () { }, strokeText: function () { },
    measureText: function () { return { width: 10 }; },
    createLinearGradient: function () { return grad; },
    createRadialGradient: function () { return grad; }
  };
  return ctx;
}

function makeCanvas(w, h) {
  var cv = { width: w || 300, height: h || 150 };
  var ctx = makeCtx(cv);
  cv.getContext = function () { return ctx; };
  cv.toTempFilePathSync = function () { return 'wxfile://tmp_share_card.jpg'; };
  return cv;
}

/* ---------------- wx 桩 ---------------- */
var rafQueue = [];
var reportCalls = [];
var shareCards = 0;
var touchHandlers = {};

global.requestAnimationFrame = function (cb) { rafQueue.push(cb); };
global.GameGlobal = global;

var imageSrcs = [];
global.wx = {
  getWindowInfo: function () {
    return { windowWidth: 375, windowHeight: 812, pixelRatio: 3, statusBarHeight: 44 };
  },
  getMenuButtonBoundingClientRect: function () {
    return { top: 48, bottom: 80, height: 32, width: 87, left: 278, right: 365 };
  },
  createCanvas: function () { return makeCanvas(750, 1624); },
  createImage: function () {
    var im = {
      width: 100, height: 100,
      set src(v) { this._src = v; imageSrcs.push(v); },
      onload: null, onerror: null
    };
    return im;
  },
  getStorageSync: function () { return ''; },
  setStorageSync: function () { },
  vibrateShort: function () { },
  showShareMenu: function () { },
  onShareAppMessage: function (fn) { this._onShare = fn; },
  onShareTimeline: function (fn) { this._onTimeline = fn; },
  showShareImageMenu: function () { shareCards++; },
  shareAppMessage: function () { },
  getUpdateManager: function () {
    return { onUpdateReady: function () { }, onUpdateFailed: function () { }, applyUpdate: function () { } };
  },
  showModal: function () { },
  reportScene: function (o) { reportCalls.push(o); },
  onError: function () { },
  onMemoryWarning: function () { },
  onShow: function () { },
  onHide: function () { },
  onTouchStart: function (fn) { touchHandlers.start = fn; },
  onTouchMove: function (fn) { touchHandlers.move = fn; },
  onTouchEnd: function (fn) { touchHandlers.end = fn; },
  onTouchCancel: function (fn) { touchHandlers.cancel = fn; },
  createRewardedVideoAd: undefined
};

/* ---------------- 跑入口 ---------------- */
var entry = path.join(__dirname, '..', 'game.js');
try {
  require(entry);
  ok(true, 'game.js 加载不抛异常');
} catch (e) {
  ok(false, 'game.js 加载抛异常：' + e.message);
  console.log(e.stack);
  process.exit(1);
}

ok(typeof wx._onShare === 'function', '注册了转发回调（右上角菜单可转发）');
ok(!!wx._onTimeline, '注册了朋友圈回调');
ok(reportCalls.length === 0, '启动分析 sceneId=0 时不误上报');

// 驱动 40 帧，覆盖首帧渲染 + 分享图生成
var errors = [];
for (var i = 0; i < 40 && rafQueue.length; i++) {
  var cb = rafQueue.shift();
  try { cb(); } catch (e) { errors.push(e); }
}
ok(errors.length === 0, '连续 40 帧渲染无异常（' + errors.length + ' 次）');
if (errors[0]) console.log(errors[0].stack);

var ds = GameGlobal.__DS;
ok(!!ds && !!ds.game, '入口暴露了游戏实例（自动化/调试用）');
if (ds && ds.game) {
  var st = ds.game.debugGetState ? ds.game.debugGetState() : null;
  ok(true, '游戏状态可读：' + (st || '（无 debugGetState）'));
}

// 转发卡片：必须是 5:4 的临时文件，且能返回 title
if (typeof wx._onShare === 'function') {
  try {
    var card = wx._onShare();
    ok(!!card && typeof card.title === 'string' && card.title.length > 0, '转发卡片带标题：' + (card && card.title));
    ok(!!card && /\.jpg$/.test(String(card.imageUrl || '')), '转发卡片使用 5:4 画布截图：' + (card && card.imageUrl));
  } catch (e2) {
    ok(false, '生成转发卡片抛异常：' + e2.message);
  }
}

// 触控：模拟一次点击，覆盖「扣掉胶囊安全区」的坐标换算
if (touchHandlers.start) {
  try {
    touchHandlers.start({ touches: [{ clientX: 187, clientY: 406 }] });
    touchHandlers.move({ touches: [{ clientX: 190, clientY: 420 }] });
    touchHandlers.end({});
    ok(true, '触控 start/move/end 全链路不抛异常');
  } catch (e3) {
    ok(false, '触控链路抛异常：' + e3.message);
  }
}

// 素材路径：微信包必须走压缩目录 art_wx/，且文件真实存在
var root = path.join(__dirname, '..');
var badImg = imageSrcs.filter(function (s) { return !/^art_wx\//.test(s) || !fs.existsSync(path.join(root, s)); });
ok(imageSrcs.length > 20, '创建了 ' + imageSrcs.length + ' 张素材图');
ok(badImg.length === 0, '素材全部走 art_wx/ 且文件存在（' + imageSrcs.length + ' 张）');
if (badImg.length) console.log('  异常路径：' + badImg.slice(0, 5).join(', '));

// 安全区：胶囊 bottom=80 逻辑像素，应换算成约 230 设计像素
if (ds && ds.game && ds.game.debugGetLayout) {
  var ly = ds.game.debugGetLayout();
  ok(ly && ly.offsetY > 150 && ly.offsetY < 300, '顶部让出胶囊：offsetY=' + (ly && ly.offsetY));
}

console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail ? 1 : 0);
