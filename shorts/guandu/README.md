# 官渡之战卡通短片（技能评测）

只用 [claude-animated-shorts](https://github.com/gangtao/claude-animated-shorts)（cartoon-3d-short 技能）的流程和模板做的一支竖屏短片，约 67 秒，用来和 `play/` 里的沙盘推演版比较。

- `src/videos/guandu/`：从技能的 `templates/bridge/` 拷贝后改写。`story.ts`（脚本、时间轴、镜头、景深）、`cast.ts`（人物和调度）、`world.ts`（场景）是新写的；`toon.ts` 加了汉代头盔、冠、头巾、长矛、火把、碗和几种特效；其余文件（描线、景深、调色、光照、贴图）原样使用。
- `audio/guandu_audio.py`：用技能自带的 `dsp.py`、`instruments.py`、`sfx_gen.py` 合成音效和配乐。
- 解说还没有录。`story.ts` 里的 `VOICE_STARTS` 填上每句的起始秒数，镜头和声音就会跟着对齐。

## 运行

```
npm install
COMP=GuanduShort node scripts/bridge-stills.mjs out/g_ 100,400 0.5   # 定格
npx remotion render src/index.ts GuanduShort out/video.mp4 --codec h264 --crf 17
python3 audio/guandu_audio.py                                          # 需要 numpy、scipy
ffmpeg -i out/video.mp4 -i audio/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac out/final.mp4
```

没有显卡的机器上渲染很慢，可以把帧分成几段并行渲染再拼接。
