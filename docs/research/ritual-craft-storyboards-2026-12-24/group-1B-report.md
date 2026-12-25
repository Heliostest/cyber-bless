# 并行组 1B 完成报告

日期：2026-12-25  
输出目录：`/workspace/cyber-bless-ritual-storyboards/`

## 完成统计

- **完成场景数**：**4 / 4**（全部 4 个场景文件夹及四类交付件齐全：`storyboard.md`、`intro.md`、`names.md`、`references/` + `references/sources.md`）
- **已核验参考图总数**：**18 张**（全部通过 `file` 校验为可读 JPEG 真实照片，并经人工逐张目视核对内容无误、无 HTML/占位图/破损图）

| 场景 ID | 中文名 | 分镜步数 | 可用参考图数 | 状态 |
| --- | --- | ---: | ---: | --- |
| `lacquer-dip-fan` | 水漂漆扇 | 4 步（含静看完成） | 4 张 | 完成 |
| `japanese-suminagashi` | 清水墨流 | 4 步（含静看完成） | 5 张 | 完成 |
| `cyanotype-botanical-print` | 日光蓝晒 | 4 步（含静看完成） | 5 张 | 完成 |
| `japanese-washi-making` | 竹帘抄纸 | 4 步（含静看完成） | 4 张 | 完成 |

## 缺图 / 未核实项说明

- **无缺图场景**：4 个场景均达到并超过「至少 2 张可用参考图」要求，且覆盖各场景主要操作步骤与成品质感。
- **细项备注（`lacquer-dip-fan` 扇形差异）**：已下载的 4 张高校工作坊实拍（香港大学图书馆 / 少雪斋、北师港浸大）清晰呈现了滴漆入水、水面拨纹、斜浸入水与成扇漂漆纹理，但工作坊现场所用素扇为**团扇**，而本场景策划采用**折扇**浸染（折扇开合骨架结构在既有仓库中已有 `valencian-folding-fan` 参考）。本次未从非商业/高校/新闻公开页抓到清晰的「折扇入水瞬间」单拍照片，已在 `lacquer-dip-fan/references/sources.md` 如实注明。
- **文化与来源边界核对**：
  - `lacquer-dip-fan` 按规划采用 `PRODUCT_ORIGINAL` 口径，`intro.md` 如实写明为近年流行于中国的当代漂漆手工体验，未宣称古代非遗起源或开运/疗愈功效。
  - `japanese-suminagashi` 与土耳其水拓画（`turkish-ebru-paper`）明确区分（清水双笔点环 vs 稠液梳纹）。
  - `cyanotype-botanical-print` 如实写明 1842 年约翰·赫歇尔发明与安娜·阿特金斯植物蓝晒史实。
  - `japanese-washi-making` 如实写明日本「流し漉き」传统手抄和纸工艺，并在韩语名采用「와시」避免与韩国「한지」混淆。

## 搜过但失败或放弃的来源记录

| 来源 / URL | 对应场景 | 失败或放弃原因 |
| --- | --- | --- |
| `https://commons.wikimedia.org/w/api.php`（CirrusSearch 全文检索接口） | 全部 4 场景 | 返回 `cirrussearch-too-busy-error`，后续改用 Wikimedia 分类成员与 Wikipedia 页面图片 API 顺利获取。 |
| `https://commons.wikimedia.org/w/api.php`、`de.wikipedia.org`、`fr.wikipedia.org`（连续高频请求段） | `japanese-washi-making`、`cyanotype-botanical-print` | 短时间连续请求触发 `HTTP 429 Too Many Requests`；后续降低频率并加间隔后下载成功。 |
| `http://www.yangshan.gov.cn/...`（阳山县政府网漆扇活动页） | `lacquer-dip-fan` | `HTTP 503 Service Unavailable`。 |
| `https://english.news.cn/...`（新华网高雄旅展漆扇报道） | `lacquer-dip-fan` | `HTTP 522 Connection Timeout with Origin Server`。 |
| `https://cs.scu.edu.cn/info/1228/19119.htm`、`https://www.fl.uestc.edu.cn/info/1021/8541.htm` | `lacquer-dip-fan` | 页面静态 HTML 返回空正文或动态加载，未解析出正文图片。 |
| `ahu.edu.cn`（安徽大学漆扇活动页重定向） | `lacquer-dip-fan` | `HTTP 412 Precondition Failed`。 |
| `moc.gov.tw`、`xhby.net`（台湾文化部、新华报业网重定向） | `lacquer-dip-fan` | 代理隧道返回 `503 Service Unavailable`。 |
| `zsnews.cn`（中山网报道重定向） | `lacquer-dip-fan` | `HTTP 405 Not Allowed`。 |
| `https://cqlocal.com/heritage/07_Lacquer_Fan.html` | `lacquer-dip-fan` | 页面静态 HTML 中未提取到有效工艺照片。 |
| `https://info.zzuli.edu.cn/_t2315/2026/1220/c14989a367008/page.htm` | `lacquer-dip-fan` | 已下载目检，一张为四格拼图带活动文字、另一张为无关校园会议横幅，已删除弃用。 |
| `https://emissarius.co/product/finished-water-float-lacquer-fan/` | `lacquer-dip-fan` | 已下载目检，系商业电商摆拍且附带品牌卡与“Living Intangible Cultural Heritage”营销字样，不符合非商业纪实与文化口径，已删除弃用。 |
| `https://www.chinadaily.com.cn/a/202511/30/WS692c3169a310d6866eb2c1f3.html` | `lacquer-dip-fan` | 页面抓到的均为侧栏推荐新闻配图，未含正文漆扇图，未采用。 |
| `yasutomo.com`、`lomography.com`（墨流教程重定向） | `japanese-suminagashi` | `HTTP 403 Forbidden`。 |
| `metmuseum.org`（大都会博物馆图书保护墨流文章重定向） | `japanese-suminagashi` | `HTTP 429 Too Many Requests`。 |
| `https://pigment.tokyo/blogs/article/marbling` | `japanese-suminagashi` | 静态 HTML 未解析出正文图片。 |
| `https://washi.jp/waza/gihou/g_7.html`（越前和纸协同组合 `g_img7.jpg`） | `japanese-suminagashi` | 已下载目检为 300×233 偏小老图，已改用更高清（1431×1073）且动作更清晰的公共图书馆实拍替代，已删除弃用。 |
| `https://ich.unesco.org/en/RL/washi-craftsmanship-of-traditional-japanese-hand-made-paper-01001` | `japanese-washi-making` | 页面图库依赖交互轮播，静态 HTML 仅含 base64 图标，未提取到原图直链；已由 Wikimedia Commons 高清和纸抄造系列实拍完整覆盖。 |

## 仓库安全核查

- 未对 `/workspace/cyber-bless` 做任何写入、修改、代码编写或 `git commit / merge / push` 操作（仅以 `git -C /workspace/cyber-bless show origin/master:...` 只读核对既有文案风格）。
