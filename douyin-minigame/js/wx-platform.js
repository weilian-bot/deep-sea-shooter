/*
 * 微信小游戏平台基础能力：强制更新 / 启动漏斗 / 错误面包屑 / 前后台
 * 全部做了存在性判断，老基础库或 H5 预览里不会抛错。
 */
function setupUpdate(onApply) {
  if (typeof wx === 'undefined' || !wx.getUpdateManager) return;
  try {
    var um = wx.getUpdateManager();
    um.onUpdateReady(function () {
      wx.showModal({
        title: '更新提示',
        content: '新版本已经准备好，是否重启应用？',
        showCancel: true,
        success: function (res) { if (res.confirm) um.applyUpdate(); }
      });
    });
    um.onUpdateFailed(function () { /* 新版本下载失败，本次继续跑旧版 */ });
  } catch (e) { /* 忽略 */ }
}

// 启动漏斗：从点击到首次可交互耗时。sceneId 需要 MP 后台「启动分析」先建场景
function reportStartup(cfg, costMs) {
  cfg = cfg || {};
  if (!cfg.reportSceneId) return false;
  if (typeof wx === 'undefined' || !wx.reportScene) return false;
  try {
    wx.reportScene({
      sceneId: cfg.reportSceneId,
      costTime: Math.max(0, Math.round(costMs)),
      dimension: cfg.reportD1 ? { d1: cfg.reportVersion || '' } : undefined,
      metric: cfg.reportM1 ? { m1: String(Math.round(costMs)) } : undefined,
      fail: function () { /* 上报失败不影响启动 */ }
    });
    return true;
  } catch (e) { return false; }
}

// 错误面包屑：真机出错时把最后一条写进本地缓存，方便让玩家截图反馈
function setupErrorBreadcrumb(key) {
  if (typeof wx === 'undefined') return;
  try {
    if (wx.onError) {
      wx.onError(function (err) {
        try {
          wx.setStorageSync(key || 'deepsea_last_error', {
            msg: (err && (err.message || err.errMsg)) || String(err),
            stack: (err && err.stack) || '',
            at: Date.now()
          });
        } catch (e2) { /* 忽略 */ }
      });
    }
    if (wx.onMemoryWarning) {
      wx.onMemoryWarning(function () {
        try { wx.setStorageSync('deepsea_low_memory', Date.now()); } catch (e3) { /* 忽略 */ }
      });
    }
  } catch (e) { /* 忽略 */ }
}

// 订阅消息：必须由用户点击（TAP）触发，不能放在定时器 / 网络回调里
// 模板 ID 先在 MP 后台申请；真正下发要靠服务端，前端只负责拿「用户是否同意」
function requestSubscribe(tmplIds, cb) {
  if (!tmplIds || !tmplIds.length || typeof wx === 'undefined' || !wx.requestSubscribeMessage) return false;
  try {
    wx.requestSubscribeMessage({
      tmplIds: tmplIds,
      success: function (res) { if (cb) cb(res); },
      fail: function () { if (cb) cb(null); }
    });
    return true;
  } catch (e) { return false; }
}

// 登录：只拿 code，code 换 openid / session_key 必须在服务端做（AppSecret 不能进前端）
function login() {
  return new Promise(function (resolve) {
    if (typeof wx === 'undefined' || !wx.login) { resolve({ ok: false, code: '' }); return; }
    try {
      wx.login({
        success: function (res) { resolve({ ok: !!res.code, code: res.code || '' }); },
        fail: function () { resolve({ ok: false, code: '' }); }
      });
    } catch (e) { resolve({ ok: false, code: '' }); }
  });
}

module.exports = {
  setupUpdate: setupUpdate,
  reportStartup: reportStartup,
  setupErrorBreadcrumb: setupErrorBreadcrumb,
  requestSubscribe: requestSubscribe,
  login: login
};
