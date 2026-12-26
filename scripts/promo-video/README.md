# 「一日一愿」(One Day, One Wish) 批量宣传视频生产框架

本目录包含 **「一日一愿」(`One Day, One Wish`)** 的自动化宣传视频生产框架（纳入 Git 托管）。
所有生成的视频、缓存、独立 `.srt` 字幕、封面及本地外部音频素材均输出到仓库根目录下的 `D:\ws\app\cyber-bless\promo-videos\`（已通过 `.gitignore` 中的 `/promo-videos/` 精确忽略，不进入 Git 或 Git LFS）。

## 核心特性与默认规范

- **画幅预设**：当前暂定默认采用 iPhone 原生竖屏 `19.5:9`（`1080×2340`，`60fps`）；配置文件 `config/video-spec.json` 同时保留 `9:16`（`1080×1920`，尚未最终确认，可通过 `--aspect vertical-9x16` 切换）。
- **纯净 3D 画面**：挂载真实仪式 3D 引擎，隐藏所有 App 界面控件及场景内磨砂玻璃中文提示小牌与引导线，仅叠加柔和的虚拟指尖触控动效，**不向画面内烧录任何文字或字幕**。
- **固定时长结构**：双语品牌占位片头约 `1.8s`（展示「一日一愿」与 `One Day, One Wish`）+ 自动剪辑仪式主体 `10~14s` + iOS 占位片尾约 `2.8s`，整片总长约 `15~19s`。
- **双轨音频（无 TTS）**：完整采集场景自然交互音效；预留 `promo-videos/_local-assets/bgm/` 作为 **Suno 背景音乐混入槽位**（槽位为空时仅输出自然动画音效；后续放入 BGM 后执行 `--stage edit` 即可免重录 3D 直接批量混音）。
- **独立外挂字幕与英文优先文案**：
  - 字幕按该仪式已核查介绍性文字分句，独立生成 `.en.srt` 与 `.zh-Hans.srt` 外挂字幕文件；
  - 配套文案按 `@heliosthultra` 偏好将英文帖子正文排在首位（附中文对照），回复文案仅包含 iOS App Store 搜索方式、推广短句与官方链接 `https://apps.apple.com/app/id6821271597`。

## 常用命令

```powershell
# 1. 环境、5090 GPU、FFmpeg/NVENC、品牌名合规与 Git 忽略预检
npm run promo:check

# 2. 查看全部 91 个 App 可见仪式目录
npm run promo:list

# 3. 生成首批 6 个典型仪式样片（输出至 promo-videos/samples/）
npm run promo:samples

# 4. 指定单个或多个仪式生成
npm run promo:render -- crane woodfish

# 5. 后续放入 Suno BGM 或替换片头片尾后，免重录 3D 秒级重新合成
npm run promo:samples -- --stage edit

# 6. 全量 91 个可见仪式批量生成（输出至 promo-videos/output/）
npm run promo:batch -- --concurrency 3
```
