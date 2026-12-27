/*
 * 激励视频广告（IAA 变现）封装
 *
 * 官方要点：
 *   - 提前创建单例，只创建一次；
 *   - show() 失败先 load() 再 show()；
 *   - 只有 onClose 里 res.isEnded === true（或旧版 res === undefined）才发奖；
 *   - 发奖建议再由服务端做 SSV 校验，前端 isEnded 只能防误触，防不了改包；
 *   - adUnitId 必须先在 MP 后台「流量主 → 广告位」创建，代码里不能编造。
 */
function createRewarded(adUnitId) {
  var available = !!(adUnitId && typeof wx !== 'undefined' && wx.createRewardedVideoAd);
  if (!available) {
    return {
      available: false,
      show: function () { return Promise.resolve({ ok: false, reward: false, reason: 'no-adunit' }); }
    };
  }

  var ad = null;
  var pending = null;   // 当前这次 show 的 resolve
  var lastError = '';

  function ensure() {
    if (ad) return ad;
    ad = wx.createRewardedVideoAd({ adUnitId: adUnitId });
    ad.onLoad(function () { lastError = ''; });
    ad.onError(function (err) { lastError = (err && err.errMsg) || 'ad-error'; });
    ad.onClose(function (res) {
      // 老版本回调没有 res，按官方兼容写法视为看完
      var ended = res ? !!res.isEnded : true;
      if (pending) {
        var fn = pending;
        pending = null;
        fn({ ok: true, reward: ended, reason: ended ? 'ended' : 'closed-early' });
      }
    });
    return ad;
  }

  function show() {
    ensure();
    return new Promise(function (resolve) {
      if (pending) { resolve({ ok: false, reward: false, reason: 'busy' }); return; }
      pending = resolve;
      function fail(reason) {
        if (pending) { var fn = pending; pending = null; fn({ ok: false, reward: false, reason: reason }); }
      }
      try {
        ad.show().catch(function () {
          ad.load().then(function () { return ad.show(); }).catch(function () {
            fail(lastError || 'load-fail');
          });
        });
      } catch (e) {
        fail('exception');
      }
    });
  }

  return { available: true, show: show };
}

module.exports = { createRewarded: createRewarded };
