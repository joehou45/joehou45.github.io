import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
W="""牛肉麵 滷肉飯 珍珠奶茶 鹹酥雞 小籠包 豆花 刨冰 火鍋 熱炒 海鮮 永和豆漿 蚵仔煎 臭豆腐 胡椒餅 大腸麵線 燒仙草 排骨飯 水餃 鍋貼 快炒 便當 咖啡 茶行 旅社 大飯店 賓館 當舖 藥局 眼鏡 鐘錶 銀樓 書局 補習班 網咖 理髮廳 按摩 檳榔 五金行 機車行 洗衣店 照相館 牙科 中醫 卡拉OK 電影院 唱片行 麻將 百貨 超市 夜市 不打烊 24H營業 樂透彩券 房屋出租 出租套房 冷氣維修 影印 棺材板 麻辣鍋 生啤酒 手機維修 文具 香舖 國術館 參藥行 冰菓室 大戲院 舞廳 開鎖 刻印""".split()
S="""小黃九號 警察 台北101 圓山大飯店 自由廣場 龍山寺 台北車站 承恩門 紅樓 西門町 夜市 摩天輪 台北 文湖線 士林夜市 饒河街 大巨蛋 光之台北 平安 台北晚安 小心駕駛""".split()
allw=W+S
old="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-"
chars=[]
def gid(c,cj):
    if c not in chars: chars.append(c)
    return 64+chars.index(c)
rows=[]
for w in allw: rows.append([len(w)]+[gid(c,1) for c in w]+[0]*(11-len(w)))
f=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc',480,index=3); print(f.getname())
out=bytearray()
for c in chars:
    im=Image.new('L',(512,512),0); d=ImageDraw.Draw(im); b=d.textbbox((0,0),c,font=f); 
    y=8; d.text((256-(b[0]+b[2])/2, 256-(b[1]+b[3])/2),c,font=f,fill=255)
    a=np.array(im)>127; o=cv2.distanceTransform((~a).astype('uint8'),cv2.DIST_L2,5)-cv2.distanceTransform(a.astype('uint8'),cv2.DIST_L2,5)
    s=cv2.resize(o,(64,64),interpolation=cv2.INTER_AREA)/8  # px in 64 grid
    out+=np.clip(128+s*16,0,255).astype('uint8')[::-1].tobytes()
open('cjk.bin','wb').write(out)
with open('src/words_tw.h','w') as h:
    h.write('#pragma once\nstatic const int TW_SIGNS=%d, TW_WORDS=%d;\nstatic const unsigned short TW[][12]={%s};\n'%(len(W),len(allw),',\n'.join('{'+','.join(map(str,r))+'}' for r in rows)))
    h.write('enum TwWord { '+', '.join(n+'=%d'%(41+len(W)+i) for i,n in enumerate("TW_CAB TW_POLICE TW_101 TW_GRAND TW_LIBERTY TW_LONGSHAN TW_STATION TW_NGATE TW_REDHOUSE TW_XIMEN TW_NIGHTMKT TW_WHEEL TW_TAIPEI TW_MRT TW_SHILIN TW_RAOHE TW_DOME TW_LIGHT TW_PEACE TW_NIGHT TW_CAREFUL".split()))+' };\n')
print(len(chars),len(W))
