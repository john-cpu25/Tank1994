# Đóng gói game thành 1 file HTML duy nhất: dist/Tankzors.html
# Chạy:  python build.py   (cần Python 3, không cần thư viện thêm)
import base64, glob, os
R = os.path.dirname(os.path.abspath(__file__))
P = lambda *a: os.path.join(R, *a)
b64 = lambda f: base64.b64encode(open(f, 'rb').read()).decode()
s = open(P('src', 'shell.html'), encoding='utf-8').read()
names = ['tank_light','tank_heavy','tank_kamikaze','tank_siege','turret','walls','spikes','ground','bullets','powerups','mines','buildings','big_builds','expl_small','expl_big','expl_big_red','expl_big_plasma','expl_plasma','triggers','palms','rings','aircrafts','icons','overlays','clouds','intro_logo_big','menu_pict','menu_final_pict']
items = [f"{n}:'data:image/png;base64,{b64(P('assets','original',n+'.png'))}'" for n in names]
for f in sorted(glob.glob(P('assets', 'hd', '*.png'))):
    items.append(f"{os.path.basename(f)[:-4]}:'data:image/png;base64,{b64(f)}'")
A = 'const ASSETS={' + ','.join(items) + '};'
A += 'const MUSIC_SRC={' + ','.join(f"{k}:'data:audio/mpeg;base64,{b64(P('assets','sound',k+'.mp3'))}'" for k in ['start', 'over', 'move']) + '};'
A += f"const MENU_ART='data:image/jpeg;base64,{b64(P('assets','menu_art.jpg'))}';"
s = s.replace('/*MAPS*/', open(P('src', 'maps.js'), encoding='utf-8').read() + '\n' + A)
s = s.replace('/*GAME*/', open(P('src', 'game.js'), encoding='utf-8').read())
os.makedirs(P('dist'), exist_ok=True)
open(P('dist', 'Tankzors.html'), 'w', encoding='utf-8').write(s)
open(P('dist', 'Tankzors_Full.html'), 'w', encoding='utf-8').write(s.replace('<script>\n', '<script>\nconst FULL_EDITION=true;\n', 1))
print('Đã tạo dist/Tankzors.html và dist/Tankzors_Full.html (bản full nâng cấp)', round(len(s) / 1e6, 2), 'MB')
