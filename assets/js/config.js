/* ============================================================
 * 全局配置
 * 1) 不填 leancloud 时自动进入「演示模式」，数据仅存浏览器本地
 * 2) 填入 LeanCloud 应用 Keys 后自动切换为云端模式，可正式使用
 * ============================================================ */
window.APP_CONFIG = {
  shelfTitle: '美的设备样册',
  shelfSubtitle: 'Midea 暖通设备产品资料中心',
  footerText: '本资料仅供项目选型参考，具体参数以厂家正式文件为准',

  // LeanCloud 国内版控制台 → 应用 → 设置 → 应用 Keys
  leancloud: {
    appId: '',      // 例如 63xxxxxxxxxxxxxxxxxxx
    appKey: '',     // 例如 xxxxxxxxxxxxxxxxxxxx
    serverURL: ''   // 例如 https://xxxxxxxx.lc-cn-n1-shared.com
  }
};
