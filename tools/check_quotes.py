"""逐条核对 play/guandu.json 里的引文是否逐字出现在《三国志》原文里。
用法：python3 tools/check_quotes.py <原文目录>
原文目录里放 s001.txt（武帝纪）s006.txt（袁绍传）s036.txt（关羽传）s017.txt（于禁、乐进传），
取自 raw.githubusercontent.com/alexamies/chinesenotes.com/master/corpus/sanguozhi/sanguozhiNNN.txt"""
import json, re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src_dir = pathlib.Path(sys.argv[1])
FILES = {'wudi':'s001','caoman':'s001','pei':'s001','qijuzhu':'s001',
         'yuanshao':'s006','xiandizhuan':'s006','shiyu':'s006','hanji':'s006','weishichunqiu':'s006',
         'guanyu':'s036','yujin':'s017','yuejin':'s017'}
texts = {k: (src_dir/f'{v}.txt').read_text() for k, v in FILES.items()}
try:
    from opencc import OpenCC; t2s = OpenCC('t2s').convert
except Exception:
    t2s = None
def norm(s):
    s = re.sub(r'[「」『』“”：，。！？、；\s]', '', s)
    return t2s(s) if t2s else s
d = json.loads((root/'play/guandu.json').read_text())
items = []
for a in d['acts']:
    for b in a['beats']:
        if b.get('quote'): items.append((a['id'], b['src'], b['quote']))
for k, f in d['forces'].items():
    if isinstance(f, dict) and f.get('quote'): items.append(('forces.'+k, f['src'], f['quote']))
bad = 0
for where, src, q in items:
    body = norm(texts[src])
    for frag in re.split(r'……|…', q):
        if frag and norm(frag) not in body:
            bad += 1; print(f'未找到 [{where} / {src}] {frag}')
print(f'核对 {len(items)} 条引文，{bad} 处未找到')
sys.exit(1 if bad else 0)
