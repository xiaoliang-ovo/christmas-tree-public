# 公众版 QA 记录

测试环境：Windows / Microsoft Edge（headless CDP，1440×900 与 390×844），本地静态服务器 http://127.0.0.1:9092/。

## 已通过

- **初始加载 / 默认内容**：标题、左上角标题、祝福文案、3 个回忆相册条目、5 个惊喜照片均来自通用默认值；pageErrors=0，console error=0。
- **开场窗照**：按用户要求保留的玻璃圣诞树图 1170×1340 正常载入；擦雾 → revealed → 任意位置点击 → 影片 forming → 成树 complete。
- **逐笔祝福 / 诗句**：新默认文案（无原私密文字）逐笔书写；interlude done。
- **音乐**：按用户要求保留与私密版相同的 Santa Tell Me；首次擦雾手势自动播放 `santa-tell-me.m4a`，track = Santa Tell Me，duration≈204.17s，loop=true，paused=false（本地 9092 实测）。
- **树顶回忆环**：3 张新占位图，heading=Our little memories；第一项显示 01/03 与新的通用文案；900×1100。星环可打开，关闭正常。
- **五份小惊喜**：shuffle 5 张新占位图；点击最前光点打开 photo-only 灯箱，图片 1200×1500，关闭正常。
- **终幕签名**：进入俯视后，`NoelTopSignature.getState()` = `with love`（来自可编辑状态），ready，5200 粒子，font=Noel Script，正常显示在右侧。
- **编辑器（桌面 / 手机）**：顶部 ✎ 按钮与标题下「✎ 编辑文字和照片」均可打开；桌面 890×? 面板、手机 352×802 面板均在视口内；所有字段值和缩略图正确。
- **编辑 → 保存 → 刷新**：改标题 / 祝福 / 落款 / 星轨文字 / 上传开场窗照（自动压成 900×1031 JPEG data URL）→ 保存并刷新，`NoelPublic.state` 与 DOM 标题一致，开场图使用上传版本。
- **导入 / 恢复默认**：把导出的 JSON 通过文件选择器导入后，刷新后状态生效；恢复默认并确认后，`localStorage` 被清空，回到通用默认。
- **普通流程**：成树 complete；interlude；星系展开 → 俯视 topview；全程 0 pageErrors / 0 console errors。
- **本地启动**：公共版 `serve-local.ps1` / `启动圣诞树.bat` 基于已测的本地静态服务器，仅改显示文字；`_` 目录清理后无 build 依赖。

## 隐私扫描（脚本复核）

- 公共目录共 **94 个文件** / **40.56 MB**。
- 关键词与二进制扫描（原昵称、原姓名、原祝福句、原相册/视频相关词等）：**0 命中**。背景音乐按用户要求保留 Santa Tell Me，不计入私密清理项。
- 原私密版 23 个媒体文件的 SHA-256 与公共版所有媒体比较：7 个为**按要求保留的非人物素材**（6 张同源开场玻璃树画面 + Santa Tell Me），其余 16 个私有媒体（回忆照片/视频、5 张人物/宠物惊喜照、旧占位等）**0 碰撞**。
- 公共版所有图片无 EXIF 元数据。
- 默认使用 3 张重新生成的星轨占位图、5 张重新生成的惊喜占位图；开场玻璃圣诞树图与背景音乐按用户要求沿用原版；原私密人物照片/视频均不在公共版目录中。

## 未在本机验证

- 真实手机摄像头 / 真机 Safari 手势（仅做了 390×844 的布局与编辑面板测试；摄像头逻辑沿用 v11.28 已验证的代码）。
- 把线上部署后的 URL 从另一网络访问（本地静态服务器 / 浏览器流程已验证）。
- 编辑面板「导出设置」的实际浏览器下载落盘（导出 JSON 的生成逻辑与导入导入链路已验证）。

## 线上 GitHub Pages

- 在线：https://xiaoliang-ovo.github.io/christmas-tree-public/
- 首次线上 smoke：HTTP 200；intro root true、readyState complete、标题正确、introPhoto 1170px、public data/editor hooks 在位；65 个资源全部加载（bad=0）；pageErrors=0、console error=0。
- 仓库：https://github.com/xiaoliang-ovo/christmas-tree-public（Public，全新仓库，无旧私密历史）。
- 恢复原版后线上校验：intro 图像 Content-Length 2139444（原图）；music Content-Length 2484132（原曲）；music.js 引用 Santa Tell Me。
