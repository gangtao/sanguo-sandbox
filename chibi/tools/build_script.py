"""赤壁之战剧本数据：在这里改，运行后生成 chibi/chibi.json。
引文逐字摘自《三国志》及裴注（GitHub alexamies/chinesenotes.com 语料），用 chibi/tools/check_quotes.py 核对。"""
import json, pathlib
OUT = pathlib.Path(__file__).resolve().parent.parent / 'chibi.json'
B = lambda text, src=None, quote=None, **k: dict(text=text, src=src, quote=quote, **k)
mv = lambda id, **k: dict(id=id, **k)

sources = {
    'wudi': '《三国志·魏书·武帝纪》', 'shanyang': '《山阳公载记》（武帝纪裴注引）', 'liubiao': '《三国志·魏书·刘表传》',
    'jiaxu': '《三国志·魏书·贾诩传》', 'caoren': '《三国志·魏书·曹仁传》', 'litong': '《三国志·魏书·李通传》',
    'xianzhu': '《三国志·蜀书·先主传》', 'jb_xianzhu': '《江表传》（先主传裴注引）', 'zhuge': '《三国志·蜀书·诸葛亮传》',
    'zhangfei': '《三国志·蜀书·张飞传》', 'zhaoyun': '《三国志·蜀书·赵云传》', 'guanyu': '《三国志·蜀书·关羽传》',
    'wuzhu': '《三国志·吴书·吴主传》', 'jb_wuzhu': '《江表传》（吴主传裴注引）', 'zhouyu': '《三国志·吴书·周瑜传》',
    'jb_zhouyu': '《江表传》（周瑜传裴注引）', 'lusu': '《三国志·吴书·鲁肃传》', 'lvmeng': '《三国志·吴书·吕蒙传》',
    'ganning': '《三国志·吴书·甘宁传》', 'wushu': '《吴书》（黄盖传裴注引）', 'chengpu': '《三国志·吴书·程普传》',
}
source_files = {'wudi': '001', 'shanyang': '001', 'liubiao': '006', 'jiaxu': '010', 'caoren': '009', 'litong': '018', 'xianzhu': '032', 'jb_xianzhu': '032',
                'zhuge': '035', 'zhangfei': '036', 'zhaoyun': '036', 'guanyu': '036', 'wuzhu': '047', 'jb_wuzhu': '047', 'zhouyu': '054', 'jb_zhouyu': '054',
                'lusu': '054', 'lvmeng': '054', 'ganning': '055', 'wushu': '055', 'chengpu': '055'}

P = lambda name, lon, lat, **k: dict(name=name, lon=lon, lat=lat, level='推测', **k)
places = {
    '_note': '坐标为今经纬度近似（推测）。长江、汉水按今河道画，汉代河道与今不尽相同；乌林、赤壁隔江相对，为看清楚略微拉开。hidden 的是水面或营地的落脚点，不画城、不标名。',
    'xinye': P('新野', 112.36, 32.52, offmap='north'),
    'fan': P('樊', 112.14, 32.10, camp='n', side='liu', minor=True),
    'xiangyang': P('襄阳', 112.14, 31.97, camp='s', side='jing'),
    'changban': P('当阳长坂', 111.80, 30.86, camp='s', site=True),
    'jiangling': P('江陵', 112.19, 30.37, camp='n', side='jing'),
    'hanjin': P('汉津', 112.60, 30.70, camp='w', minor=True, site=True),
    'huarong': P('华容', 112.90, 30.13, camp='n', minor=True),
    'xiakou': P('夏口', 114.33, 30.51, camp='s', side='liu'),
    'fankou': P('樊口', 114.86, 30.385, camp='s', minor=True, site=True),
    'chaisang': P('柴桑', 115.92, 29.67, camp='s', side='sun'),
    'baqiu': P('巴丘', 113.14, 29.40, camp='s', minor=True),
    'wulin': P('乌林', 113.54, 29.96, camp='n', site=True),
    'chibi': P('赤壁', 113.68, 29.84, camp='s', site=True),
    'yiling': P('夷陵', 111.34, 30.72, camp='n', minor=True),
    'gongan': P('公安', 112.22, 30.01, camp='s', minor=True),
    'poyang': P('鄱阳', 116.6, 29.3, offmap='east'),
    'w_fan': P('', 112.15, 32.035, hidden=True), 'w_hanjin': P('', 112.61, 30.672, hidden=True), 'w_hanmid': P('', 113.29, 30.43, hidden=True),
    'w_xiakou': P('', 114.29, 30.565, hidden=True), 'w_fankou': P('', 114.88, 30.415, hidden=True), 'w_chaisang': P('', 115.9, 29.735, hidden=True),
    'w_jl': P('', 112.215, 30.29, hidden=True), 'w_mid': P('', 113.615, 29.898, hidden=True), 'w_wulin': P('', 113.585, 29.905, hidden=True),
    'w_chibi': P('', 113.65, 29.895, hidden=True), 'w_yiling': P('', 111.36, 30.63, hidden=True), 'w_down': P('', 114.02, 30.07, hidden=True),
    'jl_n': P('', 112.34, 30.42, hidden=True), 'cb_east': P('', 112.0, 30.8, hidden=True), 'jl_north': P('', 112.2, 30.62, hidden=True), 'chibi_rear': P('', 113.82, 29.9, hidden=True),
}
roads = [['fan', 'xiangyang'], ['xiangyang', 'changban'], ['changban', 'jiangling'], ['changban', 'hanjin'], ['xiangyang', 'hanjin'], ['jiangling', 'huarong'], ['huarong', 'wulin'], ['jiangling', 'yiling'], ['hanjin', 'jiangling']]
geo = [
    {'name': '江', 'cls': 'river', 'river': 'jiang', 'at': [0.2, 0.47, 0.69, 0.9]},
    {'name': '汉水', 'cls': 'river', 'river': 'han', 'at': [0.3, 0.75]},
    {'name': '沮水', 'cls': 'river sm', 'river': 'ju', 'at': [0.25]},
    {'name': '云梦泽', 'cls': 'river', 'pts': [[113.05, 30.18]]}, {'name': '洞庭', 'cls': 'river sm', 'pts': [[112.92, 29.27]]},
    {'name': '荆山', 'cls': 'mount', 'pts': [[111.45, 31.5]]}, {'name': '大别山', 'cls': 'mount', 'pts': [[115.2, 31.3]]},
    {'name': '桐柏山', 'cls': 'mount', 'pts': [[113.4, 32.1]]}, {'name': '幕阜山', 'cls': 'mount', 'pts': [[114.5, 29.4]]},
]
T = lambda name, side, size, **k: dict(name=name, side=side, size=size, **k)
tokens = {
    'cao_main': T('曹操', 'cao', 5, lead=['caocao'], canopy=True, note='自称水军八十万；周瑜估算北军十五六万、荆州降军七八万（据江表传）'),
    'liucong': T('刘琮', 'jing', 3, start='xiangyang', lead=['liucong'], note='荆州牧刘表少子'),
    'liubei': T('刘备', 'liu', 2, start='fan', lead=['liubei'], canopy=True),
    'guanyu': T('关羽', 'liu', 2, lead=['guanyu_foot'], boat=True, note='船数百艘（据先主传）'),
    'liuqi': T('刘琦', 'liu', 2, start='xiakou', lead=['liuqi'], note='江夏太守　众万余人（据先主传）'),
    'lusu': T('鲁肃', 'sun', 0, lead=['lusu']),
    'zhugeliang': T('诸葛亮', 'liu', 0, lead=['zhugeliang'], boat=True),
    'sunquan': T('孙权', 'sun', 3, start='chaisang', lead=['sunquan'], canopy=True),
    'zhouyu': T('周瑜 程普', 'sun', 4, lead=['zhouyu', 'chengpu'], boat=True, note='水军三万（据诸葛亮传）'),
    'cao_fleet': T('曹军战船', 'cao', 4, lead=['officer_cao'], boat=True, note='船舰首尾相接（据周瑜传）'),
    'xinshi': T('黄盖信使', 'sun', 0, lead=['envoy'], boat=True),
    'huanggai': T('黄盖', 'sun', 2, lead=['huanggai'], boat='fire', note='蒙冲斗舰数十艘，实以薪草（据周瑜传）'),
    'caoren': T('曹仁 徐晃', 'cao', 3, lead=['caoren', 'xuhuang']),
    'yuejin': T('乐进', 'cao', 2, lead=['yuejin']),
    'ganning': T('甘宁', 'sun', 1, lead=['ganning'], boat=True, note='仅满千人（据甘宁传）'),
    'caoren_d': T('曹仁别军', 'cao', 2, lead=['officer_cao'], note='五六千人（据甘宁传）'),
    'lingtong': T('凌统', 'sun', 1, lead=['lingtong'], boat=True),
}

acts = []
def act(id, title, date, seg, light, cause, beats): acts.append(dict(id=id, title=title, date=date, seg=seg, light=light, cause=cause, beats=beats))

act('prologue', '曹操南下', '建安十三年（208）七月至九月', '十三年秋', 'overcast', '曹操平定了北方，回过头来，把矛头指向南边的荆州。', [
    B('建安十三年正月，收拾完袁家、平定了北方的曹操回到邺城，干的第一件事是挖池子。池子叫玄武池，用处只有一个：练水军。下一个要打谁，就像秃子头上的虱子。', 'wudi', '十三年春正月，公還鄴，作玄武池以肄舟師', map='wide'),
    B('七月，曹操带兵南下打荆州。八月，荆州牧刘表很识趣，病死了。小儿子刘琮接班，守在襄阳。寄人篱下的刘备驻在汉水北岸的樊城，替刘家看大门。', 'wudi', '秋七月，公南征劉表。八月，表卒，其子琮代，屯襄陽，劉備屯樊', map='mid:xiangyang'),
    B('刘琮手下一致建议：投降。傅巽问他：“您觉得自己比刘备怎么样？”刘琮很诚实：“不如。”傅巽说：“刘备挡不住曹操，您保不住荆州；刘备挡得住，他还肯给您打工吗？”', 'liubiao', '誠以劉備不足禦曹公乎，則雖保楚之地，不足以自存也；誠以劉備足禦曹公乎，則備不爲將軍下也', map='field:xiangyang'),
    B('这道题怎么选都是输。九月，曹军到了新野，刘琮派人迎降。偌大一个荆州，一仗没打，换了主人。', 'wudi', '九月，公到新野，琮遂降', map='fit:xinye,xiangyang',
      moves=[mv('cao_main', at='xinye'), mv('cao_main', to='fan', stop=0.4, delay=0.5), mv('liucong', side='cao', delay=5)]),
])
act('changban', '长坂', '建安十三年九月', '九月', 'overcast', '刘琮投降，没敢告诉刘备。等刘备发觉，曹军已经近在眼前，他只能往南跑。', [
    B('最惨的是刘备：老板投降了，没人通知他。等曹军到了宛城他才知道，赶紧往南跑。路过襄阳，诸葛亮劝他顺手拿下刘琮、占了荆州。刘备说：“我不忍心。”', 'xianzhu', '過襄陽，諸葛亮說先主攻琮，荊州可有。先主曰：「吾不忍也。」', map='mid:xiangyang',
      moves=[mv('liubei', to='xiangyang', stop=0.8, cross=True)]),
    B('刘备跑路和别人不一样：荆州的官吏百姓成群结队跟着他，到当阳时已有十多万人、几千辆车，一天只能挪十几里。他另派关羽带几百条船走汉水，约好江陵见。', 'xianzhu', '比到當陽，眾十餘萬，輜重數千兩，日行十餘里，別遣關羽乘船數百艘，使會江陵', map='fit:xiangyang,changban,hanjin',
      moves=[mv('liubei', size=4, note='众十余万　辎重数千辆（据先主传）'), mv('liubei', to='changban', slow=True, stop=0.82), mv('guanyu', at='w_fan'), mv('guanyu', to='w_hanjin', river='han', slow=True, stop=0.55, delay=1)]),
    B('有人急了：丢下百姓，快去占江陵吧！刘备说：“成大事要以人为本。人家来投奔我，我怎么忍心丢下！”于是队伍继续一天挪十几里。', 'xianzhu', '夫濟大事必以人為本，今人歸吾，吾何忍棄去'),
    B('江东的孙权也盯着荆州。刘表一死，鲁肃马上申请出差：名义是吊丧，实际是探虚实。他刚到夏口，听说曹操已经南下，干脆日夜兼程，直接去找刘备。', 'lusu', '到夏口，聞曹公已向荊州，晨夜兼道', map='wide',
      moves=[mv('lusu', at='chaisang'), mv('lusu', to='xiakou', river='jiang', boat=True, delay=0.6), mv('lusu', to='hanjin', boat=False, fast=True, stop=0.6)]),
    B('江陵存着大批军用物资，曹操怕被刘备抢了先，扔下辎重，轻装赶到襄阳。一听刘备已经过去，他亲自带五千精骑猛追，一天一夜跑了三百多里，在当阳长坂追上了。', 'xianzhu', '曹公將精騎五千急追之，一日一夜行三百餘里，及於當陽之長坂', map='fit:xiangyang,changban',
      moves=[mv('cao_main', to='xiangyang', fast=True, cross=True), mv('liucong', gone=True, delay=3), mv('cao_main', size=2, note='精骑五千（据先主传）'), mv('liubei', to='changban', delay=3, fast=True), mv('cao_main', to='changban', fast=True, stop=0.93)],
      fx=[dict(type='battle', at='changban', delay=9, dur=6)]),
    B('一天十几里，碰上一天三百里，就像小学数学题一样没有悬念。曹军骑兵冲进人群。刘备又一次丢下老婆孩子，和诸葛亮、张飞、赵云等几十人逃走。百姓和车辆大都落到曹军手里。', 'xianzhu', '先主棄妻子，與諸葛亮、張飛、趙雲等數十騎走，曹公大獲其人眾輜重', map='field:changban', hold=11,
      moves=[mv('liubei', size=1, note='数十骑走（据先主传）'), mv('lusu', to='cb_east', fast=True), mv('liubei', to='cb_east', fast=True, delay=1.5)]),
    B('乱军里有人往回冲：赵云。他怀里抱着刘备的幼子，一路护着甘夫人，硬是把母子俩都带了出来。这个孩子，就是后来的后主刘禅。', 'zhaoyun', '雲身抱弱子，即後主也，保護甘夫人，即後主母也，皆得免難', hold=11),
    B('断后的是张飞，手下二十个骑兵。他守在河边，把桥拆了，瞪着眼、横着矛，拿着大喇叭大喊：“我就是张益德，过来决一死战！”对面的曹军，没有一个敢动。', 'zhangfei', '飛據水斷橋，瞋目橫矛曰：「身是張益德也，可來共決死！」敵皆無敢近者', hold=13),
    B('就在这兵荒马乱的长坂，鲁肃找到了刘备。他转达孙权的意思：咱们联手吧。刘备非常高兴，这大概是他这些天听到的唯一一个好消息。', 'lusu', '到當陽長阪，與備會，宣騰權旨，及陳江東強固，勸備與權並力。備甚歡悅', map='field:cb_east'),
    B('刘备斜插向东，赶到汉津渡口，正好接上关羽的船队。过了汉水，又遇上刘表的长子、江夏太守刘琦带一万多人来接。几路人马凑到一起，到了夏口。', 'xianzhu', '先主斜趨漢津，適與羽船會，得濟沔，遇表長子江夏太守琦眾萬餘人，與俱到夏口', map='fit:changban,hanjin,xiakou',
      moves=[mv('liubei', to='hanjin', fast=True), mv('lusu', to='hanjin', fast=True, delay=0.4), mv('guanyu', to='w_hanjin', river='han', fast=True), mv('liuqi', to='w_hanmid', river='han', boat=True, delay=1),
             mv('lusu', gone=True, delay=4.2), mv('liubei', to='xiakou', river='han', boat=True, delay=5), mv('guanyu', to='w_xiakou', river='han', delay=5.4), mv('liuqi', to='xiakou', river='han', delay=7.5), mv('liuqi', boat=False, delay=13.6), mv('liubei', boat=False, delay=11.1),
             mv('liubei', size=2, note='与关羽水军共约万人（据诸葛亮传）', delay=11.2)]),
    B('曹操没有再追，转头南下占了江陵。刘表攒了多年的水军和战船，全成了他的。自己挖池子练的水军还没用上，现成的先到手了。', 'zhouyu', '劉琮舉眾降，曹公得其水軍，船步兵數十萬', map='fit:changban,jiangling,hanjin',
      moves=[mv('cao_main', to='jiangling'), mv('cao_main', size=5, note='自称水军八十万；周瑜估算北军十五六万、荆州降军七八万（据江表传）', delay=6)]),
])
act('alliance', '孙刘联手', '建安十三年冬', '冬', 'overcast', '曹操拿下荆州，下一个就是江东。是打还是降，孙权得拿个主意。', [
    B('到了夏口，诸葛亮对刘备说：“事情急了，让我去向孙将军求救。”他跟着鲁肃顺江东下。孙权这时带兵驻在柴桑，正在看风向：谁赢，再说。', 'zhuge', '事急矣，請奉命求救於孫將軍……時權擁軍在柴桑，觀望成敗', map='fit:xiakou,chaisang',
      moves=[mv('zhugeliang', at='w_xiakou'), mv('zhugeliang', to='w_chaisang', river='jiang', delay=1.2), mv('zhugeliang', gone=True, delay=7.6)]),
    B('诸葛亮见了孙权，不求人，先激将：“您打得过曹操，就早点翻脸；打不过，何不趁早投降？”孙权反问：“那刘豫州怎么不降？”“他是汉室后代，事不成是天意，怎能给人当手下！”', 'zhuge', '若能以吳、越之眾與中國抗衡，不如早與之絕', map='field:chaisang', hold=14),
    B('孙权腾地站了起来：“我不能拿整个江东、十万兵马去听别人摆布！”火候到了，诸葛亮这才开始算账：我们还有两万人；曹军远道而来，早累垮了；北方人，不会打水仗。', 'zhuge', '吾不能舉全吳之地，十萬之眾，受制於人', hold=13),
    B('偏偏这时候，曹操的信到了，客气得吓人：“我带了八十万水军，想和将军在吴地一起打打猎。”孙权拿给众人看，满座的人脸都白了。张昭带头表态：迎接曹公吧。', 'jb_wuzhu', '今治水军八十万众，方与将军会猎於吴', hold=13),
    B('只有鲁肃不吭声。孙权起身去更衣，他追到屋檐下，说了句大实话：“我鲁肃投降，回去照样有官做；将军您投降，打算去哪儿上班？”孙权叹气：“你说的，正是我想的。”', 'lusu', '今肅可迎操耳，如將軍，不可也', hold=14),
    B('鲁肃又劝他把周瑜叫回来。周瑜一进门就说：“曹操名为汉相，实为汉贼。北方人扔下马来坐船，天又冷，水土不服，非病不可。给我三万精兵，我去打垮他！”', 'zhouyu', '瑜請得精兵三萬人，進住夏口，保為將軍破之', hold=14),
    B('孙权拔出刀，一刀砍在面前的桌案上：“谁再敢说迎接曹操，就跟这张桌子一样！”散会。', 'jb_zhouyu', '權拔刀斫前奏案曰：「諸將吏敢復有言當迎操者，與此案同！」', hold=10),
    B('周瑜、程普任左右都督，鲁肃出谋划策，三万水军逆江而上，去和刘备会合。', 'zhuge', '即遣周瑜、程普、魯肅等水軍三萬，隨亮詣先主，并力拒曹公', map='fit:xiakou,chaisang',
      moves=[mv('zhouyu', at='w_chaisang'), mv('zhouyu', to='w_fankou', river='jiang', stop=0.55, delay=1)]),
])
act('meet', '相遇赤壁', '建安十三年冬', '冬', 'overcast', '周瑜的船队逆江而上，曹操的船队顺江而下，两边在赤壁迎头撞上。', [
    B('刘备听了鲁肃的主意，把营地往东挪到樊口，天天派人到江边张望，望眼欲穿。这天哨兵跑来报告：周瑜的船到了！', 'jb_xianzhu', '備從魯肅計，進住鄂縣之樊口……日遣邏吏於水次候望權軍。吏望見瑜船，馳往白備', map='fit:xiakou,fankou,chaisang',
      moves=[mv('liubei', to='fankou', river='jiang', boat=True), mv('liubei', boat=False, delay=6), mv('zhouyu', to='w_fankou', river='jiang', delay=3)]),
    B('刘备坐小船去见周瑜，开口就问：“带了多少兵？”“三万。”刘备说：“可惜少了点。”周瑜说：“够用了。您就在边上看我怎么打败他。”', 'jb_xianzhu', '瑜曰：「三萬人。」備曰：「恨少。」瑜曰：「此自足用，豫州但觀瑜破之。」', map='field:fankou', hold=14),
    B('另一头，曹操从江陵出发，战船顺江东下。谋士贾诩劝他：荆州刚到手，先消化消化，不用急着打江东。曹操没听。不听劝这个毛病，当年的袁绍也有。', 'jiaxu', '太祖破荊州，欲順江東下……太祖不從，軍遂無利', map='fit:jiangling,baqiu,wulin',
      moves=[mv('cao_main', to='baqiu', river='jiang', boat=True, slow=True)]),
    B('周瑜、程普的船队带着刘备的人马逆流而上，在赤壁和曹军迎头撞上。', 'wuzhu', '瑜、普為左右督，各領萬人，與備俱进，遇於赤壁', map='fit:xiakou,chibi,baqiu',
      moves=[mv('zhouyu', to='w_down', river='jiang', slow=True), mv('liubei', to='w_down', river='jiang', boat=True, slow=True, delay=1.2, stop=0.86), mv('cao_main', to='w_mid', river='jiang', delay=6), mv('zhouyu', to='w_chibi', river='jiang', delay=9.2), mv('liubei', to='chibi_rear', delay=10.5, fast=True), mv('liubei', boat=False, delay=14.5)]),
    B('周瑜说中了：曹军里已经闹起了疫病。头一仗曹军就吃了亏，退到北岸的乌林扎营；周瑜的船队停在南岸。两军隔着长江，大眼瞪小眼。', 'zhouyu', '時曹公軍眾已有疾病，初一交戰，公軍敗退，引次江北。瑜等在南岸', map='mid:w_mid',
      moves=[mv('cao_main', to='wulin', delay=5, fast=True), mv('cao_main', boat=False, delay=9), mv('cao_fleet', at='w_wulin', delay=9)], fx=[dict(type='battle', at='w_mid', delay=0.5, dur=5)]),
])
act('plan', '黄盖献计', '建安十三年冬', '冬', 'overcast', '曹军人多，耗下去对周瑜不利。老将黄盖想出了一个办法。', [
    B('老将黄盖来找周瑜：“敌人多、我们少，耗下去不行。我看曹军的船一条接一条、头尾相连，放一把火，就能把他们烧跑。”', 'zhouyu', '今寇眾我寡，難與持久。然觀操軍船艦，首尾相接，可燒而走也', map='field:chibi', hold=13),
    B('说干就干。他们挑出几十条蒙冲、斗舰，装满柴草，浇上油，外面裹上布幔，船头插上牙旗，看着像模像样。每条大船后面再拴一条小快船，放完火好跑。', 'zhouyu', '乃取蒙沖鬥艦數十艘，實以薪草，膏油灌其中。裹以帷幕，上建牙旗……又豫備走舸，各系大船後', hold=13),
    B('黄盖先给曹操写了封信：我要投降。曹操亲自盘问送信的人，说：“我就怕你们骗我。黄盖要是真心来降，封赏一定比谁都高。”嘴上说怕，心里已经信了。', 'jb_zhouyu', '但恐汝詐耳。蓋若信實，當授爵賞，超於前後也', map='mid:w_mid',
      moves=[mv('xinshi', at='w_chibi'), mv('xinshi', to='w_wulin', delay=0.8), mv('xinshi', to='w_chibi', delay=9), mv('xinshi', gone=True, delay=15.2)]),
])
act('fire', '火烧乌林', '建安十三年冬', '冬', 'harsh', '诈降的信送到了，火船也备好了。到了约定的那天，江上刮起了大风。', [
    B('这一天，东南风刮得正急。黄盖带着十条火船走在最前面，船到江心，一齐升帆。', 'jb_zhouyu', '時東南風急，因以十艦最著前，中江舉帆', map='mid:w_mid',
      moves=[mv('huanggai', at='w_chibi'), mv('huanggai', to='w_wulin', stop=0.45, delay=1.5)]),
    B('黄盖让士兵齐声大喊：“投降啦！”曹军官兵全跑出营来看热闹，伸长脖子，指指点点：瞧，黄盖来投降了。', 'zhouyu', '曹公軍吏士皆延頸觀望，指言蓋降', map='field:w_wulin', hold=11),
    B('离曹营还有二里多，各船同时点火。风大，火猛，船像箭一样扎进了曹军的船阵。热闹看不成了。', 'jb_zhouyu', '去北軍二里餘，同時發火，火烈風猛，往船如箭', hold=11,
      moves=[mv('huanggai', to='w_wulin', fast=True), mv('huanggai', gone=True, delay=4.5)], fx=[dict(type='fire', at='w_wulin', big=True, delay=4)]),
    B('曹军的船是头尾相连的，一条着了，下一条也跑不掉。火烧完了船，又烧上了岸，营寨也着了。转眼间浓烟烈火遮住了天，烧死、淹死的人和马，数都数不清。', 'zhouyu', '時風盛猛，悉延燒岸上營落。頃之。煙炎張天，人馬燒溺死者甚眾', hold=12,
      moves=[mv('cao_fleet', gone=True, delay=6)], fx=[dict(type='fire', at='wulin', big=True, delay=3)]),
    B('周瑜带着精兵紧跟在后面，战鼓擂得震天响。曹军全线崩溃。', 'jb_zhouyu', '瑜等率輕銳尋繼其後，雷鼓大進，北軍大壞，曹公退走', hold=11,
      moves=[mv('zhouyu', to='w_wulin', fast=True)]),
    B('混战里，黄盖中了箭，掉进冰冷的江里。吴军把他捞上来，没认出是谁，随手扔在厕所里。黄盖拼尽力气喊了一声韩当。韩当一听：“是公覆！”流着泪给他换下湿衣，命才保住。', 'wushu', '蓋爲流矢所中，時寒墮水，爲吳軍人所得，不知其蓋也，置廁牀中。蓋自彊以一聲呼韓當', hold=15),
])
act('huarong', '华容道', '建安十三年冬', '冬', 'overcast', '船烧光了。曹操只能丢下水路，带着残兵从陆上往江陵退。', [
    B('曹操把剩下的船也烧了，带兵从华容道步行往回撤。这条路要穿过一大片沼泽，到处是烂泥，根本没法走，天上还刮着大风。屋漏偏逢连夜雨。', 'shanyang', '引軍從華容道步歸，遇泥濘，道不通，天又大風', map='fit:wulin,huarong,jiangling',
      moves=[mv('cao_main', size=3, note='士卒饥疫，死者大半（据吴主传）'), mv('cao_main', to='huarong', rout=True, slow=True, stop=0.9)]),
    B('曹操下令：瘦弱的兵去背草填路。路是填出来了，骑兵勉强过去了，那些背草的兵却被人马踩倒，陷在泥里，死了很多。', 'shanyang', '悉使羸兵負草填之，騎乃得過。羸兵爲人馬所蹈藉，陷泥中，死者甚衆', map='field:huarong', hold=13),
    B('好不容易走出来，曹操居然笑了。将领们一头雾水。他说：“刘备算是我的对手，就是脑子慢了半拍。他要是早点在这儿放把火，咱们一个都活不了。”', 'shanyang', '劉備，吾儔也。但得計少晚；向使早放火，吾徒無類矣', hold=13),
    B('刘备随后赶到，果然放了一把火。可惜，曹操已经走远了。慢的这半拍，曹操算得很准。', 'shanyang', '備尋亦放火而無所及', map='fit:wulin,huarong,jiangling',
      moves=[mv('cao_main', to='jiangling', via=['huarong']), mv('liubei', to='huarong', cross=True, stop=0.86, delay=1.5)], fx=[dict(type='fire', at='huarong', delay=7.5, dur=7)]),
    B('刘备和周瑜水陆并进，一路追到南郡。曹军又饿又病，死了一大半。曹操留下曹仁、徐晃守江陵，乐进守襄阳，自己回了北方。去吴地打猎的事，从此没人再提。', 'wuzhu', '士卒饑疫，死者大半。備、瑜等復追至南郡。曹公遂北還，留曹仁、徐晃於江陵，使樂進守襄陽', map='fit:xiangyang,jiangling,wulin',
      moves=[mv('zhouyu', to='w_jl', river='jiang'), mv('liubei', to='gongan', stop=0.9, delay=0.8, cross=True), mv('caoren', at='jiangling', delay=3), mv('cao_main', to='xiangyang', delay=6), mv('yuejin', at='xiangyang', delay=11.5), mv('cao_main', to='xinye', delay=12.2, cross=True), mv('cao_main', gone=True, delay=18.2)]),
])
act('jiangling', '争夺江陵', '建安十三年冬至十四年（209）', '十三年冬至十四年', 'overcast', '曹操走了，江陵还在曹仁手里。周瑜要把它拿下来。', [
    B('赤壁打完了，仗还没完。周瑜、程普追到南郡，和守江陵的曹仁隔着长江对峙。', 'zhouyu', '瑜與程普又進南郡，與仁相對，各隔大江', map='mid:jiangling'),
    B('吴军几千人的先头部队刚到城下，曹仁派部将牛金带三百人出城挑战。三百对几千，结果毫无意外：被团团围住。城上的人脸都吓白了。', 'caoren', '乃募得三百人，遣部曲將牛金逆與挑戰。賊多，金眾少，遂爲所圍', map='field:jiangling', hold=12),
    B('曹仁喊人牵马。长史陈矫拉住他，他甩开，披甲上马，只带几十个骑兵冲进重围，把牛金捞了出来；一看还有人没出来，掉头又杀进去一趟。陈矫他们服了：“将军真是天人！”', 'caoren', '仁復直還突之，拔出金兵，亡其數人，賊眾乃退……乃叹曰：「將軍真天人也！」', hold=15),
    B('甘宁出了个主意：去拿下上游的夷陵。他一到就占了城，手下加上新收的兵，刚满一千人。曹仁立刻分出五六千人把他围了。出主意的人，把自己搭了进去。', 'ganning', '時手下有數百兵，并所新得，僅滿千人。曹仁乃令五六千人圍寧', map='fit:yiling,jiangling',
      moves=[mv('ganning', at='w_jl'), mv('ganning', to='w_yiling', river='jiang', delay=0.6), mv('ganning', to='yiling', fast=True, boat=False, delay=6.8), mv('caoren_d', at='jiangling', delay=8), mv('caoren_d', to='yiling', stop=0.9, delay=8.6)],
      fx=[dict(type='battle', at='yiling', delay=15, dur=5)]),
    B('曹军搭起高楼，往城里射箭，箭像下雨一样。士兵们吓得不行，只有甘宁照常有说有笑，好像被围的不是他。', 'ganning', '敵設高樓，雨射城中，士衆皆懼，惟寧談笑自若', map='mid:yiling', fx=[dict(type='arrows', at='yiling', delay=0.5, dur=9)]),
    B('甘宁派人求救。将领们都说兵少、分不开。吕蒙说：“留凌统守营，我陪您去，他撑十天没问题。”周瑜赶到夷陵，当天就打赢了。曹军连夜逃走，还丢下三百匹马。', 'lvmeng', '留凌公績，蒙與君行，解圍釋急，勢亦不久，蒙保公績能十日守也', map='fit:yiling,jiangling',
      moves=[mv('lingtong', at='w_jl'), mv('zhouyu', to='w_yiling', river='jiang', delay=1.5), mv('caoren_d', to='jiangling', rout=True, delay=8.5, fast=True), mv('caoren_d', gone=True, delay=12.5), mv('zhouyu', to='w_jl', river='jiang', delay=10), mv('ganning', to='w_jl', river='jiang', boat=True, delay=10.6), mv('ganning', gone=True, delay=16.6), mv('lingtong', gone=True, delay=16.6)],
      fx=[dict(type='battle', at='yiling', delay=6.5, dur=3.5)]),
    B('周瑜回师渡到北岸，和曹仁约好日子决战。他亲自骑马冲阵，被一支流箭射中右肋，伤得很重，只好退回营里。', 'zhouyu', '瑜親跨馬擽陳，會流矢中右脅，瘡甚，便還', map='field:jl_n', hold=13,
      moves=[mv('zhouyu', to='jl_n', boat=False, fast=True)]),
    B('曹仁听说周瑜起不来床了，马上带兵到阵前叫战。周瑜硬撑着爬起来，到各营走了一圈，给将士们鼓劲。曹仁一看：谣言害死人，这不是好好的吗？收兵。', 'zhouyu', '後仁聞瑜臥未起，勒兵就陳。瑜乃自興，案行軍營，激揚吏士，仁由是遂退', hold=13),
    B('两军对峙了一年多，死伤都很重。关羽又在北边截断了曹仁的退路。建安十四年，曹仁终于撑不住，弃城北走。', 'wuzhu', '十四年，瑜、仁相守歲余，所殺傷甚眾。仁委城走', map='fit:xiangyang,jiangling',
      moves=[mv('guanyu', boat=False), mv('guanyu', to='jl_north', delay=0.5, fast=True, cross=True), mv('caoren', to='xiangyang', delay=7, rout=True), mv('guanyu', to='gongan', stop=0.85, delay=12, cross=True), mv('caoren', gone=True, delay=13)]),
])
act('epilogue', '鼎足之势', '建安十四年（209）', '十四年', 'harsh', '一把火，烧掉了曹操一口气统一天下的机会。', [
    B('孙权任命周瑜做南郡太守，驻在江陵。刘备驻在长江对岸的公安，又向南收了武陵、长沙、桂阳、零陵四个郡。跑了半辈子的人，总算有了自己的地盘。', 'wuzhu', '權以瑜為南郡太守。劉備表權行車騎將軍，領徐州牧。備領荊州牧，屯公安', map='fit:jiangling,gongan,baqiu',
      moves=[mv('zhouyu', to='jiangling'), mv('liubei', to='gongan', fast=True), mv('liubei', size=3, note='领荆州牧　屯公安（据吴主传）', delay=5)]),
    B('曹操后来给孙权写信，还在嘴硬：“赤壁那一仗，正赶上闹瘟疫，是我自己烧了船撤退的，白白让周瑜得了这个名声。”', 'jb_zhouyu', '赤壁之役，值有疾病，孤燒船自退，橫使周瑜虛獲此名', map='wide'),
    B('诸葛亮当初在柴桑对孙权说过：“曹军一败，必定退回北方。这样荆州和东吴的势力就强了，三足鼎立的局面也就成了。”后来的事，和他说的一模一样。', 'zhuge', '操軍破，必北還，如此則荊、吳之勢彊，鼎足之形成矣', map='wide', hold=10, follow=False,
      moves=[mv('guanyu', to='jl_north', cross=True, slow=True)]),
])

stages = [
    dict(id='changban', act='changban', b0=5, b1=7, place='changban', cz=-1.6),
    dict(id='chaisang', act='alliance', b0=1, b1=6, place='chaisang', cz=-1.2, cams=[[0, 0, 0, 1, 0], [2.0, 0, 0.5, 0.9, -8], [4.0, 0, 0, 1, 0]]),
    dict(id='fankou', act='meet', b0=1, b1=1, place='w_fankou', cz=-1.5),
    dict(id='huanggai', act='plan', b0=0, b1=1, place='chibi', cz=-1.0),
    # cams：戏台分镜 [τ, dx, dz, 距离倍数, 朝向°]，开场全台，火起时推近、侧过一点
    dict(id='fire', act='fire', b0=1, b1=5, place='w_wulin', cz=-2.0, cams=[[0, 0, 0, 1, 0], [1.6, 0.8, 0, 0.88, 12], [3.4, 0, 0, 1, -8]]),
    dict(id='huarong', act='huarong', b0=1, b1=2, place='huarong', cams=[[0, 0, 0, 1, 10], [1.0, 0, 0, 0.92, -6]]),
    dict(id='niujin', act='jiangling', b0=1, b1=2, place='jiangling', cz=-4.4),
    dict(id='zhouyu', act='jiangling', b0=6, b1=7, place='jl_n', cz=-2.4),
]
marks = [['刘琮降', 'prologue', 3], ['长坂追击', 'changban', 4], ['据水断桥', 'changban', 7], ['到夏口', 'changban', 9], ['诸葛亮使吴', 'alliance', 1], ['拔刀斫案', 'alliance', 6],
         ['樊口会师', 'meet', 1], ['初战赤壁', 'meet', 4], ['黄盖献计', 'plan', 0], ['诈降书', 'plan', 2], ['火烧乌林', 'fire', 2], ['华容道', 'huarong', 1], ['曹操北还', 'huarong', 4],
         ['曹仁救牛金', 'jiangling', 2], ['夷陵解围', 'jiangling', 5], ['周瑜中箭', 'jiangling', 6], ['曹仁弃城', 'jiangling', 8]]
edges = [
    dict(name='宛 · 许（曹操）', side='cao', dir='north', lon=112.36, from_=['prologue', 0], to=['changban', 0]),
    dict(name='鄱阳（周瑜出使在外）', side='sun', dir='east', lat=29.45, from_=['alliance', 0], to=['alliance', 7]),
    dict(name='武陵 长沙 桂阳 零陵', side='liu', dir='south', lon=112.0, from_=['epilogue', 0], to=None),
    dict(name='曹操北还', side='cao', dir='north', lon=112.36, from_=['huarong', 4], to=['jiangling', 1]),
]
major = ['xiangyang', 'jiangling', 'xiakou', 'chaisang', 'wulin', 'chibi', 'changban']
forces = {
    'cao_claim': {'value': '水军八十万（曹操书信自称）', 'src': 'jb_wuzhu', 'quote': '今治水军八十万众，方与将军会猎於吴'},
    'cao_est': {'value': '北军十五六万，荆州降军七八万（周瑜估算）', 'src': 'jb_zhouyu', 'quote': '彼所將中國人，不過十五六萬，且軍已久疲，所得表眾，亦極七八萬耳'},
    'wu': {'value': '水军三万', 'src': 'zhuge', 'quote': '即遣周瑜、程普、魯肅等水軍三萬'},
    'liu': {'value': '刘备、关羽约万人，刘琦不下万人', 'src': 'zhuge', 'quote': '今戰士還者及關羽水軍精甲萬人，劉琦合江夏戰士亦不下萬人'},
    'cao_cav': {'value': '精骑五千', 'src': 'xianzhu', 'quote': '曹公將精騎五千急追之'},
    'liu_refugee': {'value': '众十余万，辎重数千辆', 'src': 'xianzhu', 'quote': '眾十餘萬，輜重數千兩'},
    'ganning': {'value': '仅满千人', 'src': 'ganning', 'quote': '僅滿千人'}, 'niujin': {'value': '三百人', 'src': 'caoren', 'quote': '乃募得三百人'},
    'guanyu_cut': {'value': '关羽绝北道', 'src': 'litong', 'quote': '刘备与周瑜围曹仁於江陵，别遣关羽绝北道'},
}

# ───── 打磨层：季节、天光、行动牌、震动（2026-12 第三轮）─────
A = {a['id']: a for a in acts}
# 季节：cold 是南方不下雪的冬天。赤壁在冬天（黄盖落水“时寒”）；江陵相持一年多，季节按时间往后排（推想）
for id, se in dict(prologue='autumn', changban='autumn', alliance='cold', meet='cold', plan='cold', fire='cold', huarong='cold', jiangling='cold', epilogue='autumn').items(): A[id]['season'] = se
for i, se in {3: 'spring', 4: 'spring', 5: 'spring', 6: 'summer', 7: 'summer', 8: 'autumn'}.items(): A['jiangling']['beats'][i]['season'] = se
# 天光：day 阴天、sunny 晴、dusk 黄昏、dawn 拂晓、night 夜。史书没写时辰的属画面推想
for id, li in dict(prologue='sunny', changban='day', alliance='day', meet='day', plan='night', fire='dusk', huarong='day', jiangling='day', epilogue='sunny').items(): A[id]['light'] = li
A['changban']['beats'][4]['light'] = 'dusk'       # 一日一夜急追
for i in (5, 6, 7): A['changban']['beats'][i]['light'] = 'dawn'
A['changban']['beats'][8]['light'] = 'day'
A['alliance']['beats'][6]['light'] = 'dusk'       # 拔刀斫案
A['alliance']['beats'][7]['light'] = 'day'
A['plan']['beats'][2]['light'] = 'day'
for i in (3, 4, 5): A['fire']['beats'][i]['light'] = 'night'  # 烟炎张天，烧到夜里
A['huarong']['beats'][0]['light'] = 'dawn'
for b in A['fire']['beats']: b['wind'] = -1.2      # 东南风急：飘的东西往西北去
for b in A['huarong']['beats'][:3]: b['wind'] = -0.8
# 行动牌：行军时牌子上写“去做什么”（不超过七个字），then 是到了以后“在做什么”
def tag(act, beat, id, nth, text, then=None):
    ms = [m for m in A[act]['beats'][beat].get('moves', []) if m['id'] == id and ('to' in m or 'at' in m)]
    m = ms[nth]; m['tag'] = text
    if then: m['then'] = then
for a in [
    ('prologue', 3, 'cao_main', 1, '大军南下', '刘琮迎降'),
    ('changban', 0, 'liubei', 0, '弃樊城南撤'), ('changban', 1, 'liubei', 0, '带百姓南撤'), ('changban', 1, 'guanyu', 1, '走汉水 约会江陵'),
    ('changban', 3, 'lusu', 1, '吊丧 探虚实'), ('changban', 3, 'lusu', 2, '兼程迎刘备'),
    ('changban', 4, 'cao_main', 0, '轻装急进'), ('changban', 4, 'cao_main', 1, '五千精骑急追'),
    ('changban', 5, 'liubei', 0, '数十骑逃走'),
    ('changban', 9, 'liubei', 0, '斜趋汉津'), ('changban', 9, 'guanyu', 0, '船队接应'), ('changban', 9, 'liuqi', 0, '带万人接应'), ('changban', 9, 'liubei', 1, '同往夏口'), ('changban', 9, 'guanyu', 1, '同往夏口'),
    ('changban', 10, 'cao_main', 0, '南下取江陵', '得荆州水军'),
    ('alliance', 0, 'zhugeliang', 1, '出使求援'), ('alliance', 7, 'zhouyu', 1, '三万水军西上'),
    ('meet', 0, 'liubei', 0, '移驻樊口'), ('meet', 0, 'zhouyu', 0, '来会刘备'),
    ('meet', 2, 'cao_main', 0, '顺江东下'),
    ('meet', 3, 'zhouyu', 0, '逆江迎敌'), ('meet', 3, 'liubei', 0, '随周瑜西进'), ('meet', 3, 'cao_main', 0, '顺流东下'), ('meet', 3, 'zhouyu', 1, '赤壁遇敌'),
    ('meet', 4, 'cao_main', 0, '初战不利 退江北', '乌林扎营'), ('meet', 4, 'cao_fleet', 0, '战船首尾相接'),
    ('plan', 2, 'xinshi', 1, '送诈降书'), ('plan', 2, 'xinshi', 2, '回报'),
    ('fire', 0, 'huanggai', 1, '十船在前 举帆'), ('fire', 2, 'huanggai', 0, '点火冲阵'), ('fire', 4, 'zhouyu', 0, '擂鼓跟进'),
    ('huarong', 0, 'cao_main', 0, '烧船步行败退'), ('huarong', 3, 'cao_main', 0, '退往江陵'), ('huarong', 3, 'liubei', 0, '追到华容'),
    ('huarong', 4, 'zhouyu', 0, '水路追到南郡'), ('huarong', 4, 'liubei', 0, '陆路追击'), ('huarong', 4, 'caoren', 0, '留守江陵'), ('huarong', 4, 'cao_main', 0, '北还'), ('huarong', 4, 'yuejin', 0, '守襄阳'),
    ('jiangling', 3, 'ganning', 1, '西取夷陵'), ('jiangling', 3, 'ganning', 2, '占城'), ('jiangling', 3, 'caoren_d', 1, '围甘宁', '围城'),
    ('jiangling', 5, 'zhouyu', 0, '救甘宁'), ('jiangling', 5, 'caoren_d', 0, '败退'), ('jiangling', 5, 'zhouyu', 1, '回师江陵'), ('jiangling', 5, 'lingtong', 0, '留守大营'),
    ('jiangling', 6, 'zhouyu', 0, '渡江决战'),
    ('jiangling', 8, 'guanyu', 0, '绝北道'), ('jiangling', 8, 'caoren', 0, '弃城北走'),
    ('epilogue', 0, 'zhouyu', 0, '进驻江陵'), ('epilogue', 0, 'liubei', 0, '屯公安'),
]: tag(*a)
SH = dict(chaisang=[5.42], fire=[2.36, 3.5])
for s in stages:
    if s['id'] in SH: s['shake'] = SH[s['id']]

for e in edges: e['from'] = e.pop('from_')
D = dict(title='赤壁之战', span='建安十三年（208）七月至十四年（209）', mapTitle='赤 壁 之 战 舆 图', mapSub='建安十三年至十四年　荆州 · 江夏 · 豫章之间',
         note='一条连贯时间轴，从头播到尾。史料原文逐字摘自《三国志》及裴松之注；演义里的草船借箭、借东风、连环计、关羽华容道放曹等情节史书无载，不采用。乌林、赤壁的具体位置及各地坐标为推测。',
         sources=sources, source_files=source_files, places=places, roads=roads, geo=geo, major=major, forces=forces, tokens=tokens, acts=acts, stages=stages, marks=marks, edges=edges)
OUT.write_text(json.dumps(D, ensure_ascii=False, indent=1))
print('beats', sum(len(a['beats']) for a in acts), 'chars', sum(len(b['text']) for a in acts for b in a['beats']))
