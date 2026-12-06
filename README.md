# 三国战役 · 水墨沙盘推演

用 three.js 把三国的三场大战做成会动的 Q 版水墨舆图：大地图上看两军行军、对峙、粮道和火攻，讲到名场面时镜头推近，在地图上搭起小戏台，由 Q 版人物演出。每一场都从头到尾连续播放，可以暂停、拖动时间轴和自由转镜头。

**在线观看：https://gangtao.github.io/sanguo-sandbox/**

| 战役 | 时间 | 片长 | 在线地址 | 目录 |
|---|---|---|---|---|
| 官渡之战 | 建安四年秋至五年冬（199–200） | 约 12 分钟 | [打开](https://gangtao.github.io/sanguo-sandbox/play/) | `play/` |
| 赤壁之战 | 建安十三年七月至十四年（208–209） | 约 14 分钟 | [打开](https://gangtao.github.io/sanguo-sandbox/chibi/) | `chibi/` |
| 夷陵之战 | 建安二十四年至章武三年（219–223） | 约 11 分半 | [打开](https://gangtao.github.io/sanguo-sandbox/yiling/) | `yiling/` |

| 官渡之战 | 赤壁之战 | 夷陵之战 |
|---|---|---|
| ![官渡](assets/guandu.jpg) | ![赤壁](assets/chibi.jpg) | ![夷陵](assets/yiling.jpg) |

## 三场战役

### 官渡之战（`play/`）

从袁绍南下布防讲起，经白马、延津、官渡相持（土山、霹雳车、地道），到许攸夜投、乌巢烧粮、张郃高览来降、袁军溃散。剧本 `play/guandu.json`，64 条引文。

### 赤壁之战（`chibi/`）

从曹操南征荆州讲到曹仁弃江陵。地图是长江中游（襄阳、江陵、夏口、柴桑），水军画成 Q 版战船沿江走。八段名场面戏台：长坂据水断桥、柴桑定计、樊口单舸见周瑜、黄盖献计、火烧乌林、华容道、曹仁救牛金、周瑜中箭巡营。剧本 `chibi/chibi.json` 由 `chibi/tools/build_script.py` 生成，63 条引文。

### 夷陵之战（`yiling/`）

从孙权袭取荆州、关羽之死讲到白帝托孤。刘备出三峡沿江连营，陆逊按兵不动，再一把火破其四十余营。六段戏台：陆逊按剑、平地诱敌、火攻、马鞍山（含傅肜断后）、烧铙铠断后、白帝托孤。剧本 `yiling/yiling.json` 由 `yiling/tools/script.py` 生成，49 条引文。目录说明见 [`yiling/README.md`](yiling/README.md)。

## 目录

- `index.html`、`assets/`：GitHub Pages 首页和三场战役的封面图。
- `play/`、`chibi/`、`yiling/`：三场战役的网页本体，结构相同：`index.html` 加 `js/` 模块、剧本 JSON、`map/`（真实高程烘焙的地形和河道）、`wk.woff2`（霞鹜文楷子集）、`review.md`（逐拍复审清单）。`js/atmos.js` 是三场共用的氛围层（四季、昼夜、阴影、夜间灯火）。赤壁和夷陵目录下还有各自的 `prompt.md` 和 `tools/`。
- `prompt.md`：官渡版的完整提示词，包括史实规矩、叙事连贯、Q 版画面、标签分层、名场面戏台和自查方法。后两战在此基础上扩充。
- `tools/`：通用工具。
  - `shot.js`、`rshot.js`、`tile.py`：截图自查；
  - `check_quotes.py`：引文逐字核对《三国志》原文；
  - `narration_plain.py`：解说口语化改写；
  - `bake_map.py`：烘焙地形。

## 本地运行

```
python3 -m http.server 8766          # 在仓库根目录
# 浏览器打开 http://127.0.0.1:8766/  （首页），或直接打开 /play/、/chibi/、/yiling/

# 截图自查（three.js 走 CDN，截图时转到本地 three@0.170.0，用 THREE_DIR 指定）
APP=play   node tools/shot.js 3 40 200      # 输出 out/t<秒>.jpg
APP=chibi  node tools/shot.js 515
node chibi/tools/review.js [段落 id]         # 赤壁逐拍复审
node yiling/tools/sheet.js fire rout && python3 yiling/tools/tile.py   # 夷陵联系表

# 引文核对（参数是放《三国志》原文 sanguozhiNNN.txt 的目录）
python3 tools/check_quotes.py <原文目录> play/guandu.json
python3 chibi/tools/check_quotes.py <原文目录> chibi/chibi.json
python3 yiling/tools/check_quotes.py <原文目录>
```

## 史实原则

- 以《三国志》（含裴注）为准，字幕用大白话讲故事，史书原文放在引文行，三场共 176 条引文全部能在原文中逐字找到。
- 兵力只写史书有载的数并注出处，没有记载的不编（如夷陵蜀军总兵力）。
- 不用演义情节：文丑不是关羽所杀、不用青龙偃月刀；没有草船借箭、借东风、连环计、华容道放曹；没有“火烧连营七百里”（“七百余里”是曹丕的话，战果按陆逊传“破其四十余营”）、八阵图。
- 汉代无马镫，不用姓氏帅旗（主将用麾盖）。
- 位置有争议的地点（如猇亭、马鞍山）标为推测。

## 发布 GitHub Pages

Pages 设置为从 `main` 分支根目录发布（根目录有 `.nojekyll`，原样发布不经 Jekyll）。推到 `main` 后几分钟内自动更新到 https://gangtao.github.io/sanguo-sandbox/ 。新增战役时，在首页 `index.html` 加一张卡片、在 `assets/` 放封面，并在 README 的表格里加一行。
