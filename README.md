# 三国战役沙盘推演 · 官渡之战

用 three.js 把官渡之战（建安四年秋至五年冬，199–200）做成一张会动的 Q 版舆图：大地图上看两军行军、对峙和粮道，讲到名场面时镜头推近，在地图上搭起小戏台，由 Q 版人物演出。全程约 12 分钟，从头到尾连续播放，可以暂停、拖动和自由转镜头。

在线预览（私有）：https://claude.ai/artifact/MJS8dEehXFuB6Yyxga4g3S

## 目录

- `play/`：网页本体。`index.html` 加 `js/` 模块，剧本数据在 `guandu.json`，地形在 `map/`（真实高程烘焙），字体用霞鹜文楷子集 `wk.woff2`。`review.md` 是逐段复审清单。
- `prompt.md`：完整提示词，包括史实规矩、叙事连贯、Q 版画面、标签分层、八段名场面戏台和自查方法。
- `tools/`：
  - `shot.js`、`rshot.js`、`tile.py`：截图自查；
  - `check_quotes.py`：引文逐字核对《三国志》原文；
  - `narration_plain.py`：解说口语化改写；
  - `bake_map.py`：烘焙地形。

## 本地运行

```
python3 -m http.server 8766
# 浏览器打开 http://127.0.0.1:8766/play/
# 截图：node tools/shot.js 3 40 200   （输出 out/t<秒>.jpg）
```

## 史实原则

- 以《三国志》（含裴注）为准：文丑不是关羽所杀，不用青龙偃月刀，汉代无马镫，不用姓氏帅旗（主将用麾盖）。
- 兵力只写史书有载的数并注出处，没有记载的不编。
- 字幕用大白话讲故事，史书原文放在引文行。64 条引文用 `python3 tools/check_quotes.py <原文目录> play/guandu.json` 核对，全部能在原文中找到。
