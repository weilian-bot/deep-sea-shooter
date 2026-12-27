/*
 * 微信小游戏转发 / 分享封装
 *
 * 官方约束（照抄文档，不要改）：
 *   1. wx.shareAppMessage 没有 success 回调 —— 不能把发奖建立在「分享成功」上；
 *   2. 转发卡片图片建议 5:4，这里从主画布裁一条 5:4 的实时截图，
 *      不额外带 500KB 的分享图，主包体积不涨；
 *   3. wx.showShareMenu 要在启动时调一次，右上角菜单里才会有「转发」「朋友圈」。
 */
function setupShare(canvas, cfg) {
  cfg = cfg || {};
  var title = cfg.shareTitle || '海底无双大猎杀';
  var lastShot = '';
  var lastShotAt = 0;

  // 菜单：主动打开转发 / 朋友圈入口（朋友圈需要平台支持，失败静默）
  try {
    wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
  } catch (e) { /* 老基础库没有该 API，忽略 */ }

  // 从主画布中间裁 5:4，转成临时 jpg；微信要求转发图 5:4，直接拿 9:16 会被裁得很怪
  function snapshot(force) {
    var now = Date.now();
    if (!force && lastShot && now - lastShotAt < 1500) return lastShot;
    if (!canvas || typeof canvas.toTempFilePathSync !== 'function') return lastShot;
    try {
      var w = canvas.width;
      var h = Math.floor(w * 4 / 5);          // 5:4
      if (h > canvas.height) h = canvas.height;
      var y = Math.floor((canvas.height - h) / 2);
      lastShot = canvas.toTempFilePathSync({
        x: 0, y: y, width: w, height: h,
        destWidth: 500, destHeight: 400,
        fileType: 'jpg', quality: 0.9
      });
      lastShotAt = now;
    } catch (e) { /* 截图失败就退回默认卡片 */ }
    return lastShot;
  }

  function card() {
    var r = { title: title };
    var img = snapshot(false);
    if (img) r.imageUrl = img;
    return r;
  }

  try {
    wx.onShareAppMessage(function () { return card(); });
  } catch (e) { /* 忽略 */ }

  try {
    if (wx.onShareTimeline) {
      wx.onShareTimeline(function () {
        var r = { title: title };
        var img = snapshot(false);
        if (img) r.imageUrl = img;
        return r;
      });
    }
  } catch (e) { /* 忽略 */ }

  return {
    // 主动拉起转发面板（只能由用户点击触发；没有 success 回调，不能据此发奖）
    share: function () {
      try { wx.shareAppMessage(card()); } catch (e) { /* 忽略 */ }
    },
    // 分享图片菜单：把当前游戏画面当图片发给好友 / 朋友圈 / 收藏
    shareImage: function () {
      var p = snapshot(true);
      if (!p || !wx.showShareImageMenu) return false;
      try { wx.showShareImageMenu({ path: p }); return true; } catch (e) { return false; }
    },
    snapshot: snapshot
  };
}

module.exports = { setupShare: setupShare };
