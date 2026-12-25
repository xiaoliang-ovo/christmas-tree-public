# 雪夜来信 · 可编辑的公众圣诞树

**在线体验**：<https://xiaoliang-ovo.github.io/christmas-tree-public/>  
**公开源码**：<https://github.com/xiaoliang-ovo/christmas-tree-public>

一棵可以**自己换文字和照片**的雪夜互动圣诞树，基于 v11.28 的完整互动制作。原私密版的人物照片、昵称与专属文案已清除，其余默认内容为通用占位；开场的玻璃圣诞树图与背景音乐按用户要求保留。

## 预览

![开场](screenshots/01-intro.jpg)
![擦开后的开场](screenshots/02-revealed.jpg)
![编辑面板](screenshots/03-editor.jpg)
![树顶回忆环](screenshots/04-star-gallery.jpg)
![终幕俯视](screenshots/05-topview.jpg)
![粒子圣诞树](screenshots/06-tree.jpg)

## 能做什么

- 开场：起雾的窗 → 用手/鼠标擦开雾气 → 轻触画面继续
- 粒子圣诞树生长 → 金色手写祝福逐笔浮现
- 树上的 5 份小惊喜（3 个礼盒 + 2 只圣诞袜），点开是照片
- 树顶星星的 3D 回忆环：3 张可换的回忆照片 + 标题 + 文字
- 点树展开星河 → 再点进入斜俯视星树终幕
- 摄像头手势：张掌 / 握拳 / 捏 / 比 V / 挥手（需 HTTPS 或 localhost）
- 烟花、雪、极光、音乐、可选的“把这棵树送给你”祝福信/独立 HTML 导出

## 改自己的内容（不用写代码）

1. 打开页面，点**右上角的 ✎**，或标题下方的「✎ 编辑文字和照片」。
2. 可以改：
   - 左上角标题、开场手写标题
   - 逐笔书写的祝福（第一行写「To：称呼」，之后每行一句）
   - 最终画面右侧的落款
   - 树顶回忆相册的标题、提示语、3 张照片 + 每张的标题/文字
   - 树上的 5 张惊喜照片
   - 开场起雾窗照（建议竖图，自动裁切压缩）
3. 点「保存并刷新」即可。修改只保存在**你这台设备的浏览器 localStorage** 里，不上传服务器；换电脑或换浏览器不同步。
4. 编辑面板还有：
   - **导出设置**：得到 `我的圣诞树设置.json`（包含压缩后的照片和文字）。
   - **导入设置**：朋友打开同一页面 → ✎ → 导入设置 → 选这份 JSON，就能看到你做的版本。
   - **恢复默认**：清除本机所有修改。
5. 也可以用 URL 参数 `?edit=1` 直接打开编辑面板。

> 图片会在浏览器里自动压缩：普通照片最长边 ≤1100px，开场窗照裁成 900×1031；一般 9 张图 + 文字可以放进 localStorage。太大时页面会提示。

## 本地打开

- Windows：解压后双击 `启动圣诞树.bat`，会自动开本地地址（默认 `http://127.0.0.1:9090/`，被占用就换 9091…9110）。
- 其他系统：在本目录运行任意静态服务器，例如 `python -m http.server 8080`，然后打开 `http://127.0.0.1:8080/`。
- 摄像头需要安全上下文：`https://` 或 `localhost / 127.0.0.1`；直接双击 `index.html`（file://）不能开摄像头。

## 发布到线上

没有构建步骤，把本目录直接作为静态站点即可：

- GitHub Pages：推到公开仓库 → Settings → Pages → 选 `main` / `(root)`。
- Cloudflare Pages：Workers & Pages → Create → Pages → 连接仓库 → Build command 留空，Build output directory 填 `/` → Deploy。
- 任何支持静态文件的托管/对象存储/CDN 都可以。

> 海外静态托管（Cloudflare Pages / GitHub Pages 等）在国内直连都可能偏慢；如果给国内朋友看，建议国内静态托管，或直接用随附的离线包。

## 隐私说明

- 本仓库默认照片与文案为**重新生成的通用占位**（5 张“把这张照片换成你的”礼盒占位图、3 张星轨占位图、默认祝福文案）。按用户要求保留：**开场玻璃圣诞树图**（6 个同源画面，无人物）与 **Santa Tell Me** 背景音乐。
- 不包含原私密版的任何人物照片/视频、昵称、专属文案、聊天/回忆内容、旧示例或旧预览截图。
- 编辑内容默认只保存在本机浏览器 `localStorage`，页面不会发送到服务器（除你部署时使用的静态托管请求外）。
- 背景音乐按你的要求保留为与私密版相同的 **Santa Tell Me — Ariana Grande**（`assets/music/santa-tell-me.m4a`）。这是商业录音，公开仓库/公开站点传播可能涉及版权；如要长期公开或商用，请换成已获授权的音乐。

## 目录

| 路径 | 说明 |
|---|---|
| `index.html` / `sky.html` | 页面入口（两份相同，保留旧链接兼容） |
| `night-v5/our-public-data.js` | 默认内容 + 本地存储 + 校验 |
| `night-v5/our-public-editor.js` / `our-public-editor.css` | 编辑面板、换图、导入导出 |
| `night-v5/our-interlude-config.js` / `our-star-config.js` / `our-surprises-config.js` | 接入默认数据的内容配置 |
| `night-v5/` 其余 | 粒子树、星河、手势、烟花、俯视、音乐等引擎 |
| `assets/` | 占位图、MediaPipe wasm/模型、字体、背景音乐 |
| `serve-local.ps1` / `启动圣诞树.bat` | Windows 本地静态服务器 |
| `tree-letter.html` | “把这棵树送给你”导出的独立收件页 |

## 素材与许可

- 字体：OFL 1.1 子集，见 `assets/star-type/OFL-*.txt`、`assets/tree-type/OFL-*.txt` 与 `assets/*/SOURCES.txt`。
- 手部追踪：MediaPipe（见 `assets/mediapipe/LICENSE.txt`）。
- 音乐：按用户要求沿用 `assets/music/santa-tell-me.m4a`（Santa Tell Me — Ariana Grande）；商业录音，公开／商业使用前请自行确认版权授权。
- 视觉/交互灵感参考：[galaxy-christmas-tree](https://zwxll.github.io/galaxy-christmas-tree/)；字体数据来源见各 `SOURCES.txt`。
- 本模板仅供个人、非商业使用；请保留随附许可说明。
