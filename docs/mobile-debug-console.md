# 手机内测互动对比

## 在手机上使用

1. 打开 TestFlight 调试包、开发包或启用内测更新的安装包。页面就绪后，轻点右侧的 **A/B** 打开原生面板。按钮有 44 点触控区，拖到任一侧可避开操作位置。打开面板会暂停下方页面，关闭后继续。
2. 点 **场景目录**，按当前语言的标题或技术 ID 搜索。目录来自 `@wbr/core/daily-scenes` 的全部 158 项，包含普通玩家目录隐藏的条目。点选后进入当前 App 的回放页面，也可以在日常游玩中直接打开 A/B。
3. 选择 **A · 原版** 或 **B · 调整版**。切换会关闭面板并重新加载当前场景的互动层，保留已保存的进度。尚未落到检查点的手势可能需要重做。已完成的场景可用原有的“从头体验”重新开始。两版共用本机存档，目录跳转会记录访问，回放不结算今日奖励。
4. 再次打开面板，查看当前场景的已试版本，选择 **B 更好**、**A 更好**、**差不多** 或 **都有问题**。可多选触控容差、动作指示、动作判断、成功判定、交互逻辑，并填写至多 2,000 字符的说明。场景切换会清空未提交的表单。
5. 点 **发送结果** 查看发送状态。也可点 **分享结果** 打开 iOS 系统分享面板，分享同一份可读文本。分享不会删除待重试项。未配置 Webhook 时面板提示原因，发送和重试停用，分享仍可用。

## 内测边界与数据

- 开关在 [internal-tools.ts](../apps/mobile-expo/internal-tools.ts)。iOS 和 Android 都要求共享开关 `INTERNAL_TOOLS_ENABLED` 开启。在此前提下，开发模式、启用原生内测更新的安装包和打包时显式设置 `EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE=1` 的安装包都能使用 A/B 面板。该标记只开启 A/B 面板和对应的场景跳转、版本切换，不改变邀请码反馈、“我的”里的目录或内测更新权限。Android 商店包即使能使用反馈，也不会因此显示面板。
- 控制台关闭时不挂载面板、不注册调试回调、不重试队列。公开包启动时如继承 WebView 的 B 选择，恢复 A。存档、链接、TestFlight 安装渠道和 Webhook 配置都不能打开控制台。
- Expo DOM 接收控制台开关、版本、跳转目标以及报告当前场景和版本的顶层异步回调，不接收 Webhook 凭据。原生 AsyncStorage 记录版本，启动时优先使用该值，默认 A。网页使用现有 `setInteractionVariant` 写入 `cyber-bless:interaction-variant`，由 `SceneStageCard` 重挂互动层。每次启动按场景分别记录实际进入过的版本，返回同一场景时保留顺序并去重。该记录表示载入过相应版本，不判断是否完成手势。两版的具体差异见[互动审阅](interaction-audit/README.md)。
- 只有 React Native 发送 JSON POST。请求使用 Bearer 认证，正文包含 `kind=cyber-bless-ab-verdict`、场景 ID 和本地化标题、结果、标签、说明、已试与当前版本、系统及可用机型、App 版本、提交和 ISO 时间。提交取当前内测更新的 `sourceCommit`，嵌入包缺少该信息时为 `null`。不会上传心愿、存档、邀请码或截图。请勿在说明中填写个人信息或凭据。
- 发送前将独立 ID 和正文存入 AsyncStorage 的 `cyber-bless:ab-verdict-queue:v1`，最多保留最近 40 项，超限淘汰最早的项目。收到 2xx 后删除，超时或失败保留。打开面板、回到前台或点 **重试待发送项** 都会重试。仅在设备上按 ID 去重，响应丢失时接收端可能收到重复正文。存储故障时请用分享功能。队列不保存请求头，卸载会清除本机数据。

## 用 Mac mini 发布 TestFlight 调试包

1. 在 Mac 上按[发布说明](../scripts/ios-release/README.md#手机-ab-调试台)配置专用发送密钥，并运行 `node scripts/ios-release/ab-webhook.cjs`。只检查文件，不发送请求。先确认 `npm run mobile:widgets:check` 通过。缺少密钥或封面检查失败时停止。
2. 核对 ASC 当前版本的构建和上传占号。用新编号提交 `store/ios/release-input.json`，指定 `internalUpdates: true`、`syncEasCounter: false`。按发布入口合并、推送 master 和附注 tag。在 Mac 的干净 tag 目录用 runner 执行构建、上传、完成检查。无需 EAS 环境变量或云构建。
3. 这个包同时启用手机 A/B 调试台和原生内测更新。打包器把 `https://ab.heliosoft.win/` 和专用密钥写入 React Native 的调试台代码。只有测试人员能拿到安装包，但包内密钥可被提取。使用仅允许写入测试结果、可轮换的密钥。不要使用反馈邀请码、签名密钥或管理员令牌。轮换密钥后重新打包。
4. 仅分发给已有 TestFlight 内部组。确认 ASC 显示 `INTERNAL_ONLY`、`VALID`、`IN_BETA_TESTING`，再在 iPhone 安装。打开 **A/B → 场景目录**，选同一场景分别体验 A 和 B，点 **发送结果**，与接收端核对提交内容。不要提交 App Store 审核或添加外部测试员。

## 正式包和其他开发方式

Mac 正式包使用 `internalUpdates: false`，关闭调试台和内测更新，忽略外部 Webhook 变量，不读取密钥文件。内测包和正式包不能通过切换分发渠道互换。

开发环境和独立 OTA 候选仍使用 `EXPO_PUBLIC_AB_WEBHOOK_URL`、`EXPO_PUBLIC_AB_WEBHOOK_TOKEN`。它们不继承 Mac 原生包的打包配置。缺一项时只能分享。不要打印、复制或提交本地 dotenv 文件，不记录请求头。

## 已启用内测更新的安装包

**已有兼容内测包时可发布 OTA。** 两端 JS 随同一候选发布。发布前核对实际 iOS runtime 与手机一致。

1. 按[内测更新说明](internal-updates.md)准备已配置签名的发布机、完整 LFS 资源和已审阅提交的干净工作树。先在仓库根目录运行 `npm run mobile:widgets:check`。若提示封面过期，需在具备渲染条件的环境按仓库流程更新并审阅生成文件，重新确认原生指纹。
2. 本仓库的 `updates:prepare` 使用 `EXPO_NO_DOTENV=1`，并继承发布进程的环境。由发布机的凭据管理工具把上述两项注入执行准备命令的进程。它不会自动读取本地 dotenv 或 Mac 密钥文件。使用本机反馈后台“准备更新”时也要在启动该后台时提供相同环境。
3. 在仓库根目录执行以下命令。每次准备使用新目录。核对导入候选的提交、iOS 平台和 runtime 后，将示例中的占位符换成该候选的 UUID。

```sh
npm run updates:prepare -- --platform ios --out artifacts/internal-updates-packages/ios-ab-01 --message "手机互动对比"
npm run updates:import -- --package artifacts/internal-updates-packages/ios-ab-01
npm run updates:list
npm run updates:publish -- --release <release-uuid>
```

4. 在 iPhone 上先保存有效的内测邀请码，进入 **我的 → 内测更新** 检查并下载。回到“我的”，等存档保存后点 **应用并重新打开**。发布与回退细节见[内测服务命令](../scripts/internal-updates/README.md)。

手机没有兼容的内测包时，先按上面的 Mac mini 流程发布并安装内部 TestFlight 包，再核对 runtime。

## 验收范围

用真机检查安全区、拖动、键盘和分享面板。进入纸艺场景，进行到第一个检查点后交替切换两版，再切到其他场景和返回。飞行模式发送一次，恢复联网后检查前台和手动重试。另用无配置包验证分享，用正式包验证入口和发送路径关闭。本地自动化测试使用假的发送器，不能证明真机、接收端或已发布 runtime 可用。

本次复用既有标题和互动版本，未修改器物、动作、完成条件、来源或文化主张。沿用[既有场景来源审阅](research/2026-10-19-scene-culture-audit.md)及各场景记录。
