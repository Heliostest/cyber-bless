# 手机内测互动对比

## 在手机上使用

1. 打开开发包或启用内测更新的安装包。页面就绪后，轻点右侧的 **A/B** 打开原生面板。按钮有 44 点触控区，拖到任一侧可避开操作位置。打开面板会暂停下方页面，关闭后继续。
2. 点 **场景目录**，按当前语言的标题或技术 ID 搜索。目录来自 `@wbr/core/daily-scenes` 的全部 158 项，包含普通玩家目录隐藏的条目。点选后进入当前 App 的回放页面，也可以在日常游玩中直接打开 A/B。
3. 选择 **A · 原版** 或 **B · 调整版**。切换会关闭面板并重新加载当前场景的互动层，保留已保存的进度。尚未落到检查点的手势可能需要重做。已完成的场景可用原有的“从头体验”重新开始。两版共用本机存档，目录跳转会记录访问，回放不结算今日奖励。
4. 再次打开面板，查看当前场景的已试版本，选择 **B 更好**、**A 更好**、**差不多** 或 **都有问题**。可多选触控容差、动作指示、动作判断、成功判定、交互逻辑，并填写至多 2,000 字符的说明。场景切换会清空未提交的表单。
5. 点 **发送结果** 查看发送状态。也可点 **分享结果** 打开 iOS 系统分享面板，分享同一份可读文本。分享不会删除待重试项。未配置 Webhook 时面板提示原因，发送和重试停用，分享仍可用。

## 内测边界与数据

- 开关在 [internal-tools.ts](../apps/mobile-expo/internal-tools.ts)。必须满足 `internalToolsEnabled`，还需开发模式或原生内测更新已开启。Android 原有反馈入口的条件较宽，此处对两端都限制分发包。关闭共享开关或安装关闭更新的正式包后，不挂载面板、不注册调试回调、不重试队列。公开包启动时如继承 WebView 的 B 选择，恢复 A。存档、链接和 Webhook 配置都不能打开控制台。
- Expo DOM 只接收版本、跳转目标以及报告当前场景和版本的顶层异步回调。原生 AsyncStorage 记录版本，启动时优先使用该值，默认 A。网页使用现有 `setInteractionVariant` 写入 `cyber-bless:interaction-variant`，由 `SceneStageCard` 重挂互动层。每次启动按场景分别记录实际进入过的版本，返回同一场景时保留顺序并去重。该记录表示载入过相应版本，不判断是否完成手势。两版的具体差异见[互动审阅](interaction-audit/README.md)。
- 只有 React Native 发送 JSON POST。请求使用 Bearer 认证，正文包含 `kind=cyber-bless-ab-verdict`、场景 ID 和本地化标题、结果、标签、说明、已试与当前版本、系统及可用机型、App 版本、提交和 ISO 时间。提交取当前内测更新的 `sourceCommit`，嵌入包缺少该信息时为 `null`。不会上传心愿、存档、邀请码或截图。请勿在说明中填写个人信息或凭据。
- 发送前将独立 ID 和正文存入 AsyncStorage 的 `cyber-bless:ab-verdict-queue:v1`，最多保留最近 40 项，超限淘汰最早的项目。收到 2xx 后删除，超时或失败保留。打开面板、回到前台或点 **重试待发送项** 都会重试。仅在设备上按 ID 去重，响应丢失时接收端可能收到重复正文。存储故障时请用分享功能。队列不保存请求头，卸载会清除本机数据。

## 配置发送

Expo 在打包 JavaScript 时内联 `EXPO_PUBLIC_AB_WEBHOOK_URL` 和 `EXPO_PUBLIC_AB_WEBHOOK_TOKEN`。在构建**每个**内测安装包、导出**每个** OTA 候选时都要提供两者。任一缺失或仅为空白时，结果只能分享。配置变更后需要重新打包或发布兼容更新。

本地开发使用已忽略的 `apps/mobile-expo/.env.local`。不要打印、复制或提交这个文件，不记录请求头。云端使用项目级 EAS **preview** 环境，两个变量均选择 **Sensitive**，不要放进 production、源代码、命令参数值或构建日志。在 EAS 控制台配置，或用仓库锁定的 EAS CLI 24.12.1 交互设置（旧命令为 `env:create`），在提示时输入值。

```sh
cd apps/mobile-expo
npx eas env:set preview --name EXPO_PUBLIC_AB_WEBHOOK_URL --type string --visibility sensitive
npx eas env:set preview --name EXPO_PUBLIC_AB_WEBHOOK_TOKEN --type string --visibility sensitive
```

Sensitive 只控制构建服务中的显示与访问。拿到 JS 包的人可以提取这些值。使用 HTTPS 和仅有写入权限、可轮换、限流的测试凭据。不要复用反馈邀请码、签名密钥或管理员令牌。

## 装到 iPhone

**已有兼容内测包时优先发布 OTA。** 本次只改 JavaScript、Expo DOM 组件的 JS 参数和 JS 词表，复用已安装的 AsyncStorage、React Native Share 和 Expo Constants。没有新增原生模块、权限、原生桥接口或修改 Widget 生成输入。两端 JS 随同一候选发布。发布前仍要核对实际 iOS runtime 与手机一致。

1. 按[内测更新说明](internal-updates.md)准备已配置签名的发布机、完整 LFS 资源和已审阅提交的干净工作树。先在仓库根目录运行 `npm run mobile:widgets:check`。若提示封面过期，需在具备渲染条件的环境按仓库流程更新并审阅生成文件，重新确认原生指纹。
2. 本仓库的 `updates:prepare` 使用 `EXPO_NO_DOTENV=1`，并继承发布进程的环境。由发布机的凭据管理工具把上述两项注入执行准备命令的进程。它不会自动读取本地 dotenv 文件或下载 EAS preview 变量。使用本机反馈后台“准备更新”时也要在启动该后台时提供相同环境。
3. 在仓库根目录执行以下命令。每次准备使用新目录。核对导入候选的提交、iOS 平台和 runtime 后，将示例中的占位符换成该候选的 UUID。

```sh
npm run updates:prepare -- --platform ios --out artifacts/internal-updates-packages/ios-ab-01 --message "手机互动对比"
npm run updates:import -- --package artifacts/internal-updates-packages/ios-ab-01
npm run updates:list
npm run updates:publish -- --release <release-uuid>
```

4. 在 iPhone 上先保存有效的内测邀请码，进入 **我的 → 内测更新** 检查并下载。回到“我的”，等存档保存后点 **应用并重新打开**。发布与回退细节见[内测服务命令](../scripts/internal-updates/README.md)。

**手机没有兼容包时先安装 preview。** 未接入内测更新、正式包关闭更新、原生依赖或证书变化、实际 runtime 不匹配时，从根目录运行 `npm run mobile:eas:ios:preview`。该 profile 使用 EAS preview 环境并设置 `EXPO_INTERNAL_UPDATES=1`。确认 iPhone 已加入 Ad Hoc 描述文件，使用 EAS 返回的安装链接在手机上安装。已包含本次代码的 preview 可直接打开 A/B。不要对正式包强行覆盖 runtime，也不要使用 production 或自动提交命令分发调试面板。

## 验收范围

用真机检查安全区、拖动、键盘和分享面板。进入纸艺场景，进行到第一个检查点后交替切换两版，再切到其他场景和返回。飞行模式发送一次，恢复联网后检查前台和手动重试。另用无配置包验证分享，用正式包验证入口和发送路径关闭。本地自动化测试使用假的发送器，不能证明真机、接收端或已发布 runtime 可用。

本次复用既有标题和互动版本，未修改器物、动作、完成条件、来源或文化主张。沿用[既有场景来源审阅](research/2026-10-19-scene-culture-audit.md)及各场景记录。
