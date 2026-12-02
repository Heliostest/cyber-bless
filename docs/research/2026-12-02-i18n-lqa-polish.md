# 七目标语种全词表 LQA 通读润色与交叉核查记录

日期：2026-12-02。依据：[八语言 i18n 设计](../superpowers/specs/2026-10-27-i18n-design.md)、[场景来源与文化关联核查规范](../scene-provenance.md)、[2026-10-27 i18n 验收记录](2026-10-27-i18n-acceptance.md)。

## 1. 范围与审阅边界

本次对 `packages/i18n/src/catalogs/` 下除简中基准（`zh-Hans`）外的全部 **7 套目标语种**（`zh-Hant`、`en`、`ja`、`ko`、`es`、`pt`、`fr`）执行从第 0 条至末条的逐条通读润色与跨分组交叉核查：

- 每语种覆盖全部 7 个分组：`native`（23）、`common`（27）、`controls`（55）、`developer`（116）、`app`（601）、`narratives`（158）、`scenes`（2,315），单语种 **3,295 条**，七语种共审阅 **23,065 条译文**。
- 合计修订 **1,340 条译文**，并同步重编译 FormatJS ICU AST（`catalog-data.ts`）及双端原生／桌面小组件同源产物（21 个生成文件，新 `WIDGET_COPY_REVISION` 已落盘校验）。
- 简中源文（`zh-Hans`）、源文映射（`*-source.json`）、稳定消息 ID、场景技术 ID、引擎版本与个人存档结构保持不变。
- **真实审阅边界**：`packages/i18n/src/review-manifest.json` 已由初版翻译草稿自审（`agent-self-review`）更新为分语种专职 AI 逐条 LQA 审校与主协调交叉复核（`agent-lqa-review`）。本次系统消除了机器转换错字、方言与敬语混杂、翻译腔及跨文件按钮／标题引用失配，但**不冒称人类母语者认证（No human native-speaker certification claimed）**，亦不替代物理真机字体回退、系统大字号与 VoiceOver／TalkBack 读屏实测。

## 2. 各语种修订统计

| 语种 | `native` (23) | `common` (27) | `controls` (55) | `developer` (116) | `app` (601) | `narratives` (158) | `scenes` (2,315) | 合计修订 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `zh-Hant`（繁體中文） | 1 | 2 | 0 | 2 | 91 | 100 | 161 | **357** |
| `en`（English） | 2 | 3 | 4 | 1 | 25 | 117 | 181 | **333** |
| `pt`（Português, `pt-PT`） | 1 | 0 | 0 | 12 | 86 | 38 | 126 | **263** |
| `ko`（한국어） | 2 | 1 | 2 | 4 | 17 | 24 | 78 | **128** |
| `fr`（Français） | 9 | 3 | 4 | 3 | 25 | 22 | 55 | **121** |
| `ja`（日本語） | 2 | 2 | 2 | 2 | 16 | 31 | 30 | **85** |
| `es`（Español） | 0 | 2 | 0 | 0 | 7 | 25 | 19 | **53** |
| **合计** | **17** | **13** | **12** | **24** | **267** | **357** | **650** | **1,340** |

## 3. 共性问题收敛与分语种关键修复

### 3.1 跨文件按钮、页面名称与自引标题 100% 闭环对齐

- **「结束仪式」按钮与正文引用统一**：
  - 日语将 `scenes.json` 中孤立的 `ひとときを終える` 及提示中的 `「儀式を終える」`、导读中的旧名 `「対局を終了」`／`「体験を終了」` 全部统一为实际按钮文案 **`終了`**（与 `app.woodfish` 及 15+ 处既有导读／提示完全一致）；
  - 韩语修复 `‘의식 끝내기’`／`‘말 움직이기 마치기’`／`‘체험 마치기’` → **`‘의식 마치기’`**；
  - 英语修复 `“Finish ritual”`／`"Finish playing"`／`"Finish experience"` → **`“Finish”`**；
  - 法语修复 `« Terminer le rituel »`／`« Terminer la partie »`／`« Terminer l’expérience »` → **`« Terminer »`**；
  - 西语修复 `«Finalizar ritual»`／`«Terminar la partida»`／`«Terminar la experiencia»` → **`«Terminar»`**；
  - 葡语修复 `“Encerrar ritual”`／`Terminar a partida` → **`«Terminar»`**，并将两篇导读中误串入西语的 `Terminar de observar` 修正为实际按钮 **`«Concluir a contemplação»`**（「结束欣赏」）。
- **导航页标题与正文引用统一**（保留底部导航栏 `common.json` `app.nav.*` 超短可见标签以保障 320px / 200% 缩放几何不溢出）：
  - 「我的」正文引用统一：日语 `「マイページ」`、韩语 `‘내 정보’`（修掉不存在的 `내 페이지`）、法语 `« Moi »`（修掉 `Mon espace`／`Mon profil`）、西语 `Mi espacio`（修掉 `Mi perfil`）、葡语 `«Eu»`（修掉 `Meu perfil`／`Meu espaço`）；
  - 「小天地」正文引用统一：韩语 `‘나만의 공간’`（修掉 `작은 세계`）、法语 `« Petit Monde »`、西语 `Pequeño Mundo`、葡语 `«Pequeno Mundo»`（修掉 `Meu cantinho`）；
  - 法语应用名在 `app.json`（含法务标题）由 `Une pensée par jour` 统一为 **`Un jour, une pensée`**，与 `native.app.name` 及双端桌面应用名一致；
  - 「辅助」操作提示标签统一：英语由歧义 `Help` 统一为 **`Assist`**（`the Assist button`），韩语内文 `보조 버튼` 统一为 **`도움 버튼`**。
- **导读自引场景标题对齐**：修正 `hongsheng-red-string`（「红绳自持」）、`celtic-folk-spring`（「泉边一念」）、`lantern`（「月下一灯」）在各外语 `narratives.json` 中与 `scenes.json` 实际标题不一致的译法。

### 3.2 动态插值、JSX 拼接与 ICU 复数细节修复

- 修复 `packages/app/src/pages.tsx` 日期后置拼接串 `app.pages.356798c968`（`{formatDate(item.at)}{tr("，留住一点美好。")}`）：消除韩语悬垂助词 `으로 작은 아름다움을…`（渲染成 `…일으로` 病句）、英语悬垂分词 `, keeping a little joy.`、法语 `, pour garder…` 及西语悬垂副动词。
- 消除韩语 `{p0}`／`{function}` 动态占位符后的终声（받침）助词碰撞（如 `{p0}을`、`이 {p0}은` 在开音节词尾时产生语法错误），以及法语／西语 `{p0}` 嵌入时的冠词与性数冲突。
- 法语 `common.json` `app.vessels.unused.count` 由固定复数 `{n, number} non utilisés` 升级为完整 `{n, plural, one {# non utilisé} many {# non utilisés} other {# non utilisés}}`，修复单数 `1 non utilisés` 语法瑕疵。

### 3.3 各语种专项语感与正字法润色

- **`zh-Hant`（357 条）**：
  - 逐条清除 OpenCC 分词边界误判错字：`心意麵對神明` → `心意面對神明`、`清洗髮生在` → `清洗發生在`、`把門鬆放到` → `把門松放到`、`停輪迴送` → `停輪回送`、`不復制` → `不複製`、`杯麵／液麵` → `杯面／液面`；
  - 修正一简多繁歧义：`小方鍾／說鍾` → `鐘`、`佔問婚戀` → `占問婚戀`、`龜形須` → `龜形鬚`、`宋幹` → `宋干`、`第{p0}只供碗` → `第{p0}隻供碗`、`係在／佩系／懸系` → `繫`、`預先松好／松柄／松結` → `鬆`、`制傘／烙制／制氈／吹制` 等 → `製`、`折紙鶴／折葉／折褶` → `摺`、`紙簽／簽上詩句` → `籤`、`龜巖` → `龜岩`、`神社本庁` → `神社本廳`；
  - 清理残余陆式词汇（`屏幕→螢幕`、`點擊→點按`、`信息→資訊`、`設置→設定`、界面数据 `保存→儲存`［保留馆藏／文化语境的「保存」］、`反饋→回饋`、`內置→內建`、`搜索→搜尋`、`刷新→重新整理`、`崩潰→當機`、`攝像頭→相機` 等），全词表严格区分名词「紀錄」与动词「記錄」，并将残留弯引号统一为「…」。
- **`en`（333 条）**：
  - 统一英美混拼为美式拼写（`color`、`center`、`honor`、`favorite`、`practice`、`mold`、`fiber`、`traveler` 等，同时完整保留 `Greek National Tourism Organisation`、`Museums Victoria`、`Amgueddfa Cymru – Museum Wales` 等机构官方专名）；
  - 将 `spanish-castanets` 标题中的 `Click` 改为触屏友好的 `A Gentle Tap of Castanets`（导读 `crisp clicks` → `crisp clacks`），补齐末尾 4 场场景标题 Title Case（`Coconut Offering` 等），修正 `Leaving a Candlelight` → `Leaving a Candle's Light`、`Sharing New Year Cake` → `Sharing a New Year Cake` 及 12 篇近景导读的逗号粘连句。
- **`pt`（263 条）**：
  - 消除后期功能迭代混入的巴西葡语（`aplicativo`、`registros`、`salvar/salvo`、`compartilhar`、`hospedagem`、`equipe`、`fumaça`、`marrom`、`úmida`、显式 `Você pode…` 及进行时分词 `Preparando…`），全词表统一为地道**欧洲葡语（`pt-PT`）**（`aplicação`、`registos`、`guardar/guardado`、`partilhar`、`alojamento`、`equipa`、`fumo`、`castanha`、`húmida`、`A preparar…` 及自然代词附着位置）；
  - 修正 `native.failure.message` 等处将「画面」误译为 `a imagem` → `o ecrã`／`a cena`，修复 `a pagoda` → `o pagode`、`na lago` → `no lago`、`Entrelaçe` → `Entrelace` 及 3 篇导读阴性宾格代词 `-lo` → `-la`。
- **`ko`（128 条）**：
  - 将 `narratives.json` 中突兀混入 `~습니다` 正式体的 5 篇导读及 `scenes.json` 中生硬被动句（`~들어 올려집니다`）全部统一为舒缓自然的 `해요체`，同时保持法务与内测诊断工具的正式 `합쇼체`；
  - 修正 `yusheng-lohei`（「捞起鱼生」）中与“卫星（衛星）”同音的误译 `위성` → `위셩`／`위셩(어생)`，统一 `터키` → 韩国官方标准译名 `튀르키예`，`디지털 기복` → `디지털 축원`，算盘珠改用标准复合词 `윗알／아랫알` 与阿拉伯数字，并将韩国本土传统场景（`솟대`、`윷놀이`、`복조리`、`연등회`）中的汉译腔改为地道韩语表达。
- **`fr`（121 条）**：
  - 统一全词表礼貌 `vous` 与性别中立表达（消除阳性默认分词 `Une fois prêt`、`porté par…` 等），补齐 `native.json` 最后 3 处排版弯撇号 `’`；
  - 统一 `Navrouz`、`Le hamaya`、`l’ombrelle de papier`、`perle nazar` 等跨文件术语与词性。
- **`ja`（85 条）**：
  - 通过 Shift-JIS／JIS 汉字集排查，清除 `scenes.json` 残留的简体字 `福笊篱` → `福のざる` 及非日语中式汉词 `祈護`（改为 `縁起物`／`厄よけや加護を願う背景`）、`把玩`；
  - 修复单条文案内的常体／敬体混用（`{n, number} 回たたきました · {min, number} 回以上で終了できます`、`聞いてみましょう`），修正中式直译语法与量词误用（`像を灌ぐ` → `像に香水を注ぐ`、`一匹の木馬`、`このために努力しています` → `この願いのために頑張っていること`）。
- **`es`（53 条）**：
  - 消除 5 处西班牙本土 `vosotros` 变位（`estéis`、`tengáis`、`Levantad`、`os`、`intercambiáis`），统一为泛西语自然通用的 `tú` 表达，并将性别限定的 `estés listo／dispuesto` 改为性别中立的 `quieras`；
  - 修复 5 篇导读中指代阴性名词（`la sartén`、`la seda blanca`、`la granada` 等）却误用阳性 `-lo` 的代词错误及 12 篇近景导读的分句粘连。

## 4. 场景来源与文化关联核查（对照 `docs/scene-provenance.md`）

本次变更限于既有中文源文案的目标语译文润色，未修改任何场景器物、材质、动作条件、技术 ID 或中文基准源文。逐项核查如下：

1. **植物学与器物专名纠偏（收紧回既有已核查事实范围）**：
   - `hiiragi-iwashi`（日本柊鰯）：核查发现法语 `scenes.json` 的 `scene-intentions`（`4e4b97d8`）此前遗漏了 `le rameau de houx`（西洋冬青），本次已修正为 **`le rameau de hiiragi`**，与 [2026-10-27 场景实施记录](2026-10-27-i18n-scene-implementation.md) 中依据同志社女子大学吉海直人正文确立的日本柊／西洋冬青区分完全一致；全 7 套外语词表现均零 `holly`／`acebo`／`houx`／`azevinho` 残留。
   - `basque-sunflower`（巴斯克 *eguzkilore* 太阳蓟门饰）：法语 `scenes.json` 原将「太阳花」直译为菊科向日葵 `tournesol`，现统一为与导读一致的 **`fleur du soleil`**；英语同步由易混同向日葵的 `sun flower` 收紧为 **`sun-thistle`**。
   - `polish-oplatek-sharing`（波兰圣诞薄饼 *opłatek*）：法语与葡语 `scenes.json` 原使用天主教祝圣圣体词 `hostie`／`hóstia`，现与各自导读统一为非圣事性的 **`fine galette`**／**`obreia`**，避免拔高宗教圣事属性。
2. **3D 器物原字铭文与外语释义对齐**：
   - `sumiyoshi-godairiki`（大阪住吉大社五大力石）与 `udo-undama`（宫崎鹈户神宫运玉）：3D 场景器物表面保留原字「五」「大」「力」与「運」。本次在英、法、西、葡、韩的导读及拿取提示中将原字与目标语字义成对标出（如 `«五» (cinco), «大» (grande) y «力» (fuerza)`、`«運» (fortuna)`），便于非汉字圈用户对照识别，同时保持 `app.scene-icons.*` 等独立铭文键原字不变。
3. **传统边界与产品原创定性保持**：
   - 所有关于地域差异（“在一些地方”“不同社区做法各异”）、产品互动简化（“木架、近景查看与把玩是产品安排”）、不承诺现实或宗教效力，以及 `product-original` 场景（「泉边一念」「月下一灯」「红绳自持」等）当代创作身份的表述在全部 7 套译文中逐条保留，未因润色扩写任何传统起源、统一规矩或神圣效力主张。

## 5. 验证结果

- `npm run i18n:record-review`：8 语言 × 7 分组 SHA-256 内容哈希更新写入 `packages/i18n/src/review-manifest.json`。
- `npm run i18n:compile` & `npm run i18n:generate-native`：重编译 3,153 条源消息 × 8 语言 AST，重生成 21 份双端原生与 Widget 本地化资源。
- `npm run scene:revisions` & `npm run scene:revisions:check`：同步并校验全部 158 场仪式的修订指纹（`packages/app/src/scene-testing-revisions.generated.ts`）。
- `npm run i18n:verify`：通过（713 个源文件静态提取零漂移、3,295 × 8 词条零缺失、ICU 参数／select／plural 分支／段落数校验全绿、审阅哈希与原生生成物零漂移、`@wbr/i18n` TypeScript 零错误）。
- `npm run i18n:test`：通过（`@wbr/i18n` 22 项 Vitest 测试 + 词表／抽取器 21 项 Node 测试全绿，含移动端禁桌面键鼠词检查）。
- 关联业务与小组件回归测试：
  - `npm run test -w @wbr/app`：全套通过；
  - `npm run test -w @wbr/gestures`：全套通过；
  - `npm run test -w @wbr/scenes` 多语言定向套件（7 文件、208 项测试，含实时切语言、Canvas 字素换行、近景／安放提示及七供碗／泉边交互）：全部通过；
  - `npm run mobile:widgets:test`（core 10 + runtime 5 + app 6 + 原生插件／iOS 隔离渲染／封面 18，共 39 项）及 `scripts/i18n-layout-fixtures.test.ts`（9 项）：全部通过。
- 构建与移动端离线打包验证：
  - `npm run build`：Web 生产构建通过；
  - `EXPO_OFFLINE=1 npm run mobile:verify`：通过（TypeScript、锁定 SDK 依赖核对、11 项启动／嵌入守卫测试、Android 与 iOS 实际离线导出、477 张小组件封面哈希与 207 项离线资源校验全绿）。
- 分语种交叉引用复检（`lqa-helper.mjs audit`）：`zh-Hant`、`en`、`ja`、`ko`、`es`、`pt`、`fr` 七语种验证问题数均为 `0`，引号术语失配候选均为 `0`。
- **未在本机执行的项目**：本机未安装 Playwright Chromium 浏览器二进制（`ms-playwright` 缺失），未重跑 `verify-i18n-layout.mjs` 浏览器截图矩阵（本次所有底部导航超短标签 `app.nav.*` 均保持原字未改）；人类母语译者认证与 iOS／Android 物理真机字体、读屏走查仍属独立外部边界。
