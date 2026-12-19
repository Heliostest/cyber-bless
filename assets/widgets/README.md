# 今日仪式小组件封面

`today/` 为项目现有 Three.js 场景的实际渲染图片。来源是 `scripts/widget-preview/scene.ts` 挂载的场景引擎、现有 CSS 和木鱼 GLB，不包含用户存档或完成状态。

- 小尺寸：600×600；中尺寸：1280×600；大尺寸：1200×1200。
- 仅包含当前 App 可见场景（`builtInScenes.filter(isSceneVisibleInApp)`）及木鱼通用入口封面 `generic-{small,medium,large}.png`；隐藏场景（`APP_HIDDEN_SCENE_IDS`）不生成封面。
- `manifest.json` 记录引擎、尺寸、SHA-256、WebGL 渲染证据与素材 revision。
- Android 的 `apps/mobile-expo/modules/blessing-widgets/android/src/main/res/drawable-nodpi/blessing_preview_*` 不再提交到 Git，而在 Android 预构建（`withWidgetSceneVisibility.cjs`）及 `assets:prepare`（`scripts/stage-android-widget-covers.mjs`）时从 `assets/widgets/today/` 逐字节复制生成。

运行 `npm ci` 安装已锁定的 Playwright，首次使用 `npx playwright install chromium` 安装浏览器；也可设置 `WBR_CHROME` 指定已有 Chrome。使用 `npm run mobile:widgets:render` 重新生成。修改素材后运行 `npm run mobile:widgets:test` 和 `npm run mobile:archive:verify` 检查随包资源。
