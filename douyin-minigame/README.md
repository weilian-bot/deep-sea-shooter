# 海底无双大猎杀 · 抖音小游戏版

由微信小游戏工程转换：核心逻辑完全一致（js/core.js），入口 game.js 顶部加了 `tt → wx` 兼容层，音频增加了全局 AudioContext 兜底，requestAnimationFrame 有降级。

## 上线步骤
1. 到抖音开放平台（developer.open-douyin.com）注册「小游戏」，个人主体即可，拿到 AppID（形如 ttxxxxxxxxxxxx）。
2. 把 AppID 填到本目录 project.config.json 的 "appid" 字段（把 tt0000000000000000 换掉）。
3. 下载并打开「抖音开发者工具」→ 导入本目录（douyin-minigame）。
4. 先本地预览确认能玩 → 点「上传」→ 到抖音开放平台后台填写版本信息提交审核。

## 已在代码里做兼容的点
- wx.createCanvas / onTouchStart / onTouchMove / onTouchEnd / onTouchCancel / getStorageSync / setStorageSync / vibrateShort / showModal
- wx.createWebAudioContext（无则退回全局 AudioContext）
- wx.createImage（图片加载）
- 分享/广告/更新等能力全部有存在性判断，抖音没有的 API 会自动跳过，不会报错