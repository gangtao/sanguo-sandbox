"""夷陵之战剧本数据：python3 tools/script.py 生成 yiling.json。
字幕是大白话，引文逐字摘自《三国志》（含裴注），用 tools/check_quotes.py 核对。"""
import json, pathlib
def B(text, src=None, quote=None, map=None, moves=None, fx=None, light=None, hold=None):
    b = {'text': text}
    if src: b['src'] = src; b['quote'] = quote
    for k, v in (('map', map), ('moves', moves), ('fx', fx), ('light', light), ('hold', hold)):
        if v: b[k] = v
    return b
def to(id, place, **k): return {'id': id, 'to': place, **k}
def at(id, place, **k): return {'id': id, 'at': place, **k}
def gone(id, **k): return {'id': id, 'gone': True, **k}

D = {
 'title': '夷陵之战', 'span': '建安二十四年冬（219）至章武三年夏（223）',
 'note': '一条连贯时间轴。引文逐字摘自《三国志》含裴注（GitHub alexamies/chinesenotes.com 语料）。地名经纬度为今地近似，长江等河道沿真实高程的谷底走；猇亭、马鞍山、涿乡、夷陵道、章乡、夔道的位置是推测。',
 'sources': {
  'xianzhu': '《三国志·蜀书·先主传》', 'luxun': '《三国志·吴书·陆逊传》', 'wuzhu': '《三国志·吴书·吴主传》', 'wendi': '《三国志·魏书·文帝纪》',
  'huangquan': '《三国志·蜀书·黄权传》', 'jihan': '《季汉辅臣赞》陈寿注（杨戏传）', 'maliang': '《三国志·蜀书·马良传》', 'sunhuan': '《三国志·吴书·孙桓传》',
  'zhuran': '《三国志·吴书·朱然传》', 'panzhang': '《三国志·吴书·潘璋传》', 'handang': '《三国志·吴书·韩当传》', 'yunbie': '《云别传》（赵云传裴注引）',
  'fazheng': '《三国志·蜀书·法正传》', 'zhangfei': '《三国志·蜀书·张飞传》', 'zhuge': '《三国志·蜀书·诸葛亮传》', 'guanyu': '《三国志·蜀书·关羽传》',
  'wushu': '《吴书》（陆逊传裴注引）', 'liuye': '《三国志·魏书·刘晔传》'},
 'files': {'xianzhu': '032', 'luxun': '058', 'wushu': '058', 'wuzhu': '047', 'wendi': '002', 'huangquan': '043', 'jihan': '045', 'maliang': '039', 'sunhuan': '051',
  'zhuran': '056', 'panzhang': '055', 'handang': '055', 'yunbie': '036', 'fazheng': '037', 'zhangfei': '036', 'zhuge': '035', 'guanyu': '036', 'liuye': '014'},
 'places': {
  'baidi': {'name': '白帝', 'alias': ['鱼复', '永安'], 'lon': 109.57, 'lat': 31.065, 'side': 'shu', 'bank': 'n', 'major': 1},
  'wu': {'name': '巫', 'alias': ['巫县', '巫峡'], 'lon': 109.88, 'lat': 31.095, 'side': 'wu', 'bank': 'n', 'major': 1},
  'zigui': {'name': '秭归', 'lon': 110.68, 'lat': 31.015, 'side': 'wu', 'bank': 'n', 'major': 1},
  'yilingdao': {'name': '夷陵道', 'lon': 111.06, 'lat': 30.915, 'side': None, 'bank': 'n', 'minor': 1, 'camp': 1, 'level': '推测'},
  'yiling': {'name': '夷陵', 'lon': 111.345, 'lat': 30.70, 'side': 'wu', 'bank': 'n', 'major': 1},
  'maanshan': {'name': '马鞍山', 'lon': 111.10, 'lat': 30.665, 'side': None, 'bank': 's', 'minor': 1, 'hill': 1, 'level': '推测'},
  'zhuoxiang': {'name': '涿乡', 'lon': 111.24, 'lat': 30.60, 'side': None, 'bank': 's', 'minor': 1, 'camp': 1, 'level': '推测'},
  'xiaoting': {'name': '猇亭', 'lon': 111.355, 'lat': 30.515, 'side': None, 'bank': 's', 'major': 1, 'camp': 1, 'level': '推测'},
  'yidao': {'name': '夷道', 'lon': 111.425, 'lat': 30.365, 'side': 'wu', 'bank': 's', 'major': 1},
  'henshan': {'name': '佷山', 'lon': 111.0, 'lat': 30.455, 'side': None, 'bank': 's', 'minor': 1},
  'zhijiang': {'name': '枝江', 'lon': 111.74, 'lat': 30.44, 'side': 'wu', 'bank': 'n', 'minor': 1},
  'jiangling': {'name': '江陵', 'alias': ['南郡'], 'lon': 112.19, 'lat': 30.35, 'side': 'shu', 'bank': 'n', 'major': 1},
  'gongan': {'name': '公安', 'lon': 112.2, 'lat': 30.07, 'side': 'shu', 'bank': 's'},
  'dangyang': {'name': '当阳', 'lon': 111.79, 'lat': 30.82, 'side': None, 'bank': 'n', 'minor': 1},
  'maicheng': {'name': '麦城', 'lon': 111.93, 'lat': 30.69, 'side': None, 'bank': 'n', 'minor': 1},
  'zhangxiang': {'name': '章乡', 'lon': 111.7, 'lat': 31.03, 'side': None, 'bank': 'n', 'minor': 1, 'level': '推测'},
  'chengdu': {'name': '成都', 'lon': 109.0, 'lat': 30.93, 'offmap': 'west'},
  'langzhong': {'name': '阆中', 'lon': 109.0, 'lat': 31.3, 'offmap': 'west'},
  'jiangzhou': {'name': '江州', 'lon': 109.0, 'lat': 30.55, 'offmap': 'west'},
  'kuidao': {'name': '夔道', 'lon': 110.36, 'lat': 31.04, 'side': None, 'bank': 'n', 'minor': 1, 'level': '推测'},
  'wuchang': {'name': '武昌', 'lon': 112.7, 'lat': 30.42, 'offmap': 'east'},
  'wuling': {'name': '武陵', 'lon': 111.25, 'lat': 29.7, 'offmap': 'south'},
  'xiangyang': {'name': '襄阳', 'lon': 112.05, 'lat': 31.6, 'offmap': 'north'},
 },
 'tokens': {
  'guanyu': {'name': '关羽', 'side': 'shu', 'size': 3, 'lead': 'guanyu', 'start': 'jiangling'},
  'mifang': {'name': '糜芳', 'side': 'shu', 'size': 1, 'lead': 'mifang', 'note': '南郡太守　守江陵'},
  'lvmeng': {'name': '吕蒙', 'side': 'wu', 'size': 3, 'lead': 'lvmeng'},
  'sunquan': {'name': '孙权', 'side': 'wu', 'size': 2, 'lead': 'sunquan', 'canopy': 1},
  'luxun': {'name': '陆逊', 'side': 'wu', 'size': 2, 'lead': 'luxun', 'canopy': 1},
  'panzhang': {'name': '潘璋', 'side': 'wu', 'size': 1, 'lead': 'panzhang'},
  'zhuran': {'name': '朱然', 'side': 'wu', 'size': 2, 'lead': 'zhuran', 'note': '五千人（据朱然传）'},
  'handang': {'name': '韩当 徐盛', 'side': 'wu', 'size': 2, 'lead': 'handang', 'lead2': 'xusheng'},
  'sunhuan': {'name': '孙桓', 'side': 'wu', 'size': 1, 'lead': 'sunhuan'},
  'liyi': {'name': '李异 刘阿', 'side': 'wu', 'size': 1, 'lead': 'liyi'},
  'liubei': {'name': '刘备', 'side': 'shu', 'size': 5, 'lead': 'liubei', 'canopy': 1},
  'front': {'name': '吴班 冯习', 'side': 'shu', 'size': 2, 'lead': 'wuban', 'lead2': 'fengxi'},
  'fengxi': {'name': '冯习', 'side': 'shu', 'size': 3, 'lead': 'fengxi', 'note': '大督（据陆逊传）'},
  'zhangnan': {'name': '张南', 'side': 'shu', 'size': 2, 'lead': 'zhangnan', 'note': '前部（据陆逊传）'},
  'navy': {'name': '吴班 陈式', 'side': 'shu', 'size': 2, 'lead': 'chenshi', 'boat': 1, 'note': '水军'},
  'huangquan': {'name': '黄权', 'side': 'shu', 'size': 2, 'lead': 'huangquan', 'note': '江北诸军'},
  'maliang': {'name': '马良', 'side': 'shu', 'size': 0, 'lead': 'maliang'},
  'shamoke': {'name': '沙摩柯', 'side': 'shu', 'size': 2, 'lead': 'shamoke', 'man': 1, 'note': '五溪蛮'},
  'furong': {'name': '傅肜', 'side': 'shu', 'size': 1, 'lead': 'furong'},
  'zhaoyun': {'name': '赵云', 'side': 'shu', 'size': 2, 'lead': 'zhaoyun'},
  'zhuge': {'name': '诸葛亮', 'side': 'shu', 'size': 0, 'lead': 'zhuge'},
  'wei': {'name': '曹真 夏侯尚', 'side': 'wei', 'size': 4, 'lead': 'caozhen'},
 },
 'acts': [],
}
A = D['acts'].append

A({'id': 'prologue', 'title': '荆州易主', 'date': '建安二十四年冬', 'seg': '建安二十四年', 'light': 'day',
 'cause': '赤壁之后，刘备和孙权是盟友。可两家中间的荆州，谁都想要。',
 'beats': [
  B('建安二十四年，替刘备镇守荆州的关羽带兵北上，去打曹操的樊城，一连打了好几个胜仗，风头一时无两。问题是，他把后背留给了孙权。', 'guanyu', '羽威震華夏', map='east',
    moves=[to('guanyu', 'xiangyang'), at('mifang', 'jiangling', delay=1.5)]),
  B('孙权想要荆州，不是一天两天了。趁关羽不在家，他派吕蒙沿江偷袭。守公安的士仁、守江陵的糜芳先后开城投降。关羽的大本营，就这么没了。', 'wuzhu', '蒙到南郡，南郡太守糜芳以城降',
    moves=[at('lvmeng', 'wuchang'), to('lvmeng', 'gongan', fast=1), to('lvmeng', 'jiangling', fast=1), {'id': 'mifang', 'side': 'wu', 'delay': 8.5}, gone('mifang', delay=10.5),
           {'place': 'gongan', 'side': 'wu', 'delay': 4.5}, {'place': 'jiangling', 'side': 'wu', 'delay': 8.5}]),
  B('陆逊另带一路往西，拿下夷道、秭归，回头驻在夷陵，把住三峡的出口。这是一扇门：关上它，蜀地的兵就出不来。', 'wuzhu', '陸遜別取宜都，獲秭歸、枝江、夷道，還屯夷陵，守峽口以備蜀', map='wide',
    moves=[at('luxun', 'jiangling'), to('luxun', 'yidao', fast=1), to('luxun', 'zigui', fast=1), to('luxun', 'yiling', fast=1), at('sunquan', 'wuchang', delay=2), to('sunquan', 'gongan', delay=2)]),
  B('关羽赶回来，家已经换了主人。他退到麦城，手下的兵一路走一路散，越走越少。', 'wuzhu', '關羽還當陽，西保麥城', map='east',
    moves=[at('guanyu', 'xiangyang'), to('guanyu', 'dangyang', fast=1), to('guanyu', 'maicheng', fast=1), {'id': 'guanyu', 'size': 1, 'delay': 6}]),
  B('孙权早让朱然、潘璋堵住了小路。十二月，关羽逃到章乡，被潘璋的部下捉住，随后被杀。荆州从此归了孙权。这笔账，刘备记下了。', 'wuzhu', '璋司馬馬忠獲羽及其子平、都督趙累等於章鄉，遂定荊州', map='mid:dangyang',
    moves=[at('panzhang', 'jiangling'), to('panzhang', 'zhangxiang', fast=1), {'id': 'guanyu', 'size': 0, 'delay': 2}, to('guanyu', 'zhangxiang', delay=2.5), gone('guanyu', delay=10), to('panzhang', 'jiangling', delay=11.5), gone('panzhang', delay=17.5), gone('lvmeng', delay=17.5)]),
 ]})

A({'id': 'march', 'title': '刘备东征', 'date': '章武元年夏至冬', 'seg': '章武元年', 'light': 'day',
 'cause': '丢了荆州，死了关羽。刘备称帝后的第一件事，就是找孙权算账。',
 'beats': [
  B('章武元年四月，刘备在成都称帝。皇帝上任后的头一件大事：亲自带兵打孙权。大臣们排着队劝。赵云说：“国贼是曹操，不是孙权。”刘备的回答很干脆：不听。', 'yunbie', '國賊是曹操，非孫權也，且先滅魏，則吳自服', map='wide', moves=[at('liubei', 'chengdu')]),
  B('张飞本该带一万人从阆中出发会合。临出发，他被部下张达、范强杀了，凶手带着他的人头顺江投了孙权。刘备一听说张飞营里有急报，没看就叹道：“唉，飞死了！”', 'zhangfei', '先主聞飛都督之有表也，曰：「噫！飛死矣。」'),
  B('孙权把大本营从公安搬到武昌。七月，刘备率大军东下。孙权写信求和，刘备大怒：不谈。', 'xianzhu', '秋七月，遂帥諸軍伐吳。孫權遣書請和，先主盛怒不許',
    moves=[to('sunquan', 'wuchang'), gone('sunquan', delay=6), to('liubei', 'baidi', delay=3), at('liyi', 'wu', delay=1), {'place': 'baidi', 'side': 'shu'}]),
  B('吴将李异、刘阿守在巫县和秭归。蜀将吴班、冯习从巫县一路打过去，把他们打垮，推进到秭归。开局很顺。', 'xianzhu', '將軍吳班、馮習自巫攻破異等，軍次秭歸', map='gorge',
    moves=[at('front', 'baidi'), to('front', 'wu', fast=1), to('liyi', 'zigui', delay=5, fast=1), to('front', 'zigui', delay=6.5), to('liyi', 'yiling', delay=10.5, fast=1), gone('liyi', delay=15),
           {'place': 'wu', 'side': 'shu', 'delay': 5}, {'place': 'zigui', 'side': 'shu', 'delay': 12}],
    fx=[{'type': 'battle', 'at': 'wu', 'delay': 3, 'dur': 3.5}, {'type': 'battle', 'at': 'zigui', 'delay': 10, 'dur': 3.5}]),
  B('南边武陵山里的五溪蛮夷，也派人来请蜀军出兵，表示愿意入伙。', 'xianzhu', '武陵五谿蠻夷遣使請兵', map='wide'),
  B('孙权两头忙：一面向曹丕低头称臣，免得腹背挨打；一面任命陆逊做大都督，统领朱然、潘璋、韩当、徐盛、孙桓等五万人，到夷陵一线迎敌。', 'luxun', '權命遜為大都督、假節，督朱然、潘璋、宋謙、韓當、徐盛、鮮于丹、孫桓等五萬人拒之', map='east',
    moves=[{'id': 'luxun', 'size': 4, 'note': '大都督　督五万人（据陆逊传）'}, at('zhuran', 'jiangling'), to('zhuran', 'yiling'), at('sunhuan', 'jiangling', delay=1.5), to('sunhuan', 'yidao', delay=1.5)]),
 ]})

A({'id': 'advance', 'title': '进兵猇亭', 'date': '章武二年正月至二月', 'seg': '二年正月至二月', 'light': 'day',
 'cause': '过了年，刘备要出三峡了。',
 'beats': [
  B('章武二年正月，刘备到了秭归。吴班、陈式带水军顺江而下，停在夷陵，夹着长江两岸扎营。', 'xianzhu', '先主軍還秭歸，將軍吳班、陳式水軍屯夷陵，夾江東西岸', map='gorge',
    moves=[to('liubei', 'zigui'), {'id': 'front', 'name': '冯习', 'lead': 1, 'delay': 6}, at('navy', 'zigui', delay=6), to('navy', 'yiling', delay=6.5, stop=0.7, river=1)]),
  B('黄权提醒刘备：“吴人能打，咱们水军顺流而下，进去容易，退回来难。让我打头阵，陛下在后面坐镇。”刘备不听，把他派到江北去防魏国，自己留在江南。', 'huangquan', '吳人悍戰，又水軍順流，進易退難，臣請為先驅以當寇，陛下宜為後鎮',
    moves=[at('huangquan', 'zigui', delay=3), to('huangquan', 'yilingdao', delay=3.5)]),
  B('二月，刘备亲自领着众将从秭归出发，在江南翻山越岭，一直走到猇亭，扎下大营。', 'xianzhu', '先主自秭歸率諸將進軍，緣山截嶺，於夷道猇亭', map='front',
    moves=[to('liubei', 'xiaoting', slow=1, bank='s', cross=1), to('front', 'zhuoxiang', slow=1, delay=1, bank='s', cross=1), at('zhangnan', 'zigui', delay=2.5), to('zhangnan', 'xiaoting', delay=3, slow=1, stop=0.9, bank='s', cross=1)]),
  B('他派马良从佷山往南，去武陵安抚五溪蛮夷。各部纷纷响应，首领沙摩柯亲自带兵来助战。', 'xianzhu', '遣侍中馬良安慰五谿蠻夷，咸相率響應', map='mid:xiaoting',
    moves=[at('maliang', 'xiaoting'), to('maliang', 'henshan'), to('maliang', 'wuling'), gone('maliang', delay=12), at('shamoke', 'wuling', delay=9), to('shamoke', 'maanshan', delay=9.5)]),
  B('蜀军前锋张南又往前拱，把吴将孙桓围在了夷道城里。孙桓是孙家的人，这下吴军营里有人坐不住了。', 'luxun', '孫桓別討備前鋒於夷道，為備所圍', map='mid:yidao',
    moves=[to('zhangnan', 'yidao', stop=0.82)], fx=[{'type': 'battle', 'at': 'yidao', 'delay': 5, 'dur': 5}, {'type': 'arrows', 'at': 'yidao', 'delay': 5.5, 'dur': 4}]),
  B('从巫峡到夷陵地界，蜀军沿路扎下几十座营寨，一座连着一座，气势惊人。请记住这些连在一起的营寨。', 'luxun', '備從巫峽、建平連圍至夷陵界，立數十屯', map='camps',
    fx=[{'type': 'camps', 'delay': 0.5}], hold=11),
 ]})

A({'id': 'standoff', 'title': '陆逊不战', 'date': '章武二年二月至六月', 'seg': '二月至六月', 'light': 'day',
 'cause': '蜀军气势正盛，吴军将领个个想打。新上任的大都督陆逊，偏偏按兵不动。',
 'beats': [
  B('陆逊这个大都督不好当。手下的将领不是跟过孙策的老资格，就是孙家的亲戚，没人把这个书生放在眼里。陆逊手按剑柄开了口：“刘备天下闻名，连曹操都怕他，是个强敌。”', 'luxun', '劉備天下知名，曹操所憚，今在境界，此強對也', map='field:yiling', hold=11),
  B('“我是个书生，可我领的是主上的命令。国家委屈各位听我调遣，是因为我还有一点用处：能忍辱负重。军令如山，谁也不许违犯！”', 'luxun', '僕雖書生，受命主上。國家所以屈諸君使相承望者，以僕有尺寸可稱，能忍辱負重故也', hold=11),
  B('将领们嚷着要打，陆逊不让：“刘备刚来，锐气正盛，又占着高处险地，硬攻讨不到便宜。等着吧，他们沿着山走，阵势摆不开，自己会累垮在树林乱石里。”', 'wushu', '今缘山行军，势不得展，自当罢於木石之间，徐制其弊耳', map='front'),
  B('被围在夷道的孙桓派人求救。将领们说：那是孙家的人，得救！陆逊说：“不救。他得军心，城牢粮足，不用担心。等我的计策一动，不用救，围自己就解了。”', 'luxun', '安東得士眾心，城牢糧足，無可憂也。待吾計展，欲不救安東，安東自解', map='mid:yidao',
    fx=[{'type': 'battle', 'at': 'yidao', 'delay': 1, 'dur': 6}]),
  B('刘备等不及了，派吴班带几千人下山，在平地上扎营，摆明了是来讨打的。吴军将领眼都红了。陆逊说：“这么便宜的事，一定有诈，先看看。”', 'luxun', '先遣吳班將數千人於平地立營，欲以挑戰。諸將皆欲擊之，遜曰：「此必有譎，且觀之。」', map='field:xiaoting', hold=12,
    moves=[{'id': 'navy', 'name': '陈式'}]),
  B('等了一阵，没人上钩。刘备只好把藏在山谷里的八千伏兵领了出来，白蹲了。陆逊这才对将领们说：“我不让各位打吴班，就是知道他后面有花样。”', 'luxun', '備知其計不可，乃引伏兵八千，從谷中出', hold=12),
  B('两军从正月耗到六月，半年过去了。蜀军下了船，改走陆路，营寨扎得到处都是。陆逊给孙权上书：“看他这个布置，变不出新花样了。主上可以把枕头垫高，睡个好觉。”', 'luxun', '臣初嫌之，水陸俱進，今反捨船就步，處處結營，察其佈置，必無他變', map='front',
    moves=[to('navy', 'zhuoxiang', bank='s', cross=1, delay=1), {'id': 'navy', 'boat': 0, 'delay': 5.5}, gone('navy', delay=8)]),
  B('北边的曹丕也在围观。听说蜀军连营七百多里，他对群臣说：“刘备不懂用兵，哪有连营七百里还能打仗的？等着吧，孙权报捷的文书就快到了。”', 'wendi', '備不曉兵，豈有七百里營可以拒敵者乎', map='wide'),
 ]})

A({'id': 'fire', 'title': '火烧连营', 'date': '章武二年闰六月', 'seg': '闰六月', 'light': 'dusk',
 'cause': '两军耗了大半年，陆逊说，时候到了。',
 'beats': [
  B('等陆逊说要打，将领们反倒不干了：“要打该趁早，现在人家深入五六百里，险要都守牢了，打也白打。”陆逊说：“他刚来时想得周全，碰不得。如今兵疲了，气泄了。破敌，就在今天。”', 'luxun', '今住己久，不得我便，兵疲意沮，計不復生，掎角此寇，正在今日', map='front', light='day'),
  B('陆逊先派兵打了一座营，没打下来。将领们说：“看吧，白白送死。”陆逊说：“不白送。我已经知道怎么破他了。”', 'luxun', '乃先攻一營，不利。諸將皆曰：「空殺兵耳。」遜曰：「吾已曉破之之術。」', map='field:zhuoxiang', hold=12, light='day'),
  B('办法简单得很：每个兵拿一把茅草，放火。蜀军的营寨全是木头栅栏围的，一点就着。', 'luxun', '乃敕各持一把茅，以火攻拔之', hold=12),
  B('一处得手，陆逊立刻下令各路同时进攻。朱然打垮蜀军前锋，掐断了后路；韩当他们猛攻涿乡。火从一座营烧到下一座营，连在一起的营寨，成了连在一起的柴堆。', 'zhuran', '然別攻破備前鋒，斷其後道，備遂破走', map='front',
    moves=[to('zhuran', 'yidao', fast=1, stop=0.8), gone('zhangnan', delay=6), at('handang', 'yiling', delay=1), to('handang', 'zhuoxiang', delay=1.5, fast=1, stop=0.8, cross=1), at('panzhang', 'yiling', delay=2.5), to('panzhang', 'zhuoxiang', delay=3, fast=1, stop=0.78, cross=1), to('luxun', 'xiaoting', delay=2, stop=0.75, cross=1), to('sunhuan', 'xiaoting', delay=7, stop=0.5)],
    fx=[{'type': 'burn', 'delay': 1.5}, {'type': 'battle', 'at': 'zhuoxiang', 'delay': 6, 'dur': 12}, {'type': 'battle', 'at': 'yidao', 'delay': 4, 'dur': 4}], hold=21),
  B('张南、冯习和沙摩柯都战死了，冯习死在潘璋部下手里。四十多座营寨被攻破，杜路、刘宁走投无路，只好投降。', 'luxun', '破其四十餘營。備將杜路、劉寧等窮逼請降',
    moves=[gone('front', delay=2), gone('shamoke', delay=4)]),
 ]})

A({'id': 'rout', 'title': '马鞍山', 'date': '章武二年闰六月', 'seg': '闰六月', 'light': 'dusk',
 'cause': '营寨烧光了，刘备带着剩下的兵往西退。',
 'beats': [
  B('刘备退到马鞍山上，让士兵围着自己列阵，准备死守。', 'luxun', '備升馬鞍山，陳兵自繞', map='mid:maanshan',
    moves=[{'id': 'liubei', 'size': 3}, to('liubei', 'maanshan', fast=1), to('luxun', 'maanshan', delay=2, off=[9, 5]), to('handang', 'maanshan', delay=3, off=[8, -7]), to('panzhang', 'maanshan', delay=3.5, off=[-9, -5]), to('zhuran', 'xiaoting', delay=2), to('sunhuan', 'maanshan', delay=4, off=[-6, 9])]),
  B('陆逊催各路兵马从四面往上攻。蜀军像山塌了一样垮下来，死了上万人。', 'luxun', '遜督促諸軍四面蹙之，土崩瓦解，死者萬數', map='field:maanshan', hold=12),
  B('天黑了。刘备趁着夜色，逃了。', 'luxun', '備因夜遁', hold=7, light='night'),
  B('傅肜留下断后，手下的兵全打光了。吴将喊他投降，他骂了回去：“吴狗！哪有汉朝的将军投降的！”一直打到战死。', 'jihan', '肜罵曰：「吳狗！何有漢將軍降者！」遂戰死', hold=13, light='night'),
  B('刘备退回秭归，收拢残兵，扔下船只，走山路回鱼复。孙桓抄到前面卡住山道。刘备翻山越岭才逃出来，气得直叹：“当年我见他时，孙桓还是个小娃娃，如今把我逼成这样！”', 'sunhuan', '截其徑要。備逾山越險，僅乃得免', map='gorge', light='night',
    moves=[{'id': 'liubei', 'size': 1}, to('liubei', 'zigui', fast=1, bank='s', cross=1), to('sunhuan', 'kuidao', delay=1, fast=1), to('liubei', 'wu', delay=6.5, fast=1, stop=0.72, bow=0.42), to('luxun', 'zigui', delay=5, stop=0.55, bank='s'), to('zhuran', 'yiling', delay=4), to('handang', 'yiling', delay=5), to('panzhang', 'zhuoxiang', delay=5)]),
  B('驿站的人把铙和铠甲挑到路上，堆起来点着，用一堆烧红的铜铁挡住了追兵。刘备这才逃进白帝城。', 'luxun', '驛人自擔燒鐃鎧斷後，僅得入白帝城', light='night',
    moves=[to('liubei', 'baidi', fast=1), to('sunhuan', 'wu', delay=1, stop=0.3)], fx=[{'type': 'fire', 'at': 'wu', 'delay': 2.5, 'dur': 9}]),
  B('蜀军的船只、器械、粮草，一下子丢得干干净净，尸体顺着江水往下漂，把江面都塞住了。刘备又羞又恨：“我竟被陆逊羞辱到这个地步，难道不是天意吗！”', 'luxun', '吾乃為遜所折辱，豈非天邪', map='gorge', light='dawn',
    fx=[{'type': 'drift', 'delay': 0.5}], hold=13),
 ]})

A({'id': 'after', 'title': '战后', 'date': '章武二年秋至冬', 'seg': '二年秋冬', 'light': 'day',
 'cause': '刘备停在白帝城，再没有回成都。',
 'beats': [
  B('江北的黄权退路被截断，回不了蜀，又不肯降吴，只好带兵投了魏国。有人要抓他的家属，刘备说：“是我对不起黄权，黄权没有对不起我。”当初不听劝的，正是他自己。', 'huangquan', '孤負黃權，權不負孤也', map='front',
    moves=[to('huangquan', 'xiangyang', slow=1), gone('huangquan', delay=9)]),
  B('去武陵联络蛮夷的马良，也遇害了。', 'maliang', '會先主敗績於夷陵，良亦遇害', map='wide'),
  B('吴将李异、刘阿一路追到白帝城附近。赵云从江州带兵赶到，吴军已经退了。当初劝刘备别来的人，最后赶来给他收拾残局。', 'yunbie', '雲進兵至永安，吳軍已退', map='gorge',
    moves=[at('liyi', 'yiling'), to('liyi', 'baidi', stop=0.8, bank='n'), at('zhaoyun', 'jiangzhou', delay=5), to('zhaoyun', 'baidi', delay=5.5), to('liyi', 'wu', delay=9), {'place': 'wu', 'side': 'wu', 'delay': 12}, {'place': 'zigui', 'side': 'wu', 'delay': 2}]),
  B('徐盛、潘璋他们抢着上书：再打，一定能活捉刘备！陆逊、朱然却说：“曹丕正在调集大军，嘴上说帮我们打刘备，其实没安好心。”见好就收，撤兵。', 'luxun', '曹丕大合士眾。外托助國討備，內實有奸心，謹決計輒還', map='wide',
    moves=[to('sunhuan', 'yidao'), gone('sunhuan', delay=6), to('luxun', 'yiling'), to('panzhang', 'yiling', delay=1), gone('panzhang', delay=7), to('handang', 'jiangling', delay=1), gone('handang', delay=7), to('zhuran', 'jiangling', delay=1.5)]),
  B('果然，九月里魏军分三路南下，曹真、夏侯尚等人包围了江陵。陆逊又说对了。', 'wuzhu', '曹真、夏侯尚、張郃、徐晃圍南郡', map='east',
    moves=[at('wei', 'xiangyang'), to('wei', 'jiangling', stop=0.93)], fx=[{'type': 'battle', 'at': 'jiangling', 'delay': 6, 'dur': 5}]),
  B('刘备把鱼复县改名叫永安。孙权听说他还住在白帝城，心里发毛，派人来讲和。这一回，刘备答应了。', 'xianzhu', '孫權聞先主住白帝，甚懼，遣使請和。先主許之', map='gorge',
    moves=[to('wei', 'xiangyang', fast=1), gone('wei', delay=4)]),
  B('成都的诸葛亮叹息：“法正要是还活着，一定能拦住主上，不让他东征；就算去了，也不会败成这样。”', 'fazheng', '法孝直若在，則能制主上，令不東行；就復東行，必不傾危矣', map='wide',
    moves=[to('zhaoyun', 'jiangzhou'), gone('zhaoyun', delay=6), at('zhuge', 'chengdu')]),
 ]})

A({'id': 'baidi', 'title': '白帝托孤', 'date': '章武三年春至夏四月', 'seg': '章武三年', 'light': 'dusk',
 'cause': '刘备病倒了，一病不起。',
 'beats': [
  B('章武三年二月，丞相诸葛亮从成都赶到永安。', 'xianzhu', '三年春二月，丞相亮自成都到永安', map='mid:baidi',
    moves=[to('zhuge', 'baidi')]),
  B('刘备病重，把后事托付给诸葛亮：“你的才能比曹丕强十倍，一定能安定国家，成就大事。我的儿子要是能辅佐，你就辅佐他；要是不成器，你可以自己来做这个主。”', 'zhuge', '君才十倍曹丕，必能安國，終定大事。若嗣子可輔，輔之；如其不才，君可自取', map='field:baidi', hold=14, moves=[gone('liubei')]),
  B('诸葛亮哭着说：“臣一定竭尽全力，忠贞不二，到死为止！”刘备又下诏嘱咐太子刘禅：“你和丞相一起办事，要像对父亲一样对他。”', 'zhuge', '臣敢竭股肱之力，效忠貞之節，繼之以死', hold=13),
  B('四月，刘备在永安宫去世，六十三岁。', 'xianzhu', '夏四月癸巳，先主殂於永安宮，時年六十三', map='mid:baidi', light='day',
    moves=[{'place': 'baidi', 'side': 'mourn', 'delay': 1.5}]),
  B('五月，灵柩从永安运回成都。刘禅即位，诸葛亮主持国政，重新和孙权结盟。打了一大圈，两家又坐回了一张桌子。', 'luxun', '備尋病亡，子禪襲位，諸葛亮秉政，與權連和', map='wide', light='day',
    moves=[to('zhuge', 'chengdu', slow=1)]),
 ]})

# ───── 打磨层：季节、天光、行动牌（2026-12 第三轮）─────
AC = {a['id']: a for a in D['acts']}
# 季节：cold 是南方不下雪的冬天。按各段的月份排
for id, se in dict(prologue='cold', march='summer', advance='cold', standoff='spring', fire='summer', rout='summer', after='autumn', baidi='spring').items(): AC[id]['season'] = se
for act, i, se in [('march', 2, 'autumn'), ('march', 3, 'autumn'), ('march', 4, 'autumn'), ('march', 5, 'cold'), ('advance', 2, 'spring'), ('advance', 3, 'spring'), ('advance', 4, 'spring'), ('advance', 5, 'spring'),
                   ('standoff', 6, 'summer'), ('standoff', 7, 'summer'), ('after', 6, 'cold'), ('baidi', 3, 'summer'), ('baidi', 4, 'summer')]: AC[act]['beats'][i]['season'] = se
# 天光：day 阴天、sunny 晴、dusk 黄昏、dawn 拂晓、night 夜。史书没写时辰的属画面推想
for id, li in dict(prologue='day', march='sunny', advance='day', standoff='sunny', after='day').items(): AC[id]['light'] = li
AC['prologue']['beats'][1]['light'] = 'dusk'; AC['prologue']['beats'][2]['light'] = 'day'
AC['prologue']['beats'][3]['light'] = 'dusk'; AC['prologue']['beats'][4]['light'] = 'dusk'
for i in (2, 3, 4): AC['fire']['beats'][i]['light'] = 'dusk'
for b in AC['fire']['beats'][2:]: b['wind'] = 0.8
# 行动牌：行军时牌子上写“去做什么”（不超过七个字），then 是到了以后“在做什么”
def tag(act, beat, id, nth, text, then=None):
    ms = [m for m in AC[act]['beats'][beat].get('moves', []) if m.get('id') == id and ('to' in m or 'at' in m)]
    m = ms[nth]; m['tag'] = text
    if then: m['then'] = then
for a in [
    ('prologue', 0, 'guanyu', 0, '北攻樊城'), ('prologue', 1, 'lvmeng', 1, '沿江偷袭'), ('prologue', 1, 'lvmeng', 2, '取江陵'),
    ('prologue', 2, 'luxun', 1, '西取夷道'), ('prologue', 2, 'luxun', 2, '取秭归'), ('prologue', 2, 'luxun', 3, '回驻夷陵', '守峡口'), ('prologue', 2, 'sunquan', 1, '进驻公安'),
    ('prologue', 3, 'guanyu', 1, '回救荆州'), ('prologue', 3, 'guanyu', 2, '退守麦城'),
    ('prologue', 4, 'panzhang', 1, '堵住小路'), ('prologue', 4, 'guanyu', 0, '突围被擒'), ('prologue', 4, 'panzhang', 2, '回江陵'),
    ('march', 2, 'sunquan', 0, '移驻武昌'), ('march', 2, 'liubei', 0, '大军东下'),
    ('march', 3, 'front', 1, '攻巫县'), ('march', 3, 'liyi', 0, '败退'), ('march', 3, 'front', 2, '进到秭归'), ('march', 3, 'liyi', 1, '退走'),
    ('march', 5, 'zhuran', 1, '西上拒蜀'), ('march', 5, 'sunhuan', 1, '进驻夷道'),
    ('advance', 0, 'liubei', 0, '进驻秭归'), ('advance', 0, 'navy', 1, '水军顺江而下', '夹江扎营'),
    ('advance', 1, 'huangquan', 1, '督江北军 防魏'),
    ('advance', 2, 'liubei', 0, '翻山进到猇亭', '猇亭大营'), ('advance', 2, 'front', 0, '前部进涿乡'), ('advance', 2, 'zhangnan', 1, '前锋'),
    ('advance', 3, 'maliang', 1, '南下联络蛮夷'), ('advance', 3, 'shamoke', 1, '带兵助战'),
    ('advance', 4, 'zhangnan', 0, '围孙桓', '围夷道'),
    ('standoff', 6, 'navy', 0, '舍船上岸'),
    ('fire', 3, 'zhuran', 0, '断蜀军后路'), ('fire', 3, 'handang', 1, '攻涿乡'), ('fire', 3, 'panzhang', 1, '攻涿乡'), ('fire', 3, 'luxun', 0, '各路总攻'), ('fire', 3, 'sunhuan', 0, '出城反击'),
    ('rout', 0, 'liubei', 0, '退上马鞍山'), ('rout', 0, 'luxun', 0, '四面合围'),
    ('rout', 4, 'liubei', 0, '退回秭归'), ('rout', 4, 'sunhuan', 0, '抄前截路'), ('rout', 4, 'liubei', 1, '走山路西逃'), ('rout', 4, 'luxun', 0, '追击'),
    ('rout', 5, 'liubei', 0, '逃进白帝城'), ('rout', 5, 'sunhuan', 0, '追到巫县'),
    ('after', 0, 'huangquan', 0, '北投魏国'),
    ('after', 2, 'liyi', 1, '追到白帝附近'), ('after', 2, 'zhaoyun', 1, '从江州来援'), ('after', 2, 'liyi', 2, '退兵'),
    ('after', 3, 'luxun', 0, '收兵回防'), ('after', 3, 'zhuran', 0, '回防江陵'),
    ('after', 4, 'wei', 1, '南下围江陵'), ('after', 5, 'wei', 0, '撤围北还'), ('after', 6, 'zhaoyun', 0, '回江州'),
    ('baidi', 0, 'zhuge', 0, '赶赴永安'), ('baidi', 4, 'zhuge', 0, '护灵柩回成都'),
]: tag(*a)

out = pathlib.Path(__file__).resolve().parent.parent / 'yiling.json'
json.dump(D, open(out, 'w'), ensure_ascii=False, indent=1)
print('acts', len(D['acts']), 'beats', sum(len(a['beats']) for a in D['acts']))
