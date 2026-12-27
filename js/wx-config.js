/*
 * 微信小游戏专属配置（只放「需要在 MP 后台开通/申请后填」的 ID）
 *
 * 注意：下面的值默认都是空 / 0，留空时对应能力会自动跳过，不会报错，
 *       但也不会生效。上线前按每一项后面的说明去 MP 后台拿到真实值再填。
 */
module.exports = {
  // 转发卡片标题（用户点右上角「转发」或游戏内分享时展示）
  shareTitle: '海底无双大猎杀 · 无限割草，看你能潜多深',

  // 启动分析：MP 后台「启动分析」里新建场景后拿到的 sceneId（数字）
  // 留 0 = 不上报。详见 guide/performance/perf-action-start-reportScene
  reportSceneId: 0,

  // 启动分析里配置的维度 / 指标 ID（默认 d1 / m1，按后台实际配置改）
  reportD1: 'd1',
  reportM1: 'm1',
  reportVersion: '0.1.0',

  // 激励视频广告位 ID（MP 后台「流量主 → 广告位」创建后拿到，形如 adunit-xxxx）
  // 留空 = 不初始化广告，游戏内也没有任何广告入口
  rewardedAdUnitId: '',

  // 订阅消息模板 ID 数组（找回/更新提醒用，需要服务端下发；留空不请求）
  subscribeTmplIds: []
};
