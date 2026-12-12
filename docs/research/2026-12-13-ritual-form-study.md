# 仪式中的形体和接触面

2026-12-13。按[场景来源与文化关联核查规范](../scene-provenance.md)检查。以[上一轮器物精修](2026-12-13-ritual-subjects.md)留下的 91 场应用可见首屏为范围，其中 85 场取自本地 `artifacts/ritual-subject-study/final/`，六场取自 `production/`。首屏只用于筛选。下列四组在同一场景入口分别渲染现版和试作，含近景或操作后的状态。运行方式见[形体小样](../../scripts/ritual-form-study/README.md)。

## 改动优先级

| 顺序 | 现版画面与实现 | 试作判断 |
| --- | --- | --- |
| 1 · [抚牛寄愿](../../packages/scenes/src/kitano-nadeushi/model.ts) | 身、臀、颈、额、口鼻和下颌分别为椭球。描边把颈部围成整圈，像有接缝。 | 肩颈和背部连成一体。下唇、屈腿和蹄端保留分界。抚摸位置保留原额头曲率。最建议先改这一场。 |
| 2 · [陶牛护家](../../packages/scenes/src/pucara-rooftop-bulls/model.ts) | 腿是上细下粗的直圆台，蹄是小圆柱，腿根与腹部硬接。拿近后尤其明显。 | 腹部向腿根逐渐收束，脚踝窄，蹄底略放宽。双角、圆眼、伸舌、卷尾、花饰、把手和背孔保留。 |
| 3 · [红白寄春](../../packages/scenes/src/romanian-martisor/model.ts) | 原主干已有轻微弯曲，承绳的前枝却是等径直圆柱。两侧开花枝从几乎同一点分出，远看像挂架。 | 错开分叉，主干在根部放宽，枝梢逐渐收细并略微上挑。只在绳环落点维持原半径。枝条仍须一眼能看出可挂。 |
| 4 · [敖包祈护](../../packages/scenes/src/mongolian-ovoo/model.ts) | 四层主体石块逐层复用同样大小的球体，间隔也固定。 | 压出平面和斜棱，错开宽窄、角度与高度。保留原来可取的三颗小石子，为它们留出顶部承托面。 |

后续可先看「林村抛愿」过直的横枝，再看「白线祝归」手腕到掌根的收放和四指的长短、弯曲。「方巾裹礼」可对照盒子压住的平面与外角松弛处的落差。上述仅为观察，未改模型。木牌的平面、纸鹤的折线和木鷽的直身有助辨认物件，应保留这些特征。量产时优先检查剪影，再看局部拼接，最后检查拿取与落稳。

## 四场来源和产品边界

查对了场景模型、操作、完成与提示，宿主目录、用户介绍、注册表、模块 metadata 和下表链接的来源卡。四场来源 slug 与技术 ID 分别相同。以下外部资料均于 2026-12-13 实际重读相关段落，限于表内范围。未按图片复刻，未引入图像资源。

| 现有场景与来源卡 | 依据与本次读取状态 | 保留的文化语境 | 产品安排和不外推的部分 |
| --- | --- | --- | --- |
| [kitano-nadeushi](../../packages/scenes/src/kitano-nadeushi/README.md) · [来源卡](../../content/traditions/kitano-nadeushi.md) | 北野天满宫[《北野天満宮と牛》](https://kitanotenmangu.or.jp/story/北野天満宮と牛/)，未见发布日期。已读「神のお使い」「撫牛」及「一願成就のお牛さま」中各像差异的段落。 | 卧牛石像、神使身份与抚牛头祈愿学问成就。 | 青灰石面、肩背和卧足比例、手掌靠近抚过再收回的镜头与完成判定是产品设计。无功效保证。 |
| [pucara-rooftop-bulls](../../packages/scenes/src/pucara-rooftop-bulls/README.md) · [来源卡](../../content/traditions/pucara-rooftop-bulls.md) | 秘鲁 MINCETUR [《Cerámica El Torito De Pucará》登记 4652](https://consultasenlinea.mincetur.gob.pe/fichaInventario/index.aspx?cod_Ficha=4652)，已读 Descripción 的陶土成形、附饰、成对放置与容器段。登记日期字段 2026-03-26 见[原记录](2026-10-23-pucara-rooftop-bulls.md)，不作首发日期。PROMPERÚ／Marca Perú [《Tradiciones del Perú: ¿Por qué los toritos de Pucará se ubican en los techos?》](https://peru.info/es-pe/talento/blogperu/6/24/tradiciones-del-peru---por-que-los-toritos-de-pucara-se-ubican-en-los-techos-)，已读把手、上孔、圆眼段，未确认文章日期。 | 陶牛、角尾和花饰、屋顶成对与护家信念，保留仪式容器背景。旅游综述补充头背把手、上孔和圆眼。 | 腹腿过渡、蹄缘宽度、具体花饰、共用承板、拿近和送至屋脊落稳均为本产品安排。不赋予具体造型新的象征。 |
| [romanian-martisor](../../packages/scenes/src/romanian-martisor/README.md) · [来源卡](../../content/traditions/romanian-martisor.md) | 罗马尼亚 Dimitrie Gusti 国家乡村博物馆 [《Primăvara în Sat. Târg de Mărțisor》](https://muzeul-satului.ro/events/primavara-in-sat-targ-de-martisor-3/)，已读活动正文第三段关于绳色、佩戴与挂树的说明。2026-02-28 至 03-08 为活动日期。 | 红白绳佩戴后挂在开花的树上是所述做法之一。 | 分叉高度、树形和承托位置为产品造型。拿近、套入、可轻拨和调向、主动结束为产品交互。未新增树种、花数或挂绳期限要求。 |
| [mongolian-ovoo](../../packages/scenes/src/mongolian-ovoo/README.md) · [来源卡](../../content/traditions/mongolian-ovoo.md) | Kip G. Hutchins，[《On Wooden Horses: Music, Animals, and Heritage in Post-socialist Mongolia》](https://asset.library.wisc.edu/1711.dl/VUURGDUITIQNX84/R/file-c2529.pdf)，威斯康星大学麦迪逊分校，2020，已读第五章纸页 129–130（PDF 140–141）石堆、绕行和山水礼敬段。 | 神圣石堆，顺时针绕行三圈并添石的田野记录及山湖祈护背景，存在地方差异。 | 石块外形、堆放层次、每圈一颗、拖动方式和三次后结束为产品表达，不作统一规范。 |

[墨西哥国家民间文化博物馆展览页](https://mncp.cultura.gob.mx/toro-itinerante-de-pucara/)此次访问工具返回不可访问，未读该页，未修改其历史读取记录。其他未重访条目沿用各卡既有状态。小样只在独立 Vite 服务加载，没有增删传统主张。卡片、正式场景 README、宿主、原生标题、注册表、引擎及存档均无需改写为试作状态。

## 验证范围

- 346 × 332、像素比 2、减少动态，默认画风和 Komorebi 环境。9 对图的相机世界矩阵一致，含陶牛实际打开拿近查看，其他状态通过进度恢复。离线页在 390 和 1200 像素宽度检查了 18 张图的解码、切换和放大。
- 浏览器直接检查试作模型。13 个抚额位置的近接采样间距为 0.0023–0.0037 场景单位，八蹄与承板齐平，背孔射线可达内底，绳环与枝面的垂直间距约 0.00021，三颗石子底面与顶石高度差均小于 0.00001。只覆盖所列样点。
- 现版四场与注册表的 Vitest 测试 11 文件 426 项通过，和试作的接触检查分开。国际化与 TypeScript 通过。常规构建触发全部 158 场小组件重绘，发布到正式封面目录前手动停止；单独排除该生成插件后 Vite 内存打包成功。已有 glyph-kit.ts 的 opentype.js 默认导出警告仍在。
- 未在手机上测试帧率和内存，未走遍小样全部旋转、拖动与中断恢复路径。若正式采用须补测。技术验证不能代替以上来源核查。
