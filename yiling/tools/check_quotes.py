"""逐条核对 yiling.json 的引文是否逐字出现在《三国志》原文里。
用法：python3 tools/check_quotes.py <原文目录>（放 sanguozhiNNN.txt，取自
raw.githubusercontent.com/alexamies/chinesenotes.com/master/corpus/sanguozhi/）"""
import json, re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent; src = pathlib.Path(sys.argv[1])
d = json.loads((root / 'yiling.json').read_text())
norm = lambda s: re.sub(r'[「」『』“”"\'：，。！？、；!?\s〈〉]', '', s)
texts = {k: norm((src / f'sanguozhi{v}.txt').read_text()) for k, v in d['files'].items()}
n = bad = 0
for a in d['acts']:
    for i, b in enumerate(a['beats']):
        if not b.get('quote'): print('无引文', a['id'], i); continue
        n += 1
        for frag in re.split(r'……|…', b['quote']):
            if frag and norm(frag) not in texts[b['src']]: bad += 1; print(f'未找到 [{a["id"]}#{i} / {b["src"]}] {frag}')
print(f'核对 {n} 条引文，{bad} 处未找到'); sys.exit(1 if bad else 0)
