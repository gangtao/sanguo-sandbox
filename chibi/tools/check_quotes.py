"""逐条核对 chibi.json 里的引文是否逐字出现在《三国志》原文里。
用法：python3 chibi/tools/check_quotes.py <原文目录>
原文目录里放 sgzNNN.txt，取自 raw.githubusercontent.com/alexamies/chinesenotes.com/master/corpus/sanguozhi/sanguozhiNNN.txt
（卷号见 chibi.json 的 source_files）。语料繁简混排，核对时统一转成简体、去掉标点再比。"""
import json, re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src_dir = pathlib.Path(sys.argv[1])
d = json.loads((root / 'chibi.json').read_text())
from opencc import OpenCC
t2s = OpenCC('t2s').convert
def norm(s): return t2s(re.sub(r'[「」『』“”：，。！？、；﹔\s​]', '', s))
texts = {}
def body(src):
    n = d['source_files'][src]
    if n not in texts: texts[n] = norm((src_dir / f'sgz{n}.txt').read_text())
    return texts[n]
items = [(a['id'], b['src'], b['quote']) for a in d['acts'] for b in a['beats'] if b.get('quote')]
items += [('forces.' + k, f['src'], f['quote']) for k, f in d['forces'].items()]
bad = 0
for where, src, q in items:
    for frag in re.split(r'……|…', q):
        if frag and norm(frag) not in body(src):
            bad += 1; print(f'未找到 [{where} / {src}] {frag}')
nq = sum(1 for a in d['acts'] for b in a['beats'] if not b.get('quote'))
print(f'核对 {len(items)} 条引文，{bad} 处未找到；无引文的节拍 {nq} 个')
sys.exit(1 if bad else 0)
