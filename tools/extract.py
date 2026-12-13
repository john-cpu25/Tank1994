import os, sys, json
from PIL import Image, ImageDraw, ImageFont
SRC=sys.argv[1]; OUT=sys.argv[2]
SC=4
F=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', s)
FB=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', s)
manifest={}  # folder -> list of (label, path, img)
def load(n): return Image.open(os.path.join(SRC,n)).convert('RGBA')
def frames(n, fw=None, fh=None):
    im=load(n); h=fh or im.size[1]; w=fw or h
    return [im.crop((i*w,0,i*w+w,h)) for i in range(im.size[0]//w)]
def up(im, s=SC): return im.resize((im.size[0]*s, im.size[1]*s), Image.NEAREST)
def save(folder, name, im, label, s=SC, group=None):
    d=os.path.join(OUT, folder) if not group else os.path.join(OUT, folder, group)
    os.makedirs(d, exist_ok=True)
    p=os.path.join(d, name+'.png'); up(im,s).save(p)
    manifest.setdefault(folder, []).append((label, group, im))
def gif(folder, name, frs, s=SC, ms=90, bg=(40,44,30,255)):
    d=os.path.join(OUT, folder); os.makedirs(d, exist_ok=True)
    out=[]
    for f in frs:
        b=Image.new('RGBA', f.size, bg); b.alpha_composite(f); out.append(up(b,s).convert('P', palette=Image.ADAPTIVE))
    out[0].save(os.path.join(d, name+'.gif'), save_all=True, append_images=out[1:], duration=ms, loop=0, disposal=2)
    manifest.setdefault(folder, []).append(('Ảnh động: '+name, None, frs[len(frs)//2]))

# ---------- 01 Tanks ----------
TK=[('tank_light.png','xe_tang_nhe','Xe tăng nhẹ'),('tank_heavy.png','xe_tang_nang','Xe tăng nặng'),
    ('tank_kamikaze.png','xe_tang_cam_tu','Xe tăng cảm tử'),('tank_siege.png','phao_cong_thanh','Pháo công thành')]
for f,n,l in TK:
    for i,fr in enumerate(frames(f)): save('01_Tanks', f'{n}_{i*22.5:05.1f}do'.replace('.','_'), fr, f'{l} – {i*22.5:g}°', group=n)
for i,fr in enumerate(frames('turret.png', fw=22, fh=26)): save('01_Tanks', f'thap_phao_{i:02d}', fr, f'Tháp pháo (súng máy) – {i*22.5:g}°', group='thap_phao')
for i,(fr,l) in enumerate(zip(frames('aircrafts.png'),['Máy bay ném bom','Bóng máy bay'])): save('01_Tanks', ['may_bay','may_bay_bong'][i], fr, l, s=3)
# ---------- 02 Items ----------
PU=['toc_do','mang','dong_bang','sua_xe','ngoi_sao','xu']; PL=['Tăng tốc','Thêm mạng','Đóng băng','Sửa xe','Ngôi sao','Xu']
pf=frames('powerups.png')
for k,(n,l) in enumerate(zip(PU,PL)):
    for j in range(3): save('02_Items', f'{n}_{j+1}', pf[k*3+j], f'{l} ({j+1}/3)')
save('02_Items','thung_do_1',pf[18],'Thùng đồ 1'); save('02_Items','thung_do_2',pf[19],'Thùng đồ 2')
bf=frames('buildings.png')
for i,(n,l) in enumerate([('co_xanh','Cờ xanh'),('co_do','Cờ đỏ'),('co_vang','Cờ vàng')]): save('02_Items', n, bf[2+i], l)
# ---------- 03 Weapons ----------
BU=[('dan_thuong','Đạn thường',0),('dan_plasma','Đạn plasma',4),('dau_dan_ten_lua','Đầu đạn / tên lửa',8),('dan_xuyen_giap','Đạn xuyên giáp',13)]
bl=frames('bullets.png')
for n,l,s0 in BU:
    for j in range(4): save('03_Weapons', f'{n}_huong{j+1}', bl[s0+j], f'{l} – hướng {j+1}', group='dan')
save('03_Weapons','dan_phao_kich',bl[12],'Đạn pháo kích', group='dan')
save('03_Weapons','tam_ngam_khong_kich',bl[17],'Tâm ngắm không kích', group='dan')
save('03_Weapons','tam_ngam_xanh',bl[18],'Tâm ngắm xanh', group='dan')
for j in range(4): save('03_Weapons', f'vet_phao_kich_{j+1}', bl[19+j], f'Vệt đạn pháo {j+1}', group='dan')
mf=frames('mines.png')
for i,(n,l) in enumerate([('min_dich','Mìn địch'),('min_TMD5','Mìn TMD-5'),('min_TMD9','Mìn TMD-9'),('TNT_1','Thuốc nổ TNT'),('TNT_2','Thuốc nổ TNT (nháy)')]): save('03_Weapons', n, mf[i], l, group='min_TNT')
# ---------- 04 Explosions ----------
EX=[('expl_small.png','no_nho','Nổ nhỏ'),('expl_plasma.png','no_plasma','Nổ plasma'),('expl_big.png','no_lon','Nổ lớn'),
    ('expl_big_plasma.png','no_lon_plasma','Nổ lớn plasma (xanh)'),('expl_big_red.png','no_lon_do','Nổ lớn đỏ')]
for f,n,l in EX:
    fr=frames(f)
    for i,x in enumerate(fr): save('04_Explosions', f'{n}_{i+1:02d}', x, f'{l} {i+1}', s=3, group=n)
# ---------- 05 Icons ----------
IC={4:'Đạn thường',5:'Plasma',6:'Đạn kép',7:'Plasma kép',8:'Đầu đạn',9:'Pháo kích',10:'Mìn TMD-5',11:'Thuốc nổ x100',12:'Đóng băng',13:'Tăng tốc',
    15:'Xuyên giáp',16:'Xuyên giáp mạnh',18:'Mìn TMD-9',19:'Thuốc nổ x70',20:'Thuốc nổ x160',22:'Không kích',23:'Khiên năng lượng',24:'Giáp vĩnh viễn',
    25:'Giáp tạm thời',26:'Sửa xe',27:'Thêm mạng',28:'Radar',29:'Ảnh nhiệt',0:'Thư',1:'Thư mục',2:'Đồng ý',3:'Hủy'}
import unicodedata,re
def slug(s): s=unicodedata.normalize('NFD',s.replace('đ','d').replace('Đ','D')); s=''.join(c for c in s if unicodedata.category(c)!='Mn'); return re.sub(r'[^A-Za-z0-9]+','_',s).strip('_').lower()
for i,x in enumerate(frames('icons.png')):
    l=IC.get(i, f'Biểu tượng {i}')
    save('05_Icons', f'{i:02d}_{slug(l)}', x, f'#{i} {l}', group='icons_vu_khi')
TS=['Pháo kích','Pháo kích (nhấn)','Pháo kích (tắt)','Mìn/TNT','Mìn/TNT (nhấn)','Mìn/TNT (tắt)','Gara','Gara (nhấn)','Gara (tắt)','Sửa xe','Sửa xe (nhấn)','Sửa xe (tắt)']
for i,x in enumerate(frames('icons_ts.png')): save('05_Icons', f'nut_{i:02d}_{slug(TS[i])}', x, TS[i], s=2, group='nut_dieu_khien')
for n,l in [('panel.png','Bảng chỉ số'),('panel_exp.png','Bảng xu/thời gian'),('billets_weapon.png','Khung ô vũ khí'),('panel_health.png','Thanh máu'),('icon.png','Biểu tượng game')]:
    save('05_Icons', 'ui_'+slug(l), load(n), l, group='giao_dien')
# ---------- 06 Animations (GIF) ----------
for f,n,l in TK: gif('06_Animations', f'xoay_{n}', frames(f), ms=110)
gif('06_Animations','xoay_thap_phao', frames('turret.png',fw=22,fh=26), ms=110)
for f,n,l in EX: gif('06_Animations', n, frames(f), s=3, ms=60)
for k,n in enumerate(PU): gif('06_Animations', f'vat_pham_{n}', pf[k*3:k*3+3], ms=150)
gif('06_Animations','nut_bam', frames('triggers.png'), ms=400)
gif('06_Animations','dan_xoay_4_huong', [bl[i] for i in range(16)], ms=150)
# ---------- 07 Others ----------
WL=[f'Tường gạch hư {k}' for k in range(8)]+['Bê tông vàng 1','Bê tông vàng 2','Thùng gỗ','Thép xanh','Thép tối','Xương rồng 1','Xương rồng 2','Cây nhỏ','Bụi cây 1','Bụi cây 2']
for i,x in enumerate(frames('walls.png')): save('07_Others', f'tuong_{i:02d}_{slug(WL[i])}', x, f'#{i} {WL[i]}', group='map_tuong')
for i,x in enumerate(frames('spikes.png')): save('07_Others', f'rao_sat_{i+1}', x, f'Rào sắt (ụ chống tăng) {i+1}', group='map_tuong')
TR=['Nút đỏ','Nút đỏ (nhấn)','Nút xanh lá','Nút xanh lá (nhấn)','Nút vàng','Nút vàng (nhấn)','Nút xanh dương','Nút xanh dương (nhấn)','Nút xám','Nút xám (nhấn)']
for i,x in enumerate(frames('triggers.png')): save('07_Others', f'nut_{i:02d}_{slug(TR[i])}', x, TR[i], group='nut_bam')
for i,(n,l) in enumerate([('gara_ta','Gara phe ta'),('gara_dich','Gara địch')]): save('07_Others', n, bf[i], l, group='cong_trinh')
for i,(n,l) in enumerate([('radar','Radar'),('lo_phan_ung','Lò phản ứng hạt nhân')]): save('07_Others', n, frames('big_builds.png')[i], l, s=3, group='cong_trinh')
for i,x in enumerate(frames('palms.png')): save('07_Others', f'cay_co_{i+1}', x, f'Cây cọ {i+1}', s=2, group='trang_tri')
for i,x in enumerate(frames('clouds.png',fw=120,fh=80)): save('07_Others', f'may_khoi_{i+1}', x, f'Mây/khói {i+1}', s=2, group='trang_tri')
for i,x in enumerate(frames('rings.png')): save('07_Others', f'vong_{i+1}', x, f'Vòng đánh dấu {i+1}', s=3, group='trang_tri')
for i,x in enumerate(frames('overlays.png')): save('07_Others', f'quang_sang_{i+1}', x, f'Quầng sáng {i+1}', s=2, group='trang_tri')
g=load('ground.png'); os.makedirs(os.path.join(OUT,'07_Others','map_nen'),exist_ok=True)
for r in range(0, g.size[0]//20, 26):
    seg=g.crop((r*20,0,min(g.size[0],(r+26)*20),20)); up(seg,3).save(os.path.join(OUT,'07_Others','map_nen',f'nen_dat_{r:03d}-{min(g.size[0]//20,r+26)-1:03d}.png'))
up(load('tracks.png'),3).save(os.path.join(OUT,'07_Others','map_nen','vet_xich.png'))
ui=os.path.join(OUT,'07_Others','man_hinh_goc'); os.makedirs(ui,exist_ok=True)
for n in ['intro_logo_big.png','intro_logo_small.png','intro2.png','menu_pict.png','menu_final_pict.png','zz_sel.png','keyboard.png','intro_logo_sound.png']:
    up(load(n),2).save(os.path.join(ui,n))
# ---------- overview boards ----------
TITLES={'01_Tanks':'XE TĂNG & THÁP PHÁO','02_Items':'VẬT PHẨM','03_Weapons':'ĐẠN, MÌN, THUỐC NỔ','04_Explosions':'HIỆU ỨNG NỔ','05_Icons':'BIỂU TƯỢNG & GIAO DIỆN','06_Animations':'ẢNH ĐỘNG (khung giữa)','07_Others':'BẢN ĐỒ, CÔNG TRÌNH, TRANG TRÍ'}
for folder, items in manifest.items():
    cell=120; cols=8 if folder!='04_Explosions' else 10
    groups=[]; 
    for it in items:
        if not groups or groups[-1][0]!=it[1]: groups.append([it[1],[]])
        groups[-1][1].append(it)
    W=cols*cell+40; H=90
    for gname,its in groups: H+=34+((len(its)+cols-1)//cols)*(cell+30)
    B=Image.new('RGBA',(W,H),(28,31,22,255)); d=ImageDraw.Draw(B)
    d.text((20,22),'TANKZORS PRO — '+TITLES[folder],font=FB(30),fill=(242,211,90))
    y=80
    for gname,its in groups:
        if gname: d.text((20,y),gname,font=FB(18),fill=(190,200,140))
        y+=34
        for k,(lab,_,im) in enumerate(its):
            cx=20+(k%cols)*cell; cy=y+(k//cols)*(cell+30)
            d.rectangle((cx+4,cy,cx+cell-6,cy+cell-10),fill=(52,58,40))
            s=max(1,min((cell-20)//max(im.size), 6)); t=up(im,s)
            B.alpha_composite(t,(cx+(cell-t.size[0])//2, cy+(cell-10-t.size[1])//2))
            lab2=lab if len(lab)<=18 else lab[:17]+'…'
            d.text((cx+cell//2,cy+cell-2),lab2,font=F(12),fill=(230,230,210),anchor='mt')
        y+=((len(its)+cols-1)//cols)*(cell+30)
    B.convert('RGB').save(os.path.join(OUT,folder,'_TONG_QUAN.png'))
print(json.dumps({k:len(v) for k,v in manifest.items()}))
