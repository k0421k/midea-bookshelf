# 美的设备样册（PDF 书架 + 管理后台）

纯静态 H5 书架，配合 LeanCloud 免费开发版实现 PDF 在线上传、封面自动生成、编辑、替换与删除。
手机端自适应，链接可直接在微信中转发给客户。

## 目录结构

```
midea-bookshelf/
├── index.html            # 客户书架（对外转发的页面）
├── reader.html           # PDF 在线阅读器
├── admin.html            # 管理后台（登录后上传/维护）
├── assets/
│   ├── css/style.css     # 全部样式
│   └── js/
│       ├── config.js     # ★ 配置文件（填 LeanCloud Keys）
│       ├── common.js     # 数据层：云端模式 / 本地演示模式
│       ├── shelf.js      # 书架逻辑
│       ├── reader.js     # 阅读器逻辑
│       └── admin.js      # 后台逻辑
├── vendor/               # 本地化依赖（LeanCloud SDK + PDF.js，无需 CDN）
└── test/                 # 链路测试页与样例 PDF
```

## 一、本地预览

在项目根目录执行：

```bash
python -m http.server 8765
```

浏览器访问 `http://127.0.0.1:8765/index.html`。
未配置 LeanCloud 时自动进入**演示模式**，数据仅保存在本浏览器，可完整体验界面与流程。

## 二、配置 LeanCloud（免费，正式使用必做）

1. 打开 LeanCloud 国内版控制台 `https://console.leancloud.cn`，注册账号并完成**实名认证**。
2. 点击「创建应用」，节点任选华北或华东，版本为**开发版（免费）**。
3. 进入应用 →「设置」→「应用 Keys」，复制三项：
   - App ID
   - App Key
   - 服务器地址（Server URL，形如 `https://xxxx.lc-cn-n1-shared.com`）
4. 打开 `assets/js/config.js`，把三项填入 `leancloud` 字段。
5. 进入应用 →「存储」→「用户」，点击添加用户，设置管理员用户名和密码（后台登录用）。
6. 进入「结构化数据」，找到 `Book` 类（首次上传后自动生成，也可手动新建），
   在「权限设置」中把**新增 / 更新 / 删除**权限限制为上一步创建的管理员，
   「查找 / 获取」保持公开，保证客户无需登录即可浏览。

### 免费额度与费用

- 数据存储 1GB、API 请求 3 万次/天；文件存储空间 10GB。
- 文件**下载流量 0.6 元/GB，上传免费**。B2B 样册访问量小，通常每月仅几毛到几元。
- 注意不要把后台链接和管理员账号发给客户，对外只转发 `index.html` 所在链接。

## 三、部署到 Gitee Pages（免费，国内访问快）

1. 在 Gitee（`https://gitee.com`）新建一个**公开仓库**，完成实名认证。
2. 在项目根目录执行（把地址换成你的仓库地址）：

```bash
git init
git add .
git commit -m "init bookshelf"
git remote add origin https://gitee.com/你的用户名/你的仓库.git
git push -u origin master
```

3. 打开仓库页面 →「服务」→「Gitee Pages」，部署目录选根目录，点击启动，
   得到正式链接，形如 `https://用户名.gitee.io/仓库名/`。
4. 以后每次 `git push` 更新后，免费版需要在 Gitee Pages 页面手动点一次「更新」。
5. 用该链接生成二维码（任意草料类工具），配合链接一起在微信转发。

## 四、日常维护

- 浏览器打开 `admin.html`（或正式链接下的 admin 页面），登录后：
  - **上传新样册**：选择 PDF 后自动生成首页封面、自动填书名，可改分类与排序。
  - **编辑/替换**：修改信息，或重新选择 PDF 替换原文件，旧文件自动清理。
  - **删除**：PDF 与封面一并删除，操作前有确认提示。
- 书架链接始终不变，客户无需重新保存。

## 备注

- 阅读器若因跨域策略无法内嵌渲染，会自动提供「直接打开 PDF」按钮，不影响客户查看。
- 后续若购买域名并完成备案，可在 Gitee/云厂商绑定自定义域名，微信分享观感更正式。
