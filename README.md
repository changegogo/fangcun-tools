# 方寸工坊

> 所有工具，都在你的浏览器里跑

[在线使用](https://changegogo.github.io/fangcun-tools/) · [GitHub 仓库](https://github.com/changegogo/fangcun-tools)

一个纯中文的浏览器本地工具箱：**11 个分类、548 款工具**，覆盖图片、PDF、表格、文字、代码、设计、文件、财务、新媒体、音视频与日常计算。打开网页就能用，**文件不上传、无需注册、没有广告、全部免费**。

站点全部逻辑运行在浏览器里，没有后端接口，也没有文件上传通道——你选的图片、PDF、音视频只在自己的设备上被读取和处理。

---

## 为什么做这个

日常的小需求（改个尺寸、合并 PDF、转个格式、算个税率、给截图加个背景）往往要翻好几个网站，还常遇到「上传后才能处理」「免费次数用完」「要先登录」。方寸工坊把这些常用能力收拢到一个页面，用浏览器原生能力就地完成：文件不出设备，处理结果直接下载。

界面、文案、示例与单位都按中文习惯设计，而不是把英文工具站直接翻译过来。

---

## 主要特点

| | |
| --- | --- |
| **文件不出浏览器** | 无服务端、无上传接口；处理在 Canvas / Web Audio / WebAssembly 中完成 |
| **完全免费** | 无注册、无专业版、无次数限制、无广告弹窗 |
| **纯中文** | 工具名、说明、示例、单位与排版面向中文使用者 |
| **即开即用** | 静态页面，无需安装、无需构建；工具之间可连续接力 |
| **本地偏好** | 深浅主题、收藏、最近使用，存在浏览器 `localStorage` |
| **可搜索** | 顶部搜索框支持按名称与简介查找，直达任意工具 |

---

## 工具分类

| 分类 | 工具数 | 覆盖内容 |
| --- | ---: | --- |
| 图片处理 | 99 | 裁剪、压缩、转换、特效与样机 |
| PDF 文档 | 61 | 合并拆分、编辑标注、加密与打印 |
| 数据表格 | 38 | CSV / JSON 探索、清洗与转换 |
| 开发工具 | 134 | 编码、正则、接口、网络与代码 |
| 文字工具 | 68 | 计数、清洗、大小写与花式文本 |
| 设计配色 | 45 | 颜色、渐变、CSS 与字体排版 |
| 文件处理 | 17 | 压缩包、校验、对比与加密 |
| 商务财务 | 32 | 票据、利润率、税率与二维码 |
| 新媒体 | 33 | 小红书 / 微博 / 抖音 / B站封面、文案与字数 |
| 音视频 | 41 | 剪辑、提取、录音与音效生成 |
| 实用计算 | 78 | 计算器、单位换算、随机数与时间工具 |

> 同一工具可归入多个分类，分类条目合计 646 项，去重后为 **548 款唯一工具**。

### 几个「真能干活」的工具

- **图片编辑器 / 截图美化工作台**：裁剪、调色、滤镜、标注、背景与阴影，不是占位界面。
- **图片压缩、缩放与格式转换**：支持 JPG / PNG / WebP / **AVIF** 输出；AVIF 通过 WebAssembly 编码（见下文）。
- **区域马赛克 / 图片打码**：在图片上拖拽框选多块区域，可选马赛克、纯色块或模糊，按原图尺寸导出。
- **音视频处理**：用 Web Audio API、`OfflineAudioContext`、`MediaRecorder` 完成音频剪辑、格式转换、视频抽帧与 GIF 生成，不依赖服务端 ffmpeg。
- **国内新媒体封面与文案**：小红书、微博、抖音、哔哩哔哩的常用封面尺寸一键生成，「社媒字数统计」按国内平台标题 / 正文上限实时对照。
- **CSS 实验室**：10 个可视化调参面板，边改边看效果并复制代码。
- **PDF 工具**：基于 pdf-lib 与 PDF.js 完成合并、拆分、页面渲染与图片导出。

---

## 技术实现

- **纯静态**：原生 HTML / CSS / JavaScript，无框架、无构建步骤、无后端、无数据库。
- **路由**：Hash 路由（`#/tool/<slug>`、`#/cat/<id>`），静态托管不需要 SPA rewrite 规则。
- **状态**：主题、收藏、最近使用仅存于 `localStorage`，不写 Cookie、不做统计。
- **浏览器能力**：Canvas 2D、Web Audio API、`OfflineAudioContext`、`canvas.captureStream()`、`MediaRecorder`、`getUserMedia`、Web Workers（PDF.js）。
- **AVIF 编码**：Chromium 的 `canvas.toBlob('image/avif')` 在多数环境会静默回退成 PNG，因此改用 `@jsquash/avif`（libavif / aom）编译的 WebAssembly，`vendor/avif_enc.wasm` 按需加载，输出标准 `ftypavif` 文件。
- **第三方组件**（全部本地引入，见站内「开源许可」页）：qrcode（MIT）、JSZip 3.10.2 + pako（MIT）、pdf-lib（MIT，含 Apache-2.0 辅助代码）、PDF.js（Apache-2.0）、@jsquash/avif（MIT / BSD 系）。
- **音视频权限**：录音、摄像头、屏幕录制类工具需要 `https://` 或 `localhost` 环境，这是浏览器的安全要求。

---

## 本地运行

仓库本身就是一个静态站点，起任意静态服务器即可：

```bash
# 进入仓库目录
python -m http.server 8765
# 浏览器打开 http://localhost:8765/
```

也可以 `npx serve .` 或拖进 VS Code Live Server。直接双击 `index.html`（`file://`）大部分工具可用，但摄像头/麦克风、部分 Worker 与 wasm 加载会受浏览器限制，建议用上面的本地服务器方式。

---

## 部署

当前线上版本通过 **GitHub Pages** 发布：

- 仓库：`changegogo/fangcun-tools`，发布源为 `main` 分支根目录
- 站点：https://changegogo.github.io/fangcun-tools/
- `.nojekyll` 用于关闭 Jekyll 构建，保证下划线开头的文件与 `.wasm` 被正常提供
- `404.html`、`robots.txt` 随仓库提供
- `_headers` 是 Netlify / Cloudflare Pages 的配置文件，**GitHub Pages 不会应用**；HTTPS 由 GitHub 强制开启

因为没有任何服务端依赖，同一份文件也可以直接放到 Cloudflare Pages、EdgeOne Pages、Netlify、对象存储静态网站或任意 Nginx 上。若部署在子路径下，站内资源均为相对路径，可直接使用。

---

## 目录结构

```
index.html          页面骨架与脚本加载顺序
styles.css          全站样式（含深浅主题）
data.js             工具注册表、分类、联系方式与合规配置
app.js              路由、首页、分类/搜索、收藏与最近使用、法务页
engines.js          通用工具引擎（文本、图片、PDF、计算等）
studio.js           深度图片工作台与 CSS 实验室
extra.js            专用小工具集
media.js            音视频处理（Web Audio / MediaRecorder）
vendor/             本地第三方库与 AVIF wasm
assets/             小红书二维码等图片
404.html / robots.txt / .nojekyll / _headers
```

---

## 隐私与合规

- 没有服务端，**不存在文件上传**；所有文件读取与处理都在浏览器内完成。
- 没有统计脚本、没有第三方追踪、不写 Cookie；`localStorage` 只保存主题、收藏与最近使用的工具名。
- 站内提供「隐私说明」「免责声明」「开源许可」「联系我们」页面。
- 备案信息在 `data.js` 的 `compliance` 中留空（因此页脚不显示备案号）。GitHub Pages 的服务器在境外，**无法用于国内域名 ICP / 公安备案**；如需面向国内合规访问，需迁移到可备案的托管服务，并在 `compliance` 中填入备案号。
- 工具按「现状」提供，不保证适用于所有文件格式；处理重要文件前请先自行备份。

---

## 联系我们 · 小红书

使用中遇到问题，或有其他建议与疑问，都欢迎在小红书私信或评论区反馈，我们会尽快查看。

<p align="center">
  <img src="https://changegogo.github.io/fangcun-tools/assets/xhs-qr.jpg" width="220" alt="来财AI 小红书二维码">
</p>

<p align="center">
  <strong>来财AI</strong> · 小红书号 <code>4290444961</code><br>
  用小红书扫一扫，或复制小红书号搜索 · <a href="assets/xhs-qr.jpg">查看二维码原图</a>
</p>

---

<sub>方寸工坊 · 2026 · 全部工具免费使用，文件不出浏览器</sub>
