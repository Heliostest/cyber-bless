# 一日一愿商店发布记录

## 后续发布入口：Git tag 固定源码与工具

正式 Mac mini 构建改用[参数化 tag 发布入口](../scripts/ios-release/README.md)：先提交业务源码、素材、发布工具、依赖锁及版本输入，合并／推送 `master` 后创建并推送附注 tag；Mac 直接获取该 tag 和 LFS 实体，执行同版本工具并串行验证、构建和交付。不再把未提交工作区生成的 `source.tgz` 用于新正式发布。构建号尚未分配时保持 release input 的 `null` 并拒绝执行，不猜测下一个编号。

该入口已用于下述构建 20、21、22、23、24、25、26、27、28、29、30、31、32；不改变既有构建 18 及更早工作区快照的历史身份。既有回执保留；源码或工具修复须使用新提交和新 tag。

## 2026-12-06 构建 34 商店草稿

当日 ASC 的 iOS 1.0.0 草稿关联构建 34，Apple 确认构建有效且可用于 App Store。八语描述、推广语、关键词和正式审核备注已保存并读回。对应的 16 组共 80 张原生截图均处理完成，八语隐私政策与技术支持页正文也已更新并读回。截图规格、来源和旧图备份见 [构建 34 截图记录](iphone-screenshots.md#2026-12-06-构建-34-系列)。

冻结 tag 为 `ios-v1.0.0-build.34`，提交 `59aab99ecd72d08dd429e2c42efe1512853a8b24`。该包启用了内测功能。当时商店草稿的状态为 `PREPARE_FOR_SUBMISSION / MANUAL`。本次截图核验范围是应用内界面，小组件真机表现仍待验证。

[多语言页面索引](../store/notion/pages.json)中的 `sourceSha256` 按本地 Markdown 原文计算。可用 `node scripts/prepare-notion-legal-pages.mjs --check` 核对 16 份页面。页面读回时间沿用 12 月 6 日的回执。

## 2026-11-30 构建 32：iPhone 触控、步骤按钮与提示修复

北京时间 14:15:34，**1.0.0 (32)** 完成 Mac mini 构建、ASC 上传和现有内部组验证；14:16:15 再次读回 `VALID / IN_BETA_TESTING`。Apple build UUID 为 `7dacdb6d-fcf7-41c6-9938-ee6779fbe499`，`Team (Expo)` 已包含本构建，测试说明读回匹配。

来源为已推送的 master 提交 `9cff3a5cade3ce4eab1503cd3d9988907df412f7`、附注 tag `ios-v1.0.0-build.32`（tag 对象 `fb30e04935210c49509cad0a017cbfff660ca117`、tree `a70edf6c0d0a700ebea6e022b8f001089510b307`）。本包修复 iPhone 仪式中的细小物件点选、近景拿取、短距离安放与边缘遮挡误判，恢复真实步骤按钮、签文和纠错提示，优化窄屏浮标与多行控件，并修复木鱼连敲和旧档重新体验。文化范围沿用已提交的各场 README、来源卡与研究记录；本轮发布操作不新增文化主张，也未重新认证旧外链。冻结输入 `internalUpdates:true`、`syncEasCounter:false`，编号已核对 ASC 全量构建和上传占用。

触控修复范围和文化影响见 [iPhone 交互审查与修复回执](research/2026-11-30-iphone-ritual-interaction-audit.md)第 6 节。

项目各验证阶段通过，共覆盖 13,923 项工作区 Vitest 测试及配套 Node 检查。完整 `npm run verify` 在冻结提交上通过，包含业务测试、配套 Node 检查、生产构建、158 场指纹及双平台离线导出；未排除测试。Windows 发布工具 100 项通过、2 项平台跳过；Mac 102 项全部通过。SDK 兼容检查使用锁定版本的本地表，未升级依赖。

Mac 核验 5864 个来源文件、17853 项原生输入，完成 4 个 dSYM 映射阶段及主应用/小组件签名；207 项离线资源、163 个 DOM 脚本与 477 张小组件封面通过实际包内校验。实际 IPA 的内测更新已开启，仅手动检查，邀请码为空占位，签名公钥与源码一致；runtime 为 `ad7944cad9c572098b8d3e8052b244324055fee1`。本轮没有发布新的 OTA 通道。

IPA 为 271,394,873 字节，SHA-256 `16451c76427ef567bdc281434c11676b54b08c24411682ad39d93ed9f1aef8dd`；[本机 IPA](../artifacts/ios-release-32/blessing-32.ipa) 与 Mac 一致。Mac IPA/archive/dSYM 保留于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.32/source/artifacts/ios-release/32`。钥匙串搜索列表已恢复，隔离构建钥匙串已锁定。

Mac 本轮可直接访问 GitHub，未建立临时代理；通过官方入口获取同一远端 tag 和 LFS 实体。本轮没有清理历史签名产物。证据见 `artifacts/ios-release-32/` 和[最新内测状态](../store/ios/testflight-status.json)。

沿用现有内部组，没有新增邀请、扩大外部测试、正式提审或公开发布；正式商店关联保持原状。本轮未执行物理设备安装或功能验收。

Apple 返回 SDK warning `90725`：提示自 2027 年 4 月起要求 iOS 27 SDK/Xcode 27 或更新版本。本次上传已接受且最终达到内部可测试状态；该提示及原始 ASC 回执已保留。

## 2026-11-30 构建 31：场景视觉、交互与运行性能更新

北京时间 04:31:52，**1.0.0 (31)** 完成 Mac mini 构建、ASC 上传和现有内部组验证；04:32:32 再次读回 `VALID / IN_BETA_TESTING`。Apple build UUID 为 `dfb190c3-dd7f-42c7-85ef-37ce2fabbcc9`，`Team (Expo)` 已包含本构建，测试说明读回匹配。

来源为已推送的 master 提交 `c83ee48427be80e263017e2350b6c8d4133bc540`、附注 tag `ios-v1.0.0-build.31`（tag 对象 `2cc620c8f88267d04a6681673947afec9767ba8d`、tree `65eeed817f05d71936df533dcb92a893b2075876`）。本包包含场景卡通材质、纸木编织与植物细节、布料绳索互动、近处草地、入场与提示显示，以及视锥裁剪、资源缓存和渲染器复用。文化范围沿用已提交的各场 README、来源卡与研究记录；本轮发布仅调整构建号和测试路径兼容，不新增文化主张，也未重新认证旧外链。冻结输入 `internalUpdates:true`、`syncEasCounter:false`，编号已核对 ASC 全量构建和上传占用。

项目各验证阶段通过，共覆盖 13,827 项工作区 Vitest 测试及配套 Node 检查。首轮场景套件 11,125 项通过，1 项测试因 Windows 文件 URL 被当作路径而失败；用 `fileURLToPath` 修正后该文件 4 项通过，再接续全部剩余检查、生产构建、158 场指纹与双平台离线导出。应用逻辑未因该修复改变，未排除测试。Windows 发布工具 100 项通过、2 项平台跳过；Mac 102 项全部通过。SDK 兼容检查使用锁定版本的本地表，未升级依赖。

Mac 核验 5862 个来源文件、17853 项原生输入，完成 4 个 dSYM 映射阶段及主应用/小组件签名；207 项离线资源、163 个 DOM 脚本与 477 张小组件封面通过实际包内校验。实际 IPA 的内测更新已开启，仅手动检查，邀请码为空占位，签名公钥与源码一致；runtime 为 `ad7944cad9c572098b8d3e8052b244324055fee1`。本轮没有发布新的 OTA 通道。

IPA 为 271,394,458 字节，SHA-256 `f11dbc6b79bc86aa488813e89235edc5e9bccb16aac8536cd4be5de7f8e4bcee`；[本机 IPA](../artifacts/ios-release-31/blessing-31.ipa) 与 Mac 一致。Mac IPA/archive/dSYM 保留于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.31/source/artifacts/ios-release/31`。钥匙串搜索列表已恢复，隔离构建钥匙串已锁定。

Mac 获取源码时的 GitHub TLS 故障通过临时回环 SSH SOCKS 代理恢复；使用同一远端 tag、原有干净 checkout 和 LFS 实体继续核验，没有改变全局网络设置或关闭 TLS 检查。交付后代理已关闭。本轮没有清理历史签名产物。证据见 `artifacts/ios-release-31/` 和[最新内测状态](../store/ios/testflight-status.json)。

沿用现有内部组，没有新增邀请、扩大外部测试、正式提审或公开发布；正式商店关联保持原状。本轮未执行物理设备安装或功能验收。

Apple 返回 SDK warning `90725`：提示自 2027 年 4 月起要求 iOS 27 SDK/Xcode 27 或更新版本。本次上传已接受且最终达到内部可测试状态；该提示及原始 ASC 回执已保留。

## 2026-11-10 构建 30：签名内测热更新接入

北京时间 22:17:17，**1.0.0 (30)** 已完成 Xcode 构建、ASC 上传与现有内部组验证，读回 `VALID / IN_BETA_TESTING`。Apple build UUID 为 `c531c634-442d-420b-819e-1786a6a9baf4`，`Team (Expo)` 已包含本构建，仍为 1 位既有测试员，测试说明匹配。

来源为已推送的 master 提交 `38086926c0ded79520bee6d831157b827d89e993`、附注 tag `ios-v1.0.0-build.30`（tag 对象 `342d9c067b0e0471c69cb5261afc6ac96daf8492`、tree `4c55b9b1ca02b04ab8e55e3f1daa2ec7da4183aa`）。ASC 全量构建与上传占用核对后分配编号 30，冻结输入 `internalUpdates:true`、`syncEasCounter:false`。本包包含签纸慢读、达摩点睛、庭前一铃与银锁寄安的造型及输入优化，文化范围沿用各场 README、来源卡和[本轮器物审阅](architecture/2026-11-10-ritual-prop-visual-mobile-audit.md)；达摩先点观者右眼是对既有来源主张的呈现修正。本次发布配置及分发不新增文化主张，也未将既有外链登记为重新读过。

开启热更新的冻结输入上，完整 `verify` 通过，含 13,301 项工作区 Vitest 测试、配套 Node 检查、生产构建、158 场修订检查与双平台离线导出。移动依赖按锁定 SDK 的离线兼容表检查，未升级依赖。发布工具 Windows 100 项通过、2 项平台跳过；Mac 首轮早于依赖安装而缺模块，`npm ci` 完成后整套 102 项通过、无跳过。Mac 核验 5721 个来源文件、17853 项原生输入，完成 4 个 dSYM 映射阶段、主应用/小组件签名及 207 项离线资源、162 个 DOM 脚本、477 张小组件封面校验。

实际签名 App 中热更新已开启，公钥与签名候选一致，请求头仅含 `internal` 通道和空邀请码占位。SDK 57 的 `file:fingerprint` 按原生读取规则解析包内 `EXUpdates.bundle/fingerprint`，实际 iOS runtime 为 `ad7944cad9c572098b8d3e8052b244324055fee1`，与同源 OTA 一致。

已发布 iOS 签名候选 `eddaba74-fedf-4299-926d-22f47d766f3d`，更新 ID 为 `18272ef1-75b7-48a1-9644-cd0abe745be2`。公网实际清单签名、原生启动 JS、DOM HTML 与承载场景改动的 DOM JS 下载及 SHA-256 校验通过；未授权返回 401，不兼容 runtime 与已是当前版本均返回 204。本次 OTA 与构建 30 内嵌内容一致，供首次下载/应用验证；旧 29 包原生更新关闭，仍须先换装。安装和操作见[内测更新说明](internal-updates.md)。真机应用、旧版/嵌入回退、断网启动及存档/反馈/Widget 保留仍待设备验证，没有登记为已通过。

IPA 为 269,398,555 字节，SHA-256 `7568d30472a0b3e52b6eb50e9e1562106b6977b3cf4d96f9ae0ec4d79ecd4250`；[本机 IPA](../artifacts/ios-release-30/blessing-30.ipa) 与 Mac 一致，Mac IPA/archive/dSYM 保留于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.30/source/artifacts/ios-release/30`。钥匙串搜索列表已恢复，隔离构建钥匙串已锁定。构建前核验旧 28/29 包的 IPA 哈希及 archive/dSYM，仅清理其 DerivedData；原产物、源码和回执保留。ASC 前置只读查询曾返回 500/超时，未进入传包；确认状态后仅启动一次实际上传，并获接受。全部证据见 `artifacts/ios-release-30/` 与[最新内测状态](../store/ios/testflight-status.json)。

沿用既有内部组，没有新增邀请、扩大测试范围、提交正式审核或公开发布；正式商店关联保持原状。本轮未执行物理设备安装或功能验收。

## 2026-11-09 构建 29：反馈复测与交互修复

北京时间 00:48:51，**1.0.0 (29)** 完成 Xcode 构建、ASC 上传及既有内部组验证；00:49:34 再次读回 `VALID / IN_BETA_TESTING`。Apple build UUID 为 `fae99be2-73b4-4fe5-b322-61e1ab17baad`，`Team (Expo)` 已包含本构建，仍为 1 位既有测试员，测试说明匹配。

来源为已推送的 master 提交 `ea0171351d83c925266d97ab51988556ab72c485`、附注 tag `ios-v1.0.0-build.29`（tag 对象 `e301ede70f879f3b7fa50d7d312c734e96347b14`、tree `a06bd9a49b37dfe376efc2c8cafeaf5956900d3f`）。本包包含近景转看方向修复、窗布拿放后近景抹平、仪式历史反馈及提示连接线显示改进；相关文化影响分别沿用[交互修复核查](research/2026-11-08-pending-feedback-fixes.md)、[历史反馈核查](research/2026-11-08-feedback-history.md)及[提示线核查](research/2026-11-08-ritual-cue-visibility.md)。本轮发布未新增文化主张，也未重新认证既有来源。冻结输入 `internalUpdates:false`、`syncEasCounter:false`；原生热更新保持关闭，构建号按 ASC 分配。

冻结提交的全部项目检查阶段已完成，含 13,286 项工作区 Vitest 测试及配套 Node 检查、生产构建和 158 场修订检查。在线 Expo 兼容表推荐七项新补丁，完整移动阶段改用已锁定 SDK 的本地兼容表后通过；没有升级依赖或排除测试。Windows 发布工具 100 项通过、2 项平台跳过；Mac 102 项全部通过。锁定依赖、Release 预构建、4 个 dSYM 映射阶段、归档、导出及主应用/小组件签名验证通过；5720 个来源文件、17853 项原生输入一致，207 项离线资源、162 个 DOM 脚本与 477 张小组件封面核验通过。

IPA 为 269,395,901 字节，SHA-256 `3766d572b2e3cb385163fe069468470f14fae55866fc76bfbecfb5eb28cbca3c`；[本机 IPA](../artifacts/ios-release-29/blessing-29.ipa) 与 Mac 校验一致。Mac IPA/archive/dSYM 保留于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.29/source/artifacts/ios-release/29`。钥匙串搜索列表已恢复，隔离构建钥匙串已锁定。

为解决构建前磁盘仅余约 2.3 GiB，已核对构建 20–27 的内部组完成回执、IPA 哈希与 archive/dSYM，将各轮完整产物目录迁至 `/Users/heli/ios-builds/cyber-bless/history/retained-<原tag>/artifacts` 后清理对应旧 checkout 和可重建缓存，可用空间恢复至约 20 GiB；历史路径变更有保留清单，不修改原始回执中的来源身份。构建 28 和本轮 29 的完整 checkout 与产物保留。清单及全部回执见 `artifacts/ios-release-29/` 和[最新内测状态](../store/ios/testflight-status.json)。

没有新增邀请、扩大测试范围、提交正式审核或公开发布；正式商店仍关联构建 12。此次未执行物理设备安装或功能验收。

## 2026-11-08 构建 28：当前 master 重新构建

北京时间 10:06:23，**1.0.0 (28)** 完成 Xcode 构建、ASC 上传及既有内部组验证；10:06:42 读回 `VALID / IN_BETA_TESTING`。Apple build UUID 为 `8378d620-3b31-4d3d-bb95-d19a29fd660e`，`Team (Expo)` 已包含本构建，测试说明匹配。

来源为 master 提交 `d542b199709ae189d1bac1462ee817a52c4d3825`、附注 tag `ios-v1.0.0-build.28`。App 代码、资源、依赖锁和发布工具与构建 27 一致；来源同时纳入已合并的反馈服务独立测试邀请码工具与文档记录，并分配构建号 28；没有修改场景文化主张或来源关联，也未重新认证原有文化事实。编号以 ASC 为准，`syncEasCounter:false`。

项目 `verify` 的全部检查项已完成；首轮受沙箱限制的反馈测试已重跑通过，再接续其余阶段，含 13,253 项工作区单元测试，以及资源、国际化、生产构建、场景修订和移动离线检查。发布工具 Windows 94 项通过、2 项平台跳过，Mac 96 项全部通过。Mac 锁定依赖、Release 预构建、4 个 dSYM 映射阶段、主应用与小组件签名及包内核验通过；5660 个来源文件、17796 项原生输入一致，207 项离线资源、477 张小组件封面、162 个 DOM 脚本已核验。

IPA 为 232,148,331 字节，SHA-256 `8e00cf536366c9ae3c397ed23e834ebc001d11b6a35fa86db0994e091bec7d04`；[本机 IPA](../artifacts/ios-release-28/blessing-28.ipa) 与 Mac 校验一致。Mac IPA／archive／dSYM 保留于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.28/source/artifacts/ios-release/28`。钥匙串搜索列表已恢复、隔离构建钥匙串已锁定。清理前核验旧 IPA 哈希和 archive/dSYM，仅清理构建 24–27 的 node_modules／Pods 和构建 27 的 DerivedData，历史签名产物及符号保留。回执见 `artifacts/ios-release-28/` 与 [TestFlight 状态](../store/ios/testflight-status.json)。本轮验证到内部组可测试，未做真机功能验收。

## 2026-11-07 构建 27：环境画风与连贯玻璃提示

北京时间 19:37:19，**1.0.0 (27)** 已完成 Xcode 构建、ASC 上传及既有内部组验证；19:38:01 读回 `VALID / IN_BETA_TESTING`。Apple build UUID 为 `fe3b91e8-1181-47eb-98b6-74abd34a3ad4`，`Team (Expo)` 已包含本构建，测试说明匹配。

来源为 master 提交 `62b6fc7d4c9071efcc12c8769f19b01c211e938a`、附注 tag `ios-v1.0.0-build.27`。此次交付已校准的共享草地、光照与调色、七个夜景背景树替换，以及居中磨砂玻璃操作提示、周期高光、提示框／连接线／触摸点的连贯动效。按既有文化影响记录核对，变更限于产品布景和辅助界面，器物、交互条件、文化主张及来源绑定保持；未重新访问无变化的文化来源，也未以技术测试代替事实审阅。编号以 ASC 为准，`syncEasCounter:false`，不要求 EAS 登录。

本次完整 `verify` 在相同冻结输入上通过：13,253 项工作区单元测试（App 1,708、场景 10,819、场景运行时 361），以及资源、国际化、生产构建、场景修订和移动离线检查。发布工具 Windows 94 项通过、2 项平台跳过，Mac 96 项全部通过。Mac 锁定依赖、Release 预构建、4 个 dSYM 映射阶段、主应用与小组件签名及包内核验通过；5656 个来源文件、17796 项原生输入一致，207 项离线资源、477 张小组件封面、162 个 DOM 脚本已核验。

IPA 为 232,148,275 字节，SHA-256 `d261dbf6ef717efd50ffb00c203456c63739f5c28b976e79023a0315a18d47cc`；[本机 IPA](../artifacts/ios-release-27/blessing-27.ipa) 与 Mac 校验一致。Mac IPA／archive／dSYM 保留于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.27/source/artifacts/ios-release/27`。钥匙串搜索列表已恢复、隔离构建钥匙串已锁定。清理前验证旧 IPA 哈希和 archive/dSYM，仅清理构建 20–23 的 node_modules／Pods 和构建 26 的 DerivedData，旧签名产物及符号保留。回执见 `artifacts/ios-release-27/` 与 [TestFlight 状态](../store/ios/testflight-status.json)。本轮验证到内部组可测试，未做真机功能或 GPU 性能验收。

## 2026-11-06 构建 26：固定反馈地址与 Xcode 发布

北京时间 17:29:32，**1.0.0 (26)** 已完成 Xcode 构建、ASC 上传和既有内部组验证；17:30:12 读回 `VALID / IN_BETA_TESTING`。Apple build UUID 为 `cabe55a0-9762-4d6c-a884-6cb84cd5dd59`，`Team (Expo)` 已包含本构建，测试说明匹配。

来源为 master 提交 `5d94a766b1e816a6bb681a2d84989c92c246de69`、附注 tag `ios-v1.0.0-build.26-xcode`。本次交付固定反馈域名、首次使用默认反馈地址、连接保留与服务端隧道就绪状态修正。按当前只用 Xcode 的发布方式，已提交 `syncEasCounter:false`，编号由 ASC 核对分配，不要求 EAS 登录或回写计数。原 `ios-v1.0.0-build.26` 仅配置过源码，未构建或上传；切换策略后另建新 tag，旧 tag 保留。

完整项目验证通过：13,210 项单元测试、生产构建、场景修订、移动嵌入与离线资源核验完成；反馈专项回归通过。完整验证使用提交 `62bbb82d` 的业务源码，此后只调整发布计数配置和发布说明；新发布输入另经 Windows 94 项发布测试（2 项平台跳过）和 Mac 96 项全部通过。Mac 的锁定依赖、Release 预构建、4 个 dSYM 映射阶段、归档、主应用与小组件签名均通过；5607 个来源文件与 17796 项原生输入匹配，包内 202 项离线资源、477 张小组件封面及 162 个 DOM 脚本完成核验。

IPA 为 231,375,077 字节，SHA-256 `401854a477dfcaf028b7017738ab5dc5da2409915a3de268423d213a9b46371c`；[本机 IPA](../artifacts/ios-release-26/blessing-26.ipa) 与 Mac 校验一致。Mac IPA／archive／dSYM 保留于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.26-xcode/source/artifacts/ios-release/26`。钥匙串搜索列表已恢复、隔离构建钥匙串已锁定；未迁移 Expo 凭据。只清理旧构建 24、25 的 DerivedData，旧 IPA／archive／dSYM 保留。回执见 `artifacts/ios-release-26/` 和 [TestFlight 状态](../store/ios/testflight-status.json)。本轮验证到内部组可测试，未进行真机功能验收。

## 2026-11-06 构建 25：场景画面与手机操作更新

北京时间 11:30:22，**1.0.0 (25)** 已完成 Mac mini 构建、ASC 上传及既有内部组验证。11:31:23 读回 `VALID / IN_BETA_TESTING`，Apple build UUID 为 `6042fdad-147f-486a-8d57-269e9d606973`，`Team (Expo)` 已包含本构建，测试说明匹配。

来源为 master 提交 `9bef553f0fffbcb85ffdd90ede2b8fb983ce4ca6`、附注 tag `ios-v1.0.0-build.25`。Mac 直接获取该 tag 和 LFS 实体，使用 tag 内 runner 与独占锁；5605 个来源文件、17796 项原生输入核对一致。此次交付当前已合并的天空、材质、器物造型、视觉特征图标、风铃步骤和手机操作提示等更新。

项目检查分阶段完成：13,201 项工作区单元测试、反馈工具与资源检查、生产构建、场景修订及移动嵌入验证通过。Windows 沙箱限制的 Git、本机网络和系统 API 步骤已在正常权限重跑。Expo 在线兼容表推荐了新补丁；移动依赖检查使用 `EXPO_OFFLINE=1` 核对锁定 SDK 自带兼容表，通过后保留现有依赖锁与 Pod 锁。发布工具 Windows 94 项通过、2 项平台跳过，Mac 96 项全部通过。Release 预构建、dSYM 映射、归档、主应用及小组件签名、离线资源核验通过。

IPA 为 231,374,673 字节，SHA-256 `9e9041edce3c467ead1a172bbf2e2703569cda82e185a652a0223cecf3e8918a`；[本机 IPA](../artifacts/ios-release-25/blessing-25.ipa) 与 Mac 校验一致。Mac IPA／archive／dSYM 保留于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.25/source/artifacts/ios-release/25`。EAS 计数由 24 同步为 25 并读回。钥匙串搜索列表已恢复、构建钥匙串已锁定，原 Mac Expo 状态已恢复。为释放空间，仅清理旧构建 22、23 的 DerivedData，保留其 IPA／archive／dSYM。回执见 `artifacts/ios-release-25/` 和 [TestFlight 状态](../store/ios/testflight-status.json)。本轮验证到内部组可测试，未进行真机功能验收。

## 2026-11-03 构建 24：修复 iOS 界面音效读取

北京时间 15:44:46，**1.0.0 (24)** 已完成 Mac mini / Xcode 26.6 构建、ASC 上传和既有内部组验证；15:45:41 再次读回 `VALID / IN_BETA_TESTING`。Apple build UUID 为 `c4c78f4e-8a65-4f90-bd07-c60b092f6bdf`，`Team (Expo)` 已包含本构建，仍为 1 位既有测试员，测试说明匹配。正式商店继续关联构建 12，状态为 `PREPARE_FOR_SUBMISSION / MANUAL`。

来源为已推送的 `master` 提交 `4db12d25e44bd08f674041f7dda352d5c5f7ac22`，附注 tag `ios-v1.0.0-build.24`（tag 对象 `838366eb945ecfa82f8e3648392cec3f72645457`，tree `024e1597ca9eafa3da29a86e7635cacde5733051`）。Mac 直接获取该 tag 与 LFS 实体，使用同版本 runner 和独占锁；5383 个来源文件和 17796 项签名后原生输入核对一致。来源身份 SHA-256 为 `ca39fca7c122c05f45abf9918b06fc512511b226bfcab3b5ba1b94480f589547`。

修复正式 iOS 包使用 WebView fetch 本地 WAV 失败的问题，改由原生读取白名单内随包音效，再交给现有播放器解码。实际 IPA 的 10 个 WAV 哈希与源码一致，原生桥及 DOM 读取分支均在包内；音色、音量、震动及具体仪式动作沿用原行为。文化影响与复现见[排查记录](research/2026-11-03-ios-ui-audio.md)。

冻结提交的完整 `npm run verify` 通过，含 1524 项 App、10764 项场景测试及双端嵌入检查。Windows 发布工具测试 94 通过、2 项平台跳过；依赖安装后 Mac 完整 96 项通过、零跳过。Release 预构建、4 项 dSYM 映射、归档、导出和签名通过，主应用与小组件均为构建 24；实际包内 182 项离线资源、162 个 DOM 脚本和 477 张小组件图片验证通过。

IPA 为 227,471,691 字节，SHA-256 `3b9bca238864a2729767d265ad220b3433a500c3a4bd41ebc2fadfa1e52f0740`；本机备份 [blessing-24.ipa](../artifacts/ios-release-24/blessing-24.ipa) 与 Mac 哈希一致。Mac IPA／archive／dSYM 保留于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.24/source/artifacts/ios-release/24`。15:39:56 上传被接受；15:45:10 EAS 计数由 23 同步为 24 并读回，写前活动构建为零。签名钥匙串已恢复并锁定，Mac 原 Expo 状态已恢复。

Apple 内测组接口的临时 500／404 及 EAS 查询网络失败均发生在上传前；查询恢复后沿用同一源码、tag 和构建号继续，没有重复上传或更改冻结源码。为释放磁盘，仅清理已完成构建 20、21 的 DerivedData；构建 20—24 的 IPA／archive／dSYM 和来源 checkout 均保留。完整回执见 `artifacts/ios-release-24/` 和 [TestFlight 状态](../store/ios/testflight-status.json)。本轮未安装或验收物理设备；新包仍需实机试听和震动回归。

## 2026-11-03 构建 23：Soft Garden 界面音效

北京时间 14:05:36，**1.0.0 (23)** 已完成 Mac mini / Xcode 26.6 构建、ASC 上传和既有内部组验证；14:06:18 再次读回 `VALID / IN_BETA_TESTING`，Apple build UUID 为 `3ad7627e-8ea6-4c0d-9010-3c31ca54bf9d`。`Team (Expo)` 已包含本构建，仍为 1 位既有测试员，测试说明匹配。未新增邀请、修改权限、提交审核或公开发布；正式商店继续关联构建 12，状态为 `PREPARE_FOR_SUBMISSION / MANUAL`。

来源为已推送的 `master` 提交 `8724e67aa8ea72e2ed2fc650be4765d6c73d5683`，附注 tag `ios-v1.0.0-build.23`（tag 对象 `b7d9e5cfe34a079589c169e1397032d48eed8b0f`，tree `3ec1fdac56012cfd90c9127d7e0fa29baff495c4`）。Mac 直接获取 Git 与 2117 个 LFS 实体，使用该 tag 内工具及 runner 独占锁完成各阶段；5380 个来源文件和 17796 项签名后原生输入核对一致。来源身份 SHA-256 为 `d9740da88bb96c45bf5c5e7e4a8c5230cb9c8e624e87c05babbb0b4c1cc01280`。没有移动 tag、混入未提交源码或复用旧包回执。

本包将界面操作和保存／收下／完成反馈统一为 Soft Garden 产品原创音效，并包含开发音效检查器与旧调试工具清理。开发检查器只由开发宿主提供，原生宿主不提供该面板。10 个 WAV 和原创来源清单已从实际 IPA 逐个核对哈希，旧 Kenney UI 音频未混入。场景内部手势、器物、标题、文化主张和来源绑定未变；文化影响沿用 [操作与音效核查](research/2026-11-03-ui-operations-audio-audit.md)，原创合成范围见 [Soft Garden 说明](../assets/ui-sounds/soft-garden-v1/README.md)。

冻结提交的完整 `npm run verify` 通过，含 1514 项 App、10764 项场景测试及双端嵌入检查；Windows 发布工具测试 94 通过、2 项平台跳过，Mac 完整 96 项全部通过、零跳过。预构建、4 项 dSYM 映射、归档、导出与签名验证通过，主应用／小组件均为构建 23。实际包内 182 项离线资源、162 个 DOM 脚本和 477 张小组件图片哈希验证通过。

IPA 为 227,470,770 字节，SHA-256 `ad36265cf048896c5cb3b29440f9a45133a0d4b812cba999559a6e206c9cd8dd`。Mac IPA／archive／dSYM 保留于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.23/source/artifacts/ios-release/23`；本机备份 [blessing-23.ipa](../artifacts/ios-release-23/blessing-23.ipa)，跨机器哈希一致。上传于 14:00:37 被接受，未重复上传。EAS 计数于 14:06:07 从 22 同步为 23 并读回，写前四类活动构建均为零。签名钥匙串搜索列表已恢复、临时钥匙串已锁定，Mac 原 Expo 会话状态已恢复，没有登出或撤销会话。

完整回执和验证摘要见 `artifacts/ios-release-23/` 与 [TestFlight 状态](../store/ios/testflight-status.json)。构建 20、21、22 和本次 23 的 IPA／archive／dSYM 均保留。本轮没有安装或验收物理设备；内测组可用不能替代手机扬声器、耳机、静音键、分享和小组件实机验收。

## 2026-11-03 构建 22：统一界面音效

北京时间 02:10:13，**1.0.0 (22)** 已完成 Mac mini / Xcode 26.6 构建、ASC 上传和既有内部组验证；02:11:22 再次读回 `VALID / IN_BETA_TESTING`，Apple build UUID 为 `7d92aad7-e5f9-4453-8e32-37734d066a05`。`Team (Expo)` 已自动包含本构建，仍为 1 位既有测试员，测试说明匹配。未新增邀请、修改权限、提交审核或公开发布；正式商店继续关联构建 12，状态为 `PREPARE_FOR_SUBMISSION / MANUAL`。

来源为已推送的 `master` 提交 `2503dc618345d2653386d881ff0706b9c676a26e`，附注 tag `ios-v1.0.0-build.22`（tag 对象 `a832a710b4b6fbe778a3152b5ed0742c9a69b226`，tree `dc7cdf337aba846edce160fe5617c2f0916e8996`）。Mac 直接获取 Git 与 2117 个 LFS 实体，使用该 tag 内工具及 runner 独占锁完成各阶段；5370 个来源文件和 17796 项签名后原生输入核对一致。来源身份 SHA-256 为 `e0acfda11f6b173fd89b2660072dc1cbb1b31b33c6bb10239e4788f925af712c`。没有移动 tag、混入未提交源码或重用旧包回执。

本包加入 Three.js 场景内部操作以外的统一界面音效，覆盖导航、返回、筛选、弹层开合、设置与收藏等语义，保留保存、收下和完成声音；输入、滑动、重复当前选项和自动恢复安静。8 个 Kenney CC0 派生 WAV 及原始许可已从实际 IPA 逐个提取核对哈希。保留现有共享内测开关、旧存档及场景行为。文化影响与素材授权依据见 [操作与音效核查](research/2026-11-03-ui-operations-audio-audit.md)，本次没有新增场景文化事实或改变来源归属。

冻结提交的完整 `npm run verify` 通过，含 1502 项 App、10764 项场景测试及双端嵌入检查；Windows 发布工具测试 94 通过、2 项平台跳过。Mac 初次补测因尚未安装依赖缺少 `xcode` 包而有 4 项失败；runner 完成锁定依赖安装后，Mac 完整 96 项全部通过、零跳过。预构建、4 项 dSYM 映射、归档、导出与签名验证通过，主应用／小组件均为构建 22。实际包内 180 项离线资源、162 个 DOM 脚本和 477 张小组件图片哈希验证通过。

IPA 为 227,263,482 字节，SHA-256 `e9c40a8c6f6ca7b0cfc92b521ddd8666c805285dd7baed0f3894c7ef2818586f`。Mac IPA／archive／dSYM 保留于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.22/source/artifacts/ios-release/22`；本机备份 [blessing-22.ipa](../artifacts/ios-release-22/blessing-22.ipa)。上传于 01:57:15 被接受，未重复上传。EAS 计数于 02:11:14 从 21 同步为 22 并读回，写前四类活动构建均为零。签名钥匙串搜索列表已恢复、临时钥匙串已锁定，Mac 原 Expo 会话状态已恢复，没有登出或撤销会话。

完整回执和验证摘要见 `artifacts/ios-release-22/` 与 [TestFlight 状态](../store/ios/testflight-status.json)。现有构建 20、21 和本次 22 的 IPA／archive／dSYM 均保留。本轮没有安装或验收物理设备；内测组可用不能代替手机扬声器、耳机、静音键、键盘、安全区域、分享和小组件实机测试。

## 2026-11-03 构建 21：心愿记录、纪念章与共享内测开关

北京时间 00:38:33，**1.0.0 (21)** 已完成 Mac mini / Xcode 26.6 归档、签名导出、ASC 上传和既有内部组分发验证。Apple build UUID 为 `34245485-f5ce-4021-8b30-33afef15b1a0`，最终读回 `VALID / IN_BETA_TESTING`，00:39:34 再次直接查询 Beta detail 确认。`Team (Expo)` 自动包含本构建，仍为 1 位既有测试员，测试说明匹配。未新增邀请、改变权限或提交审核；正式商店仍关联构建 12，保持 `PREPARE_FOR_SUBMISSION / MANUAL`。

本轮来源为远端 `master` 提交 `bd2a93733647619f3121c4f1cd281b4ddc156925`，附注 tag `ios-v1.0.0-build.21`（tag 对象 `cc9f456f3f2f9dace6b1cb718b3403f647e4faf1`，tree `a7292c64d7ca46c432baf5fc9922eb6618489a20`）。同 tag 工具和 runner 独占锁覆盖准备、构建、验证、上传与计数同步；5347 个来源文件、2117 个 LFS 实体及阶段来源身份一致。来源身份 SHA-256 为 `2db5d2b43244d254c27d410d7cc138dd9d6b8f53a30cea3b077005c14611c928`。发布开始后只提交构建号 21，未改业务源码、原生模块、依赖锁或发布工具，未移动或覆盖 tag。

相比构建 20，本包纳入已合并的心愿详情与小天地纪念章统一入口、原始许愿仪式图案、每日／开场许愿对应小物的精确使用状态、小善事还愿、已解锁仪式优先分组和底部导航调整。历史已完成的仪式还愿记录保留，旧存档 version=1 继续读取。本包沿用已合并的共享源码开关 `INTERNAL_TOOLS_ENABLED=true`：Web／iOS／Android 的场景目录与反馈入口默认开启，不依赖 StoreKit 收据或联网；内测结束后改为 `false` 并重新打包关闭，现有包不会自动改变。Windows 反馈服务守护也已合并，相关自动化测试通过。

冻结提交的完整 `npm run verify` 通过；发布工具测试为 96 项、94 通过、0 失败、2 项 Windows 平台跳过。Mac 补充检查 5 项全部通过，覆盖 Ruby 校验和 6 个子用例、4 项 dSYM 准备／失败传播用例。构建和最终离线验证保持 17796 项签名后原生输入一致，主应用／小组件的身份、版本、Team、App Group、profiles、分发证书与签名通过；包内 162 个 DOM 脚本、171 项离线资源和 477 张小组件图片哈希核验通过。本轮没有新增或重写场景文化事实，宿主流程的文化影响范围见 [小善事还愿](research/2026-11-02-kindness-only-fulfillment.md)、[小物使用状态](research/2026-11-02-wish-keepsake-usage.md)及[纪念章呈现](research/2026-11-02-ritual-wish-badges.md)，技术检查不作为事实重新认证。

导出时 Xcode ContentDelivery 服务发生 XPC 死锁。确认进程归属后，仅向阻塞的服务 PID 80232 依次发送 TERM、KILL；原 `xcodebuild` PID 80231 随后通过原 runner 自动恢复，使用同一 archive 完成导出。没有重新归档、修改源码／tag／构建号或重置账号／钥匙串。Apple 处理期间的临时网络、404 和缺失 Beta 字段通过正常查询重试恢复，最终状态以上述完成回执与直接 API 读回为准。签名钥匙串搜索列表已恢复，临时钥匙串已锁定。

IPA 为 227,222,687 字节，SHA-256 `cf520054759d007c2f8bfd9508a0d046f01d8d8709e1d93f0d1bba1c6a848823`，本机与 Mac 一致。本机备份 `artifacts/ios-release-21/blessing-21.ipa`；Mac IPA 和 `Blessing-21.xcarchive`／dSYM 位于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.21/source/artifacts/ios-release/21/`。00:39:26，EAS iOS 计数由 20 同步为 21 并读回，写前四类活动构建均为零；随后恢复 Mac 原 Expo 会话状态，没有登出或撤销原会话。

本轮同时保留构建 20、21 的原 checkout、IPA、archive/dSYM，供当前内测安装与崩溃排查使用，未创建新的失败 checkout。详细证据见 `artifacts/ios-release-21/`、其中的 `validation-summary.json` 和 [TestFlight 状态](../store/ios/testflight-status.json)。本轮没有安装或测试物理设备；组内可用不能代替 iPhone 上的键盘、安全区域、GPU、分享、小组件及反馈恢复验收。

## 2026-11-02 构建 20：Git tag 构建与内测协作

北京时间 18:02:04，**1.0.0 (20)** 已完成 Mac mini / Xcode 26.6 归档、App Store 签名导出、ASC 上传及既有内部组验证。Apple build UUID 为 `e148c47c-f58e-425f-b592-429844d45453`，最终读回 `VALID / IN_BETA_TESTING`。`Team (Expo)` 自动包含本构建，仍为 1 位既有测试员，测试说明匹配；未新增邀请、修改权限或提交审核。正式商店仍关联构建 12，状态为 `PREPARE_FOR_SUBMISSION / MANUAL`。

本轮实际来源为远端 `master` 中的提交 `b05c70e797b31fb977f77b73ab866ce09bb5fe46`，附注 tag `ios-v1.0.0-build.20`（tag 对象 `851a240cb299d7b3ad7f65cea4392962968240ec`，tree `ff5065c6aef7cfdcaa8d4e160989d5be7ffce290`）。Mac 直接获取该 tag 和 LFS 实体，在独立干净目录执行同一 tag 内的 runner；5327 个来源文件、2117 个 LFS 实体及阶段来源身份均核验一致。来源身份 SHA-256 为 `228d297036e20c5a32c0cc0d19aad41cca3577d41e2f89fe50af3f7f4a9b91a8`，没有以未提交工作区或旧快照代替该 tag。

随包业务内容包括此前合并的内置仪式、完成后永久解锁、内测目录、反馈队列和团队测试状态。发布处理期间没有修改场景、文化文案或来源；`5732a384` 至本轮 tag 的 `apps/`、`packages/`、根 package/依赖锁与 Ruby 锁均无业务差异，不据构建与哈希检查宣称文化事实重新认证。实际技术修复为 CocoaPods 路径校验和规范化、Release 原生依赖与 provider 预生成，以及在依赖切换后重放官方 dSYM 映射阶段；冻结后源码或脚本修复均进入新提交和新 tag，没有改写旧 tag。

本轮完整 `npm run verify` 通过，检查覆盖与 tag 相同的业务源码；冻结提交的发布工具测试为 96 项、94 通过、0 失败、2 项 Windows 平台跳过。跳过项包含的 Ruby 6 个用例和真实 Bash 失败即停检查已在 Mac 通过，4 项 dSYM 准备回归也在 Mac 通过。先执行不签名的 Release 构建和官方 dSYM 映射，再捕获原生输入；实际签名归档、导出与最终离线验证均保持 17796 项签名后原生输入不变，没有排除 provider、Pods 或 dSYM 源文件。主应用／小组件签名、Team、App Group、有效 profiles 与证书通过核验；包内 162 个 DOM 脚本、171 项离线资源和 477 张小组件图片哈希通过。临时签名钥匙串已锁定，搜索列表已恢复。

IPA 为 227,218,915 字节，SHA-256 `1f6b4cb3f29fc09441465b62e07f44e4eaca2912f86ab5f1387a0dfadafdf6af`，本机备份与 Mac 一致。本机 IPA 为 `artifacts/ios-release-20/blessing-20.ipa`；Mac IPA、archive/dSYM 位于 `/Users/heli/ios-builds/cyber-bless/releases/tag-ios-v1.0.0-build.20/source/artifacts/ios-release/20/`，archive 为 `Blessing-20.xcarchive`。北京时间 18:03:16，EAS iOS 计数由 18 同步为 20 并读回，写前四类活动云构建均为零。临时 Expo 会话使用备份恢复原状态，没有登出或撤销原会话。

构建 19 的两次失败仍属于提交 `a3649751`：含斜杠 tag 的 `%2F` 目录触发 Clang 缓存写入失败；另一 tag 已完成归档／导出，但严格原生输入比较拒绝后未上传。ASC 中构建 19 仅有导出产生的 `AWAITING_UPLOAD` 预留，未成为已上传构建。旧 tag 保持原对象与来源，失败证据和必要 IPA／archive／dSYM 单独保留，不将其冒充构建 20 或成功交付。

清理在同一 App 独占锁内完成：先核对失败 checkout 的 Git 身份和允许的 prebuild 差异，复制小型回执及必要产物，核对 IPA 及 archive/dSYM 的 SHA-256 后，再移除失败 checkout 与缓存。失败历史分别保留于 `/Users/heli/ios-builds/cyber-bless/history/failed-ios-slash-build19-a3649751` 与 `/Users/heli/ios-builds/cyber-bless/history/rejected-build19-a3649751`；验证日志／JSON 保留于同根 `history/release-validation-20261102`。验证副本、预热 DerivedData 和无签名验证 archive 已移除，构建 20 的原 checkout、IPA 和 archive/dSYM 保持不变。

详细回执和核查摘要见 `artifacts/ios-release-20/` 与 [TestFlight 状态](../store/ios/testflight-status.json)。本轮没有安装或测试物理设备；TestFlight 可用和组成员存在不构成真机验收。系统键盘、GPU 操作、分享、小组件及反馈网络恢复仍需在 iPhone 上验证。

## 2026-10-31 构建 18：柔和 3D 场景图标与透明纪念物图标

**1.0.0 (18)** 已完成 Mac mini / Xcode 26.6 归档、App Store 签名导出和 ASC 上传，现有内部组 `Team (Expo)` 已包含本构建。Apple build UUID 为 `9cca53be-b804-4b10-9482-e023b63bb7d7`，最终读回 `VALID / IN_BETA_TESTING`，组内 1 位既有成员，测试说明匹配。正式商店仍关联构建 12，状态保持 `PREPARE_FOR_SUBMISSION / MANUAL`。本轮没有提交审核、新增邀请或扩大测试范围。

源码为 HEAD `957dfba3df461b2ec70e417380f8b1bc21d958e1` 加冻结时工作区改动，含必要未跟踪源码。相比构建 17，增量为柔和 3D 场景图标、图标映射、收藏／奖励显示和透明底样式；场景动作、文化文案、来源和存档兼容未变。文化复核沿用 [近距离查看记录](research/2026-10-29-close-object-inspection.md)、[键盘布局记录](research/2026-10-31-wish-keyboard-layout.md) 及 [图标研究](research/2026-10-31-soft3d-scene-icons.md)，本轮抽核 18 张生产图，不据技术检查宣称全部文化事实重新认证。

冻结源包 2631 文件、1135 个 LFS 实体，SHA-256 `2250e7ebe8d4bcf9b321b1126c48eea0a1193c1130bec0ae506d83744a451ecb`；本机归档、Mac 解包及 prebuild 后业务源码均逐项核验。发布快照额外排除根目录 `.tmp/` 中的图像中间产物。Mac 复用锁定依赖及 DerivedData；空间回收仅删除构建 17 已保有 IPA 和 archive/dSYM 的重复导出与解包副本。主应用和小组件的版本、构建号、Team、App Group、证书、profiles 及签名通过验证；包内 162 个 DOM 脚本、171 项离线资源及 477 张小组件图片哈希通过。临时钥匙串已锁定、搜索列表已恢复。

IPA 222,296,805 字节，SHA-256 `10816f8073ab524ddbae23d913dba2e75bea974268c9dea216eed4f23da49264`，本机与 Mac 一致。本机备份 `artifacts/ios-release-18/blessing-18.ipa`；Mac archive/dSYM：`/Users/heli/cyber-bless-testflight-20261030/artifacts/ios-release/18/Blessing-18.xcarchive`。EAS 计数由 17 同步为 18 并读回，写前四类活动云构建均为零。

当前检查记录见 `artifacts/ios-release-18/validation/validation-summary.json`；依赖最初缺失，按未改变的锁文件恢复后重跑。构建 17 已记录的 152 项旧 fixture 失败未在此轮修复或重跑完整套件，不声称全量测试全绿。TestFlight 可用不等于本包已经真机安装或验收；GPU、系统键盘、分享及小组件仍需真机验证。上传、签名、资源和最终交付证据见 `artifacts/ios-release-18/`。

## 2026-10-31 构建 17：个人记录、语言选择与心愿键盘布局

北京时间 09:45:30，**1.0.0 (17)** 已完成 Mac mini / Xcode 26.6 归档、App Store 签名导出、ASC 上传及现有内部组验证。归档完成于 09:34:45，Apple 于 09:37:01 接收上传。源码为 HEAD `76f4a743541970ad950f82e13106f287a0e8958a` 加当前工作区改动，包含必要未跟踪源码；相比构建 16 的业务增量为小天地中的个人记录、语言选择弹窗及心愿键盘视口布局。冻结源包 2470 文件、978 个 LFS 实体，SHA-256 `6b46e0061499b0a7679dbf089053821f043e04c707c56b5ac545676fc7ed9cec`；本机归档、Mac 解包及 prebuild 后业务源码逐项校验。

实际 IPA 216,413,604 字节，SHA-256 `5050cbdabf81644c655c59685a69ff667d9f11fadf2aad270c3b328eedd0e7d6`，本机备份与 Mac 一致。主应用和小组件扩展的 bundle ID、版本、构建号、Team、App Group、有效分发证书、App Store profiles 与实际签名均已核验；包内原生 JS、162 个 DOM 脚本、14 项离线资源及 477 张小组件图片哈希检查通过。Mac 保留 archive/dSYM 与 DerivedData；签名钥匙串搜索列表已恢复，临时钥匙串已锁定。

Apple build UUID `4aed2014-b853-44a6-a2f0-8fb18b02820c` 已读回 `VALID / IN_BETA_TESTING`，现有内部组 `Team (Expo)` 已自动包含本构建，1 位既有成员，测试说明匹配。没有新增邀请、修改权限、手动关联组或提交外部／正式审核；正式商店仍关联构建 12（`PREPARE_FOR_SUBMISSION / MANUAL`）。09:46:02 将 EAS iOS 计数由 16 同步为 17 并读回，写前四类活动云构建均为 0。

完整 `mobile:verify`、八语言一致性与 21 份原生本地化检查、相关应用定向回归及场景／恢复测试通过。全量 `npm test` **没有全通过**：app 为 1267 项通过、43 项失败，均位于 `hourly-scene-lifecycle.test.ts`，旧 fixture 未经过现有拿近查看阶段便要求拖动 cue 或完成 checkpoint。已用实际包含查看阶段的场景及恢复测试交叉核对，未在本次发布中修改测试或业务实现。单独补跑场景全套另有 109 项失败，分布于 4 个同样绕过查看阶段的旧跨场景 fixture 文件；287 文件、10233 项通过。本次定向 18 文件、1363 项场景及恢复测试全部通过，应用定向 8 文件、558 项通过。合计当前检查 152 项失败，完整测试并未全绿。详细命令、计数、失败分析与日志见 `artifacts/ios-release-17/validation-summary.json`。

本轮文化影响复核覆盖当前 15 场、来源卡、README、八语提示和绑定：仅记录产品查看阶段，未新增文化事实，沿用已有逐来源读取记录，不提升旧来源访问状态。心愿布局为纯技术变更。核查记录见 [近距离查看研究](research/2026-10-29-close-object-inspection.md) 与 [键盘布局记录](research/2026-10-31-wish-keyboard-layout.md)。TestFlight 可测试不等于本包已安装或通过真机验收；系统键盘、GPU 交互、图片分享及小组件仍待 iPhone 验证。

本机 IPA：`artifacts/ios-release-17/blessing-17.ipa`；Mac archive：`/Users/heli/cyber-bless-testflight-20261030/artifacts/ios-release/17/Blessing-17.xcarchive`。回执及检查摘要保存在 `artifacts/ios-release-17/`，持久状态见 [TestFlight 状态](../store/ios/testflight-status.json)。

## 2026-10-30 构建 16：手机点阵背景与心愿分类

北京时间 23:20:58，新的 **1.0.0 (16)** 已完成 Mac mini / Xcode 26.6 归档、App Store 签名导出、ASC 上传及现有内部组验证。归档完成于 23:02:19，Apple 于 23:09:07 接收上传。源码为 HEAD `758a741297d78ec516aafae39319e914231eee54` 加冻结时工作区改动，包含手机与安全区点阵背景、心愿与祝福分类、心愿收藏筛选及此前近距离查看改动。冻结源包共 2,469 文件、978 个 LFS 实体，SHA-256 `b32c4b53acde8050449b1330f53791d6978e351a8796c1b6f7481cb0188ea953`；本机归档内容与 Mac 解包文件均逐项核验。

实际 IPA 为 216,412,447 字节，SHA-256 `944492f6210c4df61a0a10ca64a7948f838e558cf83770020e7d1ed594deed6d`。主应用和小组件扩展的版本、构建号 16、Team、App Group、有效分发证书、App Store profiles 与实际签名已核验。实际包内原生 JS、162 个 DOM 脚本、14 项离线资源及 477 张小组件封面通过检查；另外从实际 IPA 提取新增的三张原生点阵 PNG，与冻结源的字节数及 SHA-256 逐项一致。

Apple build UUID `c62673b0-0e82-4800-9eea-af0ce2cf3642` 已读回 `VALID / IN_BETA_TESTING`，现有内部组 `Team (Expo)` 已自动包含本构建，测试说明匹配。本轮未新增测试员、修改权限、手动关联组或提交外部 Beta Review、正式 App Review；正式商店仍关联构建 12（`PREPARE_FOR_SUBMISSION / MANUAL`）。组成员存在及可测试状态不等于构建 16 已完成真机安装或功能验收。

本轮通过 `mobile:verify`（含 8 项打包保护检查）、完整八语言与 21 份原生本地化检查、7 个文件共 261 项应用回归，以及 5 项发布辅助脚本检查。真机安全区背景、分类筛选、GPU 交互、分享和小组件仍待 TestFlight 验证。23:21:52 已将 EAS iOS 计数由 15 同步为 16 并读回，写前四类非终态云构建均为 0。

本轮建立固定的 `scripts/ios-release/` 参数化入口，按每轮配置串行同步、签名、构建和上传；复用该 App 构建副本的锁定依赖，保留 DerivedData 缓存。Expo prebuild 后已核验业务源文件；冻结后发布工具及其保护测试作了适配，覆盖测试说明就绪阶段，并处理 Xcode 导出预留的 `AWAITING_UPLOAD` 记录，前后工具哈希及依据见 `release-tool-adjustment.json`，不将发布工具变更表述为整个快照源码始终未变。已签名 IPA 保持上述哈希。Mac 保留归档及 dSYM，IPA 已备份本机 `artifacts/ios-release-16/blessing-16.ipa`。详细源码、构建、离线资源、背景图、上传、TestFlight 和计数回执见 `artifacts/ios-release-16/`；持久摘要见 [TestFlight 状态](../store/ios/testflight-status.json)。

## 2026-10-30 构建 15：近距离查看与场景交互更新

北京时间 20:30:23，新的 **1.0.0 (15)** 已完成 SSH → Mac mini → Xcode 26.6 归档、App Store 签名导出、上传及内部测试分发。实际归档完成于 19:57:59，Apple 于 20:00:18 接收上传。源码为 HEAD `a6fa6f9335a89f97d9121bfc1a33259b5ebd939a` 加冻结时工作区改动，包含近距离查看、场景操作与恢复路径更新，明确纳入三个尚未提交的近距离查看源码与验证文件。冻结源包共 2,456 文件、975 个 LFS 实体，SHA-256 `149396859e29654e61d257394b4f13ebf90099d990f0c097452b4799efa64141`；本机与 Mac 均已逐项核验。Expo prebuild 后仅 App package.json 的 ios/android 启动命令按预期改变，其余业务源文件哈希保持。

实际 IPA 为 216,409,033 字节，SHA-256 `4798f8d3a9660600dca0a59225d8318c44142e3328bbcbc5a3f9560741154487`。主应用与小组件扩展的身份、构建号 15、Team、App Group、有效分发证书、App Store profiles 与实际代码签名均已核验；包内原生 JS、162 个 DOM 脚本、14 项离线资源及 477 张小组件封面验证通过。Apple build UUID `cb351c03-d6a0-49f1-b2f0-b78d1dab33a8` 已读回 `VALID / IN_BETA_TESTING`，测试说明匹配。

原内部组 `Team (Expo)` 已自动包含构建 15，本轮只等待并读回自动分发关系，没有手动关联组、新增邀请或修改权限。既有一位测试员仍为直接成员，`INSTALLED` 是 App 层成员状态，不能作为构建 15 已真机安装或验收的证明。正式商店仍关联构建 12，保持 `PREPARE_FOR_SUBMISSION / MANUAL`；本轮没有提交正式 App Review、外部 Beta Review 或公开发布。

本次 `mobile:verify`、完整八语言一致性检查、21 份原生本地化文件检查、18 个测试文件共 1,363 项场景回归、8 项打包保护测试及 17 项发布辅助脚本保护测试通过。保护测试包括显式 Mac/Windows 绝对路径参数、固定源包与构建身份、禁止手动关联组和自动分发等待。这些检查覆盖代码回归、打包及资源一致性；iOS 真机近距离操作、GPU 交互、图片分享和小组件显示与刷新仍待 TestFlight 验证，没有据此宣称完成真机验收。

20:30:55 已将 EAS iOS 计数由 14 同步为 15 并重新读回；写前确认 `NEW / IN_QUEUE / IN_PROGRESS / PENDING_CANCEL` 四类非终态云构建均为 0。详细证据见本机忽略目录 `artifacts/ios-testflight-20261030/`，包括 `source-verification-mac.json`、`source-post-prebuild.json`、`build-report.json`、`offline-validation.json`、`upload-receipt.json`、`testflight-completion.json`、`counter-sync.json`、`validation-summary.json` 与 `release-result.json`。持久摘要见 [TestFlight 状态](../store/ios/testflight-status.json)。

## 2026-10-28 构建 14：最新场景、语言与图片分享

北京时间 20:42:12，新的 **1.0.0 (14)** 已完成 SSH → Mac mini → Xcode 26.6 归档、App Store 签名导出、上传及内部测试分发。源码为 HEAD `35847d57b51ce648515d63e09899fcc0d3aa52eb` 加冻结时工作区改动，包含最新场景、八语言与仪式图片分享代码，明确纳入 11 个尚未提交的分享功能文件。冻结源包共 2,441 文件、975 个 LFS 实体，SHA-256 `651600f13edae823745007c82c98b934d09037e93859746901623b2eea92d628`；本机与 Mac 均已逐项核验。原生生成后仅 App package.json 的 ios/android 启动命令按 Expo prebuild 预期改变，业务源文件哈希保持。

实际 IPA 为 216,382,271 字节，SHA-256 `ebf9d3e7af706d8fc56076d710c848753321615da27056d30326ece286dd0572`。主应用与小组件扩展的身份、构建号、Team、App Group、有效分发证书与实际代码签名已核验；包内原生 JS、162 个 DOM 脚本、14 项离线资源及 477 张小组件封面均验证通过。Apple 于北京时间 20:35:24 接收上传，最终 build UUID `07622e4b-b5c1-4f48-835a-538105bafab0` 已读回 `VALID / IN_BETA_TESTING`，测试说明匹配。

原内部组 `Team (Expo)` 开启自动分发，已自动包含构建 14。处理刚结束时手动关联 API 曾返回 422；已保留拒绝日志，没有重复发送，随后只读确认组关系自动生效，并无修改权限或新增邀请。后续运行应等待自动分发关系可读。[Apple 的内部测试说明](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/)支持组自动接收 Xcode 上传的构建。既有测试员仍为直接成员，`INSTALLED` 是 App 层成员状态，不能作为构建 14 已真机安装或验收的证明。正式商店仍关联构建 12，没有提交审核或公开发布。

本次 `mobile:verify`、完整八语言一致性检查、124 项定向回归及 8 项打包保护测试通过。原生本地化生成同步了新场景文案。测试覆盖模拟系统分享、jsdom、场景类型与离线包完整性；iOS 真机分享、GPU 交互、小组件显示与刷新仍由本轮 TestFlight 验证。20:43:23 已将 EAS iOS 计数 13 同步为 14 并读回，写前确认四类非终态云构建均为 0。

详细回执见本机忽略目录 `artifacts/ios-testflight-20261028/`，包括 `source-verification-mac.json`、`source-post-prebuild.json`、`prebuild-package-diff.json`、`build-report.json`、`offline-validation.json`、`upload-receipt.json`、`testflight-completion.json`、`counter-sync.json`、`validation-summary.json` 与 `release-result.json`。持久摘要见 [TestFlight 状态](../store/ios/testflight-status.json)。

## 2026-10-27 构建 13：3D 交互更新与内部测试

北京时间 17:11:51，新的 **1.0.0 (13)** 已完成 Mac mini 本地 Xcode 26.6 归档、App Store 签名导出、上传及 Apple 处理。源码为 `c2c449233402d949ac08f3054e7a6d2b4b070292`，包含 3D 首帧就绪后才接受交互、加载错误与重试、旧会话恢复至 3D 及共享场景布局更新。冻结归档包含 2,198 个文件，SHA-256 为 `bb19422e0ee91e9414f1ee360ca380a219a078fd3e68d956e5e5fc4941b3bfd9`，已在 Mac 逐项核对文件哈希。

实际 IPA 为 209,002,445 字节，SHA-256 为 `dbb33be173a211a5588420ab328c161212ce428ff0587a2d6384f4b75b5561f6`。主应用与小组件扩展的身份、构建号 13、App Group、App Store profiles、实际代码签名及分发证书有效期均已核验；原生 `main.jsbundle`、DOM 本地依赖、14 项离线资源和 465 张小组件封面与本次源码匹配。上传回执为 `UPLOAD_ACCEPTED`。

Apple build UUID 为 `89557e0a-2466-463e-8159-fedb0780e6fa`，已读回 `VALID / IN_BETA_TESTING` 并关联原内部组 `Team (Expo)`。构建 13 的测试说明已保存并读回；组内仍为 1 位既有直接成员，其测试员记录状态为 `INSTALLED`。该状态不作为本轮构建 13 已完成真机安装或 3D 验收的证明。本轮没有新增邀请、修改权限或提交审核，正式 App Store 版本仍关联构建 12。

`mobile:verify` 已通过。针对本次变更的现有交互回归测试另有 32 项通过、38 项按范围跳过，覆盖 3D 就绪门槛、失败重试、旧纸鹤检查点恢复与单次结算、木鱼至少十二次后的主动结束及恢复路径。这些是 jsdom／模拟控制器测试与包资源检查，不等同于真实 WebGL、iOS GPU 或真机 3D 验收。小组件本轮未修改，显示、刷新及点击行为仍待生产签名包真机验证；不将本轮打包成功视为先前显示问题已修复。

本机详细回执位于 `artifacts/ios-testflight-20261027/`：`source-verification-mac.json`、`build-report.json`、`certificate-validation.json`、`offline-validation.json`、`upload-receipt.json`、`testflight-completion.json`；相关测试日志为 `mobile-verify.log` 与 `interaction-tests.log`。不含个人资料的持久摘要仍见 [TestFlight 状态](../store/ios/testflight-status.json)。

EAS 远端 iOS 构建计数已由 12 同步为 13，写入后已重新读取确认，后续自动递增将从其后继续；同步前确认本项目没有排队或运行中的云构建。回执为 `artifacts/ios-testflight-20261027/counter-sync.json`。

## 2026-10-26 商店资料与真实原生截图更新

北京时间 22:27 已将简体中文介绍、关键词、推广文字、正式审核说明、Beta 审核说明及构建 12 的测试说明保存到本应用并逐项读回。正式版本已关联 `1.0.0 (12)`，仍为 `PREPARE_FOR_SUBMISSION / MANUAL`；没有提交正式审核、外部 Beta Review 或公开发布。审核联系人、公开支持与隐私 URL 保留。

截图来自冻结提交 `7cf95e9f31eea3463c4624ad5b00cc21493245e4` 的原生 Release 模拟器安装：iPhone 17 Pro（1206 × 2622）与 iPhone 17 Pro Max（1320 × 2868），Xcode 26.6、iOS 26.5。两台安装包的 `Info.plist` 均核对为 1.0.0、构建 12。各组按今日、心愿、风铃、完整纸鹤、小天地排列，使用虚构本地记录；没有拉伸、设备框或合成系统界面。完整来源和每图哈希见本机 `artifacts/store-refresh-20261026/manifest.json`。

原拟加入的真实系统小组件截图因验证失败撤下：扩展可注册并添加，但 Release 模拟器的预览与主屏持续白卡，系统报告 `CHSErrorDomain 1101`、空视图集合。没有确认唯一根因，也不能据此断言生产签名包必然故障或只是模拟器问题。公开介绍、推广和关键词暂不宣传小组件；内部测试与审核说明如实记录此情况，正常签名 IPA 仍需真机验证。木鱼在模拟器进入“轻量模式”的现象同样保留待查；本轮没有修改产品源码或声称已修复。

北京时间 22:46:19，十张新图全部 `COMPLETE` 后，已精确移除旧 40 张并核对两组各五张的顺序、字节数与 checksum；其余六个旧截图组为空。旧图原字节、ID、checksum 与顺序保存在本机 `artifacts/store-refresh-20261026/backup`。22:47:45 独立 Apple API 读取再次确认最终十图、构建 12 的 `VALID` 状态与正式关联，所有读取无错误；网页媒体管理也显示两组新图。

持久摘要为 [商店资料状态](../store/ios/materials-refresh-status.json) 和 [截图上传状态](../store/ios/screenshot-upload-state.json)。本机文案、执行、独立读取和控制台证明分别为 `artifacts/store-refresh-20261026/metadata-final-result.json`、`report.json`、`asc-audit.json`、`asc-updated.png`。截图复用流程见 [iPhone 截图说明](iphone-screenshots.md)。输入与替换保护共 19 项离线检查通过，包括此次修正的 POST 上传指令保存/恢复；最后一张曾停留在 Apple `UPLOAD_COMPLETE`，等其转为 `COMPLETE` 后才清理旧图，没有重复传输已提交的分段。

Mac 空间不足时，本项目旧构建 7–10 的八个 archive/export 目录已先流式保全到本机 `artifacts/store-refresh-20261026/mac-legacy-builds-7-10.tgz`，两端 SHA-256 均为 `a7519d3c4e1d6978c5d73816d55a672505dfe8b98a4b79890c8595e32915e8d0`，压缩包读取校验通过后才清理远端旧副本。另清理本任务可重建的 DerivedData、失败驱动临时目录及冻结工作目录的 node_modules，保留源码、lockfile、最新正式签名归档和 IPA。两台截图模拟器均已关闭。

本次资料核查时，开发者新协议仍待账号持有人接受，DSA 仍未完成，付费协议处于等待用户信息且银行/税务资料待补；地区许可与备案须按实际发行范围核实。构建 12 不含应用内购买，未推广或配置尚未完成资料的买断商品。本次没有签署协议或修改定价、地区、法律声明。

## 2026-10-26 Mac mini 本地构建与内部测试

北京时间 19:28 已完成 SSH → Mac mini → Xcode 26.6 归档／商店签名导出 → Apple 上传 → TestFlight 内部邀请。源码为当前提交 `7cf95e9f31eea3463c4624ad5b00cc21493245e4`，版本为 **1.0.0 (12)**。主应用 `com.helio.cyberbless` 与小组件 `com.helio.cyberbless.widgets` 均使用 Team `6PG2WW6L6N`，两者构建号、App Group、有效 App Store profiles 与实际代码签名已逐项核验。

Apple build UUID 为 `c0729860-3f40-4392-992e-d1c16d9f83c4`，已读回 `processingState=VALID`、`internalBuildState=IN_BETA_TESTING`；构建已关联内部组 `Team (Expo)`。用户指定的既有 Marketing 用户已获得本 App 访问权限，原角色与其他 App 权限保留；网页及官方 API 均确认内部组有 1 位测试员，状态为 `INVITED`。测试员邮箱仅保存在本机忽略的回执中。内部邀请经 App Store Connect 网页完成，公开 API 对既有外部 betaTester 记录返回 409，未重复该失败请求。

已运行 `npm run mobile:verify`：类型检查、Expo 依赖兼容检查、8 项基础测试及双端嵌入导出通过。另对实际签名 IPA 的原生 JS、DOM 本地依赖、14 项离线资源和 465 张小组件封面执行哈希核验。IPA 为 209,002,157 字节，SHA-256 为 `6d28a54ee5d0caae146a8e1a5abaf9f649f079faa32a84a2a241ac638b6afdf5`。这些检查覆盖构建与资源完整性；本次未执行该新包的真机安装验收。

EAS 远端 iOS 构建号已从 6 同步到 12，以便下次自动递增。Mac 构建目录为 `/Users/heli/world-blessing-testflight-20261026`；本机详细源码、签名、上传、离线核验及邀请回执位于忽略目录 `artifacts/ios-testflight-20261026/`。不含个人资料的持久状态见 [TestFlight 状态](../store/ios/testflight-status.json)，控制台入口为 [本应用 TestFlight](https://appstoreconnect.apple.com/apps/6821271597/testflight)。正式 App Review、外部 Beta Review 和公开发布均未执行。

下方 10 月 10–13 日内容为历史快照；最新内部测试构建与邀请状态以上述记录为准。

2026-10-13 19:30 更新：首发体验后买断已经授权，原生计费协调、验证、购买/恢复桥接与页面正在 `codex/mobile-paid-unlock` 托管工作目录实施，尚未合入主工作目录。已创建本应用非消耗型商品6822274692（com.helio.cyberbless.full_unlock），版本88375b0a-5ef9-4857-9fde-6d8664b0ce88及简体中文名称/描述已保存并读回；价格、销售范围和审核截图尚未填写。DSA已按授权填写联系资料，但仍待邮箱验证码；付费协议供审阅，未签署。最新实现和验证见 [mobile-paid-unlock.md](mobile-paid-unlock.md)，旧免费包不能作为买断验收包。没有新付费版本构建、上传或提审。

最新核查：2026-10-13 18:52（北京时间）。本应用名称、副标题、描述、关键词、类别、年龄问卷、审核联系人、免费定价、175地区选择、40张iPhone截图及Notion隐私/支持URL已保存。开发者确认两张UI图片可用于发行后，内容版权字段已实际保存为 USES_THIRD_PARTY_CONTENT，并通过独立读取确认；完整声明见 [内容版权](../store/ios/content-rights.zh-Hans.md)，可重复执行 `npm run mobile:store:content-rights`，保存回执为 store/ios/content-rights-status.json。

用户恢复页面访问并确认Apple最终法律承诺后，已实际点击App Privacy最终“发布”。点击响应曾超时，未重复点击；恢复浏览器绑定并重新加载后，页面明确显示“3 分钟前由力 何发布”，内容为“未收集数据”，政策URL为本应用Notion公开页。已发布证据为 artifacts/store-evidence/app-privacy-published-20261013.jpg，安全状态记录为 store/ios/compliance-status.json；UI只显示相对时间，没有编造精确发布时刻。URL保存脚本的回执现明确使用ByThisRun字段，避免后续重填URL时误报隐私问卷未发布。

开发者已确认首发加入“体验后买断”，此前纯个人爱好、无商业化目的的DSA判断已更新，现按经营者方向准备。开发者已明确授权将Apple账号现有邮寄地址、此前提供的审核电话及共用邮箱用于欧盟公开展示。已填写并进入Apple邮箱验证码页面，验证码已发送，仍待用户完成邮箱/电话验证及后续证明；尚未宣称DSA完成。仅向Apple授权表单输入联系资料，不把地址/电话写入仓库或Notion。账号商务页免费App协议有效，付费App协议仍为“新”，没有签署该协议或输入银行、税务资料。

当前线上商店资料与旧生产包仍为免费、无内购；首发加入永久买断已经确认，隔离工作目录正在实施，免费体验门槛和基础价格仍待用户选择。永久解锁对应非消耗型IAP，需要购买、恢复购买、原生沙盒测试和正确的审核资料；限时试用须另按Apple 3.1.1准备，不把普通计时器当作已符合规则。App Privacy已发布与正式App Review未提交是两个独立状态。依据见[内购类型](https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/in-app-purchase-types/)、[审核规则3.1.1](https://developer.apple.com/app-store/review/guidelines/)。

正式版本仍为PREPARE_FOR_SUBMISSION、MANUAL，正式reviewSubmissions为空，版本尚未关联构建；Apple只有旧1.0.0(4)。最新代码、截图与生产包的一致性仍须完成验证及新构建。各地区的适用性与办理路径另见 [地区要求](store-region-requirements.md)；当前175地区选择未因此修改。下方逐时段记录属于历史核查，不应把较早的空字段结果当作最新状态。

记录日期：2026-10-10，以下时间均为北京时间（UTC+8）。已配置并验证；四种构建完成；iOS 上传完成且 Apple 处理成功；**外部 TestFlight 审核未提交、正式 App Review 未提交、Google Play 未上传、未公开上架**。iOS 已保存手动发布，Android 仅授权推进 internal。

## 2026-10-13 提审材料复核

14:38 通过本应用的 App Store Connect 官方 API 重新核查：1.0.0 仍为 PREPARE_FOR_SUBMISSION、MANUAL；正式 reviewSubmissions 为空。名称、副标题、描述、关键词、生活分类、年龄问卷已经保存；八个 iPhone 截图组各五张，40项全部 COMPLETE。本次只读核查，没有上传、关联构建或提交审核。

| 项目 | 本次核查结果与剩余材料 |
| --- | --- |
| 审核联系人 | 姓、名、邮箱、电话四项均为空；须提供本应用真实联系人与国际格式电话 |
| 隐私与支持 | privacyPolicyUrl、supportUrl 均为空；需要公开支持/反馈邮箱和可匿名访问的两个页面。现有站点配置仍为 private；本次匿名访问 /privacy/、/support/ 返回403/Cloudflare，不能确认审核员能访问 |
| 版权与内容权利 | copyright、contentRightsDeclaration 均为空；须确认发行主体及 assets/reference-ui/wishes.png、rituals.png 的商业发行权 |
| 正式构建 | 版本未关联 build；Apple 只存在 1.0.0(4)，processingState=VALID，最低iOS16.4。该包不含最近新增场景、小组件和法务补充；需以最终发布内容重新验证、构建、上传并关联，截图和审核步骤同时更新 |
| 审核说明 | 现有备注仍含“不存在服务器账号、用户分享或云同步”，与主动系统分享功能不一致；本地修正版已准备，联系人补齐后保存，并按最终页面重新核对操作步骤 |
| App Privacy 发布 | 10月10日核查为“未收集数据”草稿；本次浏览器桥接连接失败，未重新确认最终发布状态。必须基于最终包重新审计并确认发布，不能把保存草稿当作发布 |
| 价格、供应地区、地区声明与协议 | 本次价格明细/availability API 返回404，无法据此认定已配置或缺失；浏览器尚不可用。需要确认免费或具体定价、首发地区；在控制台核实适用的DSA、地区资质和当前协议提示 |
| 外部 TestFlight | Beta Review 联系人同样四项为空；betaAppLocalizations为空，没有反馈邮箱资料；build4 没有 Beta Review submission。外部测试资料和正式 App Review 分别完成，不把其中一个提交当作另一个 |

Apple要求先提供必填资料、选择正确构建，然后“添加以供审核”并继续“提交以供审核”，见[正式提交步骤](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app)。隐私政策URL对所有App必填，隐私答案保存后还需发布，见[App Privacy](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy/)。DSA经营者身份需按账号/应用真实情况核查，不能由是否免费推断，见[Apple地区合规说明](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/)。

安全核查摘要保存在 artifacts/mobile-verification/review-readiness-20261013.json，仅记录联系人字段是否存在，不保存联系人值或凭据。当前尚没有正式提交ID、审核结果或公开上架记录；保留手动发布。

## 2026-10-13 复用 ThumbNote 的发行信息

用户明确授权“看看thumbnote中的信息是怎么填写的，照搬就行了”。通过同一Apple Team的官方API核对 ThumbNote（Apple ID6758052904，com.thumbrain.thumbnotes）真实商店记录；参考源码只读，未修改参考App或其商店记录。该记录当前版本1.0为REJECTED，不应把它当作已经完成审核的模板。

14:51 实际保存到一日一念自己的记录（Apple ID6821271597，com.helio.cyberbless），14:52再次读回验证：

| 复用项 | 已保存并验证的本应用值 |
| --- | --- |
| 版权发行信息 | Copyright (c) 2026 He Li |
| 定价 | 免费；美国为基础地区，175个地区的实际价格均为0 |
| 供应地区选择 | 与参考一致，175个地区选中；availableInNewTerritories=true |
| 正式发布方式 | MANUAL保持不变，版本仍PREPARE_FOR_SUBMISSION；未提交审核、未公开上架 |

本应用配置摘要与地区列表保存在 store/ios/release-settings.json。它记录本应用身份和已核实的发行设置，reference中的ThumbNote身份仅用于来源记录，不供本应用构建或上传绑定。API客户端增加了Apple当前正式使用的/v2/路径支持，地区读取和保存使用/v2/appAvailabilities；其余/v1/流程保持兼容。

ThumbNote的正式审核联系人四项、Beta审核联系人四项都为空，betaAppLocalizations也为空；没有可复制的审核电话或反馈邮箱。已集中请求本应用联系人姓名、邮箱、国际格式电话和可公开的支持/反馈邮箱；不能把Expo提交配置里的Apple登录邮箱直接当作公开支持邮箱。

参考App的支持和隐私URL均为ThumbNotes的Notion页面。此次页面正文未能读取，未确认其适用于一日一念，因此没有覆盖本应用自己的支持/隐私URL和披露；原已准备的本应用页面仍待补邮箱并完成公开访问核验。参考声明DOES_NOT_USE_THIRD_PARTY_CONTENT也未复制：本应用两张UI参考图的商业发行事实须独立核对。

地区选中只表示分发意向，不表示已获当地销售资格。源App及一日一念的德国等欧盟地区均返回TRADER_STATUS_NOT_PROVIDED，地区经营者资料仍待补齐；中国大陆、越南等适用资质也未由本次复制确认。正式App Review及外部TestFlight均未提交。

执行与独立读回摘要为 artifacts/mobile-verification/thumbnote-publisher-applied.json、thumbnote-publisher-readback.json。此前14:38核查中“版权、价格、地区待定”的部分已由本节更新；联系人、隐私发布、产品素材权利、最终新构建及资料一致性仍未完成。

## 2026-10-13 联系人与 Notion 页面准备

用户确认正式审核与公开支持/反馈共用 heliosthu@163.com，并提供 He Li 的国际格式审核电话。15:21已实际保存并读回核对本应用的正式 App Review 联系人、Beta Review 联系人、两处审核说明和中文 TestFlight 反馈邮箱；联系人姓名为He Li，电话仅提交给Apple，不保存在仓库、页面或状态摘要中。中文betaAppLocalization ID为00abd1ab-e16a-411e-a47a-b5d04ca9d217。

此前联系人空值导致无法保存审核备注的问题已解除。新说明按当前源码的今日场景、心愿加号、小天地、我的隐私/支持入口编写，删除了“不存在用户分享”的错误披露；它面向待构建的新版本，不能把旧build4当作已经包含新流程和小组件的包。没有提交App Review、Beta Review或邀请测试者。

公开邮箱已加入 packages/app/src/legal-content.ts；生效日期改为2026-10-13。App内离线隐私/支持、已有静态站点生成文件以及Notion待创建页面使用同一正文。隐私补充桌面小组件仅使用本机缓存、不展示心愿全文的说明，支持步骤与当前今日场景入口一致。

两份Notion正文为 store/notion/privacy.zh-Hans.md、support.zh-Hans.md；来源可通过 `npm run mobile:legal:notion` 重建。store/notion/pages.json记录本应用身份及创建/公开访问状态；Notion尚未安装连接，pageId和publicUrl均为空，不能声称页面已创建或把本地文件当作商店URL。已请求用户安装并连接Notion、授权存放页面的工作区；连接后先检查同名页面避免重复，再创建、核验正文和匿名访问，最后填本应用privacyPolicyUrl、supportUrl及TestFlight隐私URL。

更新联系人使用 `npm run mobile:store:contact`，由标准输入接收一行JSON（contactFirstName、contactLastName、contactEmail、contactPhone）。避免把电话写入已跟踪文件、公开文档或CI日志；脚本拒绝缺失字段/无效国际电话，对Windows输入BOM和格式错误做处理，错误信息不输出联系人原文。此次读取确认与状态摘要为 artifacts/mobile-verification/app-store-contact-status.json，只保存ID和字段完成状态。

15:23本地检查确认两份页面和静态HTML含公开邮箱、无审核电话或发布准备占位；无效联系人输入不会打印原文，Windows双BOM输入可进入字段校验。检查结果为 artifacts/mobile-verification/contact-and-legal-checks.json。首次Web构建与移动类型检查因另一会话正在编写的bai-indigo-cloth场景缺少返回值而失败；该会话随后补全代码，复查 `npm run build`、`npm run typecheck -w @wbr/mobile` 均通过，本轮未修改该场景。最终完整发布验证仍需在新功能和页面地址落实后执行。

Notion公开页面创建完成后需确认公开发布状态和实际对外URL，匿名访问应能看到正确正文和联系邮箱；工作区内编辑链接不能代替公开链接。当前官方发布入口见[Notion公开页面说明](https://www.notion.com/help/public-pages-and-web-publishing)。本次结束前再次查询连接状态仍为未安装，未创建远程Notion页面，商店两个URL仍待填入。

## 2026-10-13 Notion 公开发布与商店 URL 保存完成

用户完成Notion插件连接，并在Codex内置浏览器登录Chelio Helio的工作空间后，已实际创建、公开发布两份本应用页面。Notion页ID分别为隐私3f8b5fdf-16fd-8107-82ff-cfc4590d8b42、支持3f8b5fdf-16fd-8140-83a1-d4d5db26c704，未覆盖ThumbNotes旧页面。完整正文及已确认的公开邮箱均读回核对；生效日期显示为固定2026-10-13，审核电话未进入页面。没有发邀请或扩大工作区成员权限。

| 用途 | 已发布并保存的公开链接 |
| --- | --- |
| App Store 隐私政策 | https://alive-resonance-9ba.notion.site/3f8b5fdf16fd810782ffcfc4590d8b42 |
| App Store 技术支持 | https://alive-resonance-9ba.notion.site/3f8b5fdf16fd814083a1d4d5db26c704 |
| TestFlight 隐私政策 | 与本应用上述隐私链接一致 |

Notion发布面板显示公开域名/页面路径、“取消发布”和“查看网站”；公开Site查看器显示完整正文和邮箱，没有登录拦截。两个URL的不带Cookie HTTP请求均返回200；HTTP响应为Notion前端壳，实际正文由公开Site浏览器页面核验。web文本抓取工具未能读取Notion页面，没有将该工具失败误判为页面私有，也没有宣称完成独立无Cookie浏览器会话的测试。

16:48:28（北京时间，2026-10-13T08:48:28.454Z）通过本应用Apple API实际保存并逐项读回验证：appInfoLocalization 7c6b226e-457e-4aab-8b9c-3a043c590412的privacyPolicyUrl、versionLocalization b2c0e7de-2fdd-40e3-b1f2-dfa5adb96f2e的supportUrl、betaAppLocalization 00abd1ab-e16a-411e-a47a-b5d04ca9d217的privacyPolicyUrl。目标App仍为6821271597、com.helio.cyberbless，版本1.0.0；没有关联或替换构建、发布App Privacy答案、提交App Review或Beta Review。

页面身份、公开状态及URL保存在store/notion/pages.json；Apple实际保存摘要为store/notion/app-store-link-status.json。重复保存同一已核验的链接使用 `npm run mobile:store:legal`，脚本先检查本应用身份、页面ID、公开访问和正文核验标记，然后只更新这三个URL字段，不触发审核或上架。公开截图保存在 artifacts/store-evidence/notion-privacy-public-20261013.jpg、notion-support-public-20261013.jpg。

此前“Notion未连接、页面未创建、URL待填写”的记录已由本节更新为完成。正式提审仍需完成最终新构建与截图一致性、App Privacy答案最终发布、素材权利和适用地区资格核对。iOS仍保留手动公开发布。

2026-10-11 已整合 origin/master 的 588e30a，包含 PR #20 的三入口场景、PR #21 的今日日常集合／心愿祈愿容器选择，以及 PR #22 的今日主仪式／已收藏三选一祈愿。移动发布修改已保留，包括新场景参数和离线法务入口。本记录下面的 iOS4／Android3 安装包均在这些产品改动之前生成，尚未包含 #20、#21、#22；后续需重新构建安装包，并同步更新截图和审核说明。源码合并与生产导出不会更新现有 TestFlight 或 Android 安装包。

2026-10-11 合并后的 `npm run verify` 和 `npm run mobile:archive:verify` 均通过：业务测试、Web 构建、移动类型和官方依赖检查、iOS／Android 原生与 DOM 生产导出，以及实际 EAS 上传归档在干净目录中的安装和双平台导出。两个平台各验证 9 项离线资源、共 10,898,848 字节的长度和哈希；未进行新一轮 EAS 云构建或商店提交。此次本地日志分别为 artifacts/git-merged-verify-20261011.log 和 artifacts/git-merged-archive-20261011.log。

## 实际构建、上传和 Apple 状态

| 用途 | 版本/构建号 | EAS build ID | 完成时间/结果 |
| --- | --- | --- | --- |
| iOS 商店 IPA | 1.0.0 (4) | [c62983e4-f64e-420d-8175-a7f36f029c6d](https://expo.dev/accounts/cheblito/projects/cyber-bless/builds/c62983e4-f64e-420d-8175-a7f36f029c6d) | 15:56:49 FINISHED |
| iOS Ad Hoc IPA | 1.0.0 (4) | [684115fb-db82-4b08-9da9-8f9c47d3b3f4](https://expo.dev/accounts/cheblito/projects/cyber-bless/builds/684115fb-db82-4b08-9da9-8f9c47d3b3f4) | 16:09:51 FINISHED |
| Android production AAB | 1.0.0 (3) | [e48070df-7315-47c1-b014-fc07cf76fb4d](https://expo.dev/accounts/cheblito/projects/cyber-bless/builds/e48070df-7315-47c1-b014-fc07cf76fb4d) | 16:13:23 FINISHED |
| Android preview APK | 1.0.0 (3) | [19fdef42-3a5f-4103-875a-9bc96891d51a](https://expo.dev/accounts/cheblito/projects/cyber-bless/builds/19fdef42-3a5f-4103-875a-9bc96891d51a) | 16:18:16 FINISHED |

iOS EAS submission [5cd5aac3-1748-48e9-8ec4-63b140ccd0c9](https://expo.dev/accounts/cheblito/projects/cyber-bless/submissions/5cd5aac3-1748-48e9-8ec4-63b140ccd0c9) 于15:57:02 FINISHED，明确关联生产 build c62983e4。Apple 上传时间15:57:44；16:20官方API核查 processingState=VALID、版本1.0.0、构建4、com.helio.cyberbless、非豁免加密=false。Apple build UUID 是 `5f5a12fb-7cb7-4256-a20f-228b85ba1c40`，最低iOS16.4。内部状态 READY_FOR_BETA_TESTING，外部 READY_FOR_BETA_SUBMISSION。不要重复上传此包。

App Store 草稿 version ID `84ab28c1-b40b-4d0c-ade2-d3e02d2eaf62`，状态 PREPARE_FOR_SUBMISSION，releaseType=MANUAL。本轮未点击最终正式提交，没有正式 review submission ID、时间或审核结果。EAS submission ID 只代表上传，不代表 App Review。

历史失败：iOS build3 [789e6a31-fcdb-4885-8663-a999e13850ff](https://expo.dev/accounts/cheblito/projects/cyber-bless/builds/789e6a31-fcdb-4885-8663-a999e13850ff) 在15:49:23因Sharp安装失败；其submission `3a824bec-2205-44ea-a248-767c211376d3` 为 CANCELED。构建1/2在签名准备阶段消耗远程号，没有云构建任务。修复后成功构建4，不回退号。Android旧APK1、AAB2已被移除悬浮窗权限后的版本3取代，均未上传Play。第一次过大源码归档在云构建创建前中断，build:list确认当时无任务。

本地包与哈希：

| 文件（artifacts/packages） | 字节 | SHA-256 |
| --- | --- | --- |
| cyber-bless-4.ipa | 20,178,252 | 9117053345dc98d529f7519ed47f8953b2646aab467b892f94f2f2a015315741 |
| cyber-bless-preview-4.ipa | 18,427,084 | ff081f8ba6a3498025d2117297e3de8a8f956c7a269f8850ec5463c38e7a3bc9 |
| cyber-bless-3.aab | 59,414,522 | a64a12f398773a99d7f7141f4a4667bc7d3cb572210b35dc4a9be37a851e73fa |
| cyber-bless-preview-3.apk | 81,741,457 | a490ed5da77d2b945d26cb1f72b4e778c8cf6daa0124524ae77102fecadba6c4 |

签名凭据、最低系统、配置和重复运行命令见 [mobile-app.md](mobile-app.md)。不把IPA下载地址当作TestFlight安装链接；商店签名IPA也不供普通iPhone直接安装。

## iOS 资料与审核摘要

[本应用商店草稿](https://appstoreconnect.apple.com/apps/6821271597/distribution/ios/version/inflight) 的身份：一日一念，中文主语言，1.0.0，SKU cyber-bless-ios，Apple ID6821271597，Team6PG2WW6L6N。Developer会员已核查有效至2027-04-08，最新Developer协议于2026-10-10已接受，未发现当前协议待处理提示。本轮没有代替用户接受协议、付款或复制其他应用的私密联系人。

| 资料 | 当前结果 |
| --- | --- |
| 名称/副标题 | 一日一念 / 心愿记录与轻松日常仪式，已保存 |
| 分类 | 生活（LIFESTYLE），已保存 |
| 描述/关键词/推广文本 | store/ios/zh-Hans.json，已保存到本应用草稿 |
| 截图 | 2026-10-13 补齐八个 iPhone 组，每组五张、共40张无alpha PNG；全部官方API处理COMPLETE，重复运行验证无重复资源；详见 iphone-screenshots.md |
| 年龄问卷 | store/ios/age-rating.json，已保存；因含日常放松/自我照顾主题，healthOrWellnessTopics=true；没有医疗建议、赌注、广告、聊天或公开UGC |
| 商店当前分级 | UI显示9+（172个地区）、越南12+，韩国全部；低于OS26的旧分级全球4+（区域有例外）。API旧字段FOUR_PLUS不能代替当前UI的9+ |
| 登录 | 不需要，已选；无需审核账号 |
| 审核步骤 | 修正版已在JSON中准备；Apple要求联系人齐全才能保存更新，暂未保存修正版 |
| 审核联系人/版权主体 | 尚未获得本应用事实，未填写 |
| App Privacy | 已保存“未收集数据”草稿；隐私URL和最终发布待完成 |
| 内容版权声明 | 待确认两张UI图商业发行权后填写；未虚构全部原创或许可证 |
| 价格/供应地区/相关资质 | 待确认；建议免费，未直接启用中国大陆/越南或推断DSA经营者身份 |
| 正式构建关联 | 尚未关联，待最终法务内容重建、处理和完整摘要核对后选择对应Apple build |
| 发布方式 | MANUAL已保存；不自动公开发布 |

原五张截图来自本项目生产Web界面的Chrome浏览器移动视口，使用CDP截图生成实际像素，包含今日、心愿、木鱼交互、小天地、离线隐私页。示例心愿为测试文字，没有真机或模拟器状态栏。未使用Historia截图，也没有拼接或假设备框。源文件保存在 store/screenshots/ios/zh-Hans。原API截图集ID `c57bd4cf-09fa-40f0-81c8-55c596eac4cc`、类型APP_IPHONE_61的五项及原资源ID保持不变。

2026-10-13 新增其余七个 iPhone API 组各五张，共新增35张，总计八组40张；全部达到COMPLETE。新增素材来自2026-10-10生产源码归档的实际Web页面，在Edge中按不同视口重新截取；已检查图片格式、长度、哈希及缩略总览。追加的是同一旧版页面系列，当前新场景/小组件功能仍需与最终新构建同步更新后再提审。规格、像素和来源清单为store/ios/screenshot-sizes.json、store/screenshots/ios-sizes-manifest.json，八组Apple资源ID与状态保存在store/ios/screenshot-upload-state.json；[捕获和重复上传说明](iphone-screenshots.md)记录了具体尺寸、边界和命令。Apple当前Dynamic Island medium接受1206×2622，见[官方规格](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)。Duo暂不在当前API类型中，未上传尺寸不匹配的图片；后续真机安全区验收后可按实际发布版本更新截图。

审核操作：冷启动 → 今日/许个愿 → 输入保存 → 木鱼轻敲12次 → 收藏 → 心愿/小天地查记录 → 退出重开 → 我的隐私与帮助。仪式是娱乐、创意与日常放松，不承诺实现愿望、宗教效力或健康改善。仪式文字可以由用户主动系统分享或复制；没有开发者分享服务器。当前商店已有旧备注含“不存在用户分享”的不准确句子，修正版已准备，必须在正式提审前替换；联系人为空时API和网页保存均被必填校验拒绝。

首次正式提审的剩余动作：填本应用联系人与版权/内容声明，确认价格与地区和必要资质；公开支持/隐私页并匿名核验，填URL，发布隐私答案；完成最终法务内容的下一生产构建、上传和处理，关联对应Apple build；展示完整最终摘要，核对后“添加以供审核”，继续最终“提交以供审核”。必须确认 App Review 的 Waiting for Review/In Review 等实际状态并保存正式submission ID、时间和截图。当前并未达到这个阶段，不把TestFlight提交代替它。

若补充App内联系方式、修改法务文字或其他产品代码，需要先验证并重建下一生产构建号，再上传、处理和关联该新构建。当前工作区新增了分享隐私说明；已上传4与已构建Android3的原文尚未包含该补充。最终提审必须核对所选包与最终法务资料，不能只凭“最新上传”选择旧包。

## TestFlight 与 iPhone 安装

[本应用TestFlight](https://appstoreconnect.apple.com/teams/35eae2d8-e82b-42cb-b481-f0b20d0fb72f/apps/6821271597/testflight) 已建立：

| 组 | ID | 构建/测试者/链接 |
| --- | --- | --- |
| Team (Expo)，内部 | f6096459-cc7f-421b-ad5c-b6cc1fbf8683 | 已关联Apple build4；0测试者 |
| 一日一念 External，外部 | e70946c3-b95d-4ba6-a9d9-c223e1c706ed | 未关联外部可测构建；0测试者；publicLinkEnabled=false，无链接 |

构建4中文“测试内容”已保存，betaBuildLocalization ID `af7c5c8d-42f6-4a98-a6a6-60c9d16e5b86`。反馈邮箱、Beta Review联系人和隐私URL仍缺，因此首次外部Beta审核未提交。没有邀请团队，也没有开启公开邀请。

自己测试：在iPhone安装Apple官方TestFlight；使用获本应用访问权限的App Store Connect用户，把本人加入内部组后，用邀请邮件/兑换入口在TestFlight接受并安装1.0.0(4)。内部组成员须具备适用的App Store Connect角色和本应用访问权限，不要求注册UDID。当前0测试者，所以仅有包上传成功，尚无本人安装邀请。

团队测试：用户先提供授权邀请的邮箱名单；外部组在必填信息齐全后提交首次Beta App Review，等待批准，再发邀请或明确授权后开启公开链接。测试者用TestFlight接受、安装、通过TestFlight发送反馈。外部测试者不必成为App Store Connect用户，也不要求注册UDID。TestFlight构建最长90天有效，本轮Apple记录到期2027-01-08北京时间约15:57。

iOS内部Ad Hoc安装是另一条路径：[preview构建页](https://expo.dev/accounts/cheblito/projects/cyber-bless/builds/684115fb-db82-4b08-9da9-8f9c47d3b3f4)。当前profile只有一个既有注册设备。新增iPhone先在本项目目录运行EAS device:create，让设备持有人按登记链接安装描述文件提交UDID；通过本Team注册后重建preview或针对指定preview执行build:resign。EAS安装页面只对profile包含的设备有效；达到Apple年度设备注册限制后不能靠公开链接绕过。商店/TestFlight包不受Ad Hoc设备列表限制。

## 支持/隐私页面与数据审计

共享离线文本已进入App。“我的 → 隐私说明/使用帮助”可离线阅读。公开页面源由 `npm run mobile:legal:prepare` 重建，不需要Web SDK或分析脚本。Sites项目、部署ID及来源commit保存在 store/support-site.json；生成目录sites/cyber-bless-support是本应用独立Sites源码checkout，排除根Git和EAS归档。页面源逻辑和共享文本在根项目中保存，可在新checkout重建并沿用原Sites项目，不能重复创建新站点身份。

私有审阅部署于16:01:15完成，项目 `appgprj_6ac9ef2b05948191ac9ad8cb7bf4c9d5`，deployment `appgdep_6ac9f0bd26c88191937290cb7080078a`：[审阅站点](https://cyber-bless-support.syrupyfern16.chatgpt.site)。这不是匿名可访问的商店合规URL。拟定公开路径为 /privacy/ 和 /support/，待公开邮箱确认并更新部署/公开访问后再填写商店。发布准备时必须检查匿名HTTP200和实际正文，不能仅看Sites私有部署成功。

| 审计项 | 当前1.0.0构建事实与披露 |
| --- | --- |
| 账号/登录/云同步 | 无；记录仅本机，不上传开发者服务器 |
| 权限 | Android INTERNET、VIBRATE及自身广播权限；无危险权限。iOS无相机、麦克风、定位请求 |
| 分析/广告/崩溃/支付 | 无相应SDK、跟踪、订阅或IAP；构建工具遥测不属于App运行时SDK |
| 网络 | 当前未配置在线目录/manifest；基础资源随包。以后启用内容服务须核对IP/日志保存及第三方收集 |
| 用户分享 | 主动调用系统分享/复制文本；接收服务由用户选择，无开发者分享服务器 |
| 支持/TestFlight/系统备份 | 用户主动反馈及平台系统行为按平台政策处理；不得把开发者主动加入的SDK收集当作平台例外 |
| iOS Privacy Manifest | 实际IPA包含九份manifest；数据收集列表为空，tracking=false；聚合required API理由为UserDefaults CA92.1、文件时间戳C617.1、启动时间35F9.1 |
| 加密 | 无自定义业务加密；实际用途为系统HTTPS和资源SHA-256完整性，不以哈希当作加密。Apple处理确认usesNonExemptEncryption=false |
| 版权 | 字体两份OFL随包；模型本项目制作；两张用户UI图片发行权需确认 |

当前App Privacy无收集答案已保存但未最终发布。Android Data safety草稿同样基于当前无服务端收集/分享，必须在Play记录建立后核对实际问卷并保存；目前不能声称Play已填写。以后增加账号、线上日志、分析、广告、诊断或支付时必须重新审计和披露。

## Google Play 独立核查与 Android 安装

[当前Play Developer控制台](https://play.google.com/console/u/0/developers/9079668922252340806/app-list) 为个人账号。开发者记录存在，但身份文件验证未完成；电话验证依赖身份批准，“创建应用”禁用。付款状态与设备验证完成状态未获得独立确认。没有本应用Play记录、Play App Signing设置、有效的应用发布服务账号或internal测试链接；没有尝试上传到错误应用。

17:02通过EAS官方SDK按本项目ID和包名读取远程凭据，确认Android keystore存在、默认构建凭据属于本应用，googleServiceAccountKeyForSubmissions为空；未读取或输出私钥到文件。安全摘要保存在artifacts/mobile-verification/android-credentials-status.json。

用户必须在该控制台完成其要求的身份文件、电话、必要的实体Android设备验证及任何付款/协议提示。身份文件、OTP、付款与协议由用户本人处理。解锁后创建本应用：一日一念，应用，默认中文，包名com.helio.cyberbless；进入App Integrity核对Play App Signing，保留本轮EAS上传密钥。不要选择Historia的商店记录。

按[Expo当前EAS Submit Android官方流程](https://docs.expo.dev/submit/android/)在Google Cloud启用Android Developer API，并为本应用配置Google服务账号。Play用户/权限只授予该服务账号本应用所需测试轨道发布权限与必要查看权限，避免全局Admin或无关应用访问。通过 `npm exec -w @wbr/mobile -- eas credentials -p android` 的EAS Submit凭据入口上传JSON到EAS远程，不提交JSON到Git。当前官方流程可用EAS Submit完成首次上传；若本账号/应用实际返回必须控制台处理的错误，再根据错误安排手动步骤，不采用“首次必然手动”的旧结论。

凭据就绪后只上传已完成的AAB3：`npm run mobile:eas:submit:android -- e48070df-7315-47c1-b014-fc07cf76fb4d`。本轮没有执行该上传，因为账号尚无法创建应用。核对实际versionCode3、包名、internal轨道、release状态及可加入测试入口。后续新版本使用mobile:eas:android:internal构建并自动提交，production公开轨道必须另获明确授权。

商店中文名称、简介、说明、图标与手机截图保存在 `store/android` 和 `store/screenshots/android`。旧版 Google Play 置顶图已移除，发布前需另行准备。隐私、无广告、无登录的应用访问说明与 Data safety 依据本审计填写。内容分级需要在控制台完成真实问卷，不能将 Apple 9+ 直接当作 IARC 结果。目标受众与地区需用户确认，未宣称儿童专用。闭测和生产访问也未申请。

新个人账号的后续公开生产访问通常要求至少12位测试者连续加入封闭测试14天，并通过生产访问申请；以当前账号实际控制台要求为准，[Google官方说明](https://support.google.com/googleplay/android-developer/answer/14151465)。internal测试不替代此闭测要求，本轮范围止于internal。

现在安装APK：在Android设备打开[APK preview构建页](https://expo.dev/accounts/cheblito/projects/cyber-bless/builds/19fdef42-3a5f-4103-875a-9bc96891d51a)，下载APK，为该下载来源临时允许安装未知应用，核对一日一念后安装；安装后可关闭该来源许可。最低Android7.0。AAB不能直接点击安装。Play就绪后：把用户授权的Google邮箱加入internal测试者列表，测试者用该账号访问真实加入测试链接，接受测试并通过Play安装。当前没有链接或邀请，不能凭包名猜测测试URL。

## 继续工作所需的最少用户事实

1. 公开支持/反馈邮箱；本应用版权发行主体；App Review与Beta Review联系人的名字、姓氏、邮箱、国际格式电话。可以明确授权复用指定已有事实；不能默认跨应用复制私密信息。
2. 确认两张现有UI参考图具备商业发行权；确认免费或其他定价、首发地区（建议先排除未提供相关资质的地区），以及适用的地区资格/DSA经营者事实。需要法律承诺的最终操作在具体资料准备后核对。
3. 在Play控制台完成阻塞的身份、电话及控制台要求的付款/设备验证；提供被授权邀请的测试者名单后才发邀请。没有名单也可以先完成构建和审核准备。

Chrome原版本页出现“未保存的更改将会丢失”确认框，用户选择稍后处理；未强行关闭。已用官方API和新页继续完成独立资料、隐私草稿及终端工作。审核联系人空值是独立且真实的提审阻塞；解除浏览器框不会代替必填事实。

本轮证据位于 artifacts/store-evidence：apple-bundle-id.png、app-store-record.png、apple-processing-build-4.png、app-review-contact-required.png、app-privacy-draft.png、app-info-9plus.png、google-play-verification-required.png。API原始状态的安全摘要位于artifacts/mobile-verification，构建/提交/包检查脚本可重取最新状态。最终正式审核与Play发布截图目前不存在，因为尚未提交。验证详细边界见mobile-app.md。
