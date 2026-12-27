/* ===== 抖音小游戏兼容层（仅抖音版有；微信版 game.js 不含这段） ===== */
(function () {
  var g = (typeof GameGlobal !== 'undefined') ? GameGlobal : (typeof globalThis !== 'undefined' ? globalThis : this);
  if (typeof g.tt !== 'undefined' && typeof g.wx === 'undefined') {
    g.wx = g.tt;              // 抖音把同名 API 挂在 tt 上：整体映射为 wx，全工程 wx.* 调用在抖音上可直接走
    g.__PLATFORM_TT__ = true;
  }
})();
/* 海底无双大猎杀 —— 抖音小游戏入口（与微信共用同一份逻辑，顶部加 tt→wx 兼容层）
 *
 * 这一版把「微信专属基础代码」补齐了：
 *   - 入口 game.js + game.json，第一个 wx.createCanvas() 才是上屏画布
 *   - 顶部让出胶囊按钮的高度，HUD 不会被右上角胶囊压住
 *   - wx.onTouchStart/Move/End 触控 → 设计坐标（1080 宽基准）
 *   - 分享菜单 / 转发卡片 / 朋友圈、强制更新、启动漏斗、错误面包屑
 *   - 激励视频广告只做单例服务；结算页本有按钮，但入口层还没接 onAd（见 docs 待办）
 *   - 所有 wx.* 调用都有存在性判断，旧基础库只降级不报错
 */
var DeepSea = require('./js/core.js');
var Sfx = require('./js/audio.js');
var WxConfig = require('./js/wx-config.js');
var WxShare = require('./js/wx-share.js');
var WxAd = require('./js/wx-ad.js');
var WxPlatform = require('./js/wx-platform.js');

var bootT0 = Date.now();
var audio = Sfx.createAudio({ volume: 0.62 });

// getSystemInfoSync 已废弃：优先 getWindowInfo，拿不到再回退（只用于老基础库兼容）
function readWindowInfo() {
  try { if (wx.getWindowInfo) return wx.getWindowInfo(); } catch (e) { /* 回退 */ }
  try { return wx.getSystemInfoSync(); } catch (e2) { return { windowWidth: 375, windowHeight: 667, pixelRatio: 2 }; }
}
var info = readWindowInfo();
var screenW = info.windowWidth || 375;
var screenH = info.windowHeight || 667;
var dpr = Math.min(info.pixelRatio || 2, 2);          // 上限 2，控制绘制缓冲与内存
var cw = Math.min(1080, Math.floor(screenW * dpr));
var ch = Math.floor(cw * screenH / screenW);

// 第一个 createCanvas 返回上屏画布；之后再调返回离屏画布（core 用来做发光贴图）
var canvas = wx.createCanvas();
canvas.width = cw;
canvas.height = ch;

var designH = 1080 * screenH / screenW;

// 胶囊按钮：把顶部安全区让出来，避免右上角资源栏被盖住
var safeTopLogical = 0;
try {
  var cap = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect();
  if (cap && cap.bottom > 0) safeTopLogical = Math.max(0, cap.bottom + 2);
} catch (e) { /* 取不到就不让 */ }
var topDesign = safeTopLogical * 1080 / screenW;
if (topDesign > designH * 0.15) topDesign = 0;         // 异常值兜底，别把版面压扁
var useH = designH - topDesign;

var game = DeepSea.createGame({
  canvas: canvas,
  audio: audio,
  createCanvas: function () { return wx.createCanvas(); },
  // 微信包用压缩过的 art_wx/（256 色 PNG，约 1.9MB）；H5 默认 art/ 原图
  artRoot: 'art_wx/',
  height: useH,
  offsetY: topDesign,
  storage: {
    get: function (k) {
      try { return wx.getStorageSync(k) || ''; } catch (e) { return ''; }
    },
    set: function (k, v) {
      try { wx.setStorageSync(k, v); } catch (e) { /* 存储满/隐私模式，忽略 */ }
    }
  },
  onStateChange: function (s) {
    if (s === 'over') {
      try { wx.vibrateShort({ type: 'medium' }); } catch (e) { /* 忽略 */ }
    }
  }
});

/* ---------------- 平台能力 ---------------- */
WxPlatform.setupErrorBreadcrumb('deepsea_last_error');
WxPlatform.setupUpdate();
var share = WxShare.setupShare(canvas, WxConfig);
var ads = WxAd.createRewarded(WxConfig.rewardedAdUnitId);

/* ---------------- 触控 ---------------- */
// 逻辑坐标 → 设计坐标（1080 宽基准，并扣掉顶部安全区）
function toDesign(t) {
  return {
    x: t.clientX * 1080 / screenW,
    y: (t.clientY - safeTopLogical) * 1080 / screenW
  };
}

wx.onTouchStart(function (e) {
  audio.unlock();                 // 微信/iOS 必须先有用户交互才能出声
  var t = e.touches && e.touches[0];
  if (!t) return;
  var p = toDesign(t);
  game.setPointer(p.x, p.y, true);
});
wx.onTouchMove(function (e) {
  var t = e.touches && e.touches[0];
  if (!t) return;
  var p = toDesign(t);
  game.setPointer(p.x, p.y, true);
});
wx.onTouchEnd(function () { game.release(); });
wx.onTouchCancel(function () { game.release(); });

/* ---------------- 主循环 ---------------- */
var lastTime = 0;
var frameCount = 0;
var startupReported = false;

var __raf = (typeof requestAnimationFrame === 'function') ? requestAnimationFrame : (canvas.requestAnimationFrame ? function (cb) { return canvas.requestAnimationFrame(cb); } : function (cb) { return setTimeout(function () { cb(Date.now()); }, 16); });

function loop() {
  __raf(loop);
  var now = Date.now();
  var dt = lastTime ? (now - lastTime) / 1000 : 0.016;
  if (dt > 0.05) dt = 0.05;        // 切后台回来 / 掉帧时限步长，避免穿透
  lastTime = now;
  game.update(dt);
  game.render();
  frameCount++;
  if (!startupReported && frameCount >= 2) {
    startupReported = true;
    WxPlatform.reportStartup(WxConfig, Date.now() - bootT0);
    share.snapshot(true);          // 第一张 5:4 转发图，后续按需刷新
  }
}

wx.onShow(function () { lastTime = 0; });
wx.onHide(function () { lastTime = 0; game.release(); });

// 来电/其他音频打断：先静音，结束后恢复；处理不了也不影响玩法
try {
  if (wx.onAudioInterruptionBegin) wx.onAudioInterruptionBegin(function () { audio.setVolume(0); });
  if (wx.onAudioInterruptionEnd) wx.onAudioInterruptionEnd(function () { audio.setVolume(0.62); });
} catch (e) { /* 忽略 */ }

// 调试/自动化用：真机上不要依赖这个对象，正式逻辑都在上面
if (typeof GameGlobal !== 'undefined') {
  GameGlobal.__DS = { game: game, share: share, ads: ads, config: WxConfig };
}

__raf(loop);
