from PIL import Image, ImageFilter, ImageDraw
import random, numpy as np
im=Image.open('style.png').convert('RGB'); T=108; OUT='/home/claude/hd/pack/'
cell=lambda c,r:im.crop((c*T,r*T,c*T+T,r*T+T))
def synth(cells,size=384,px=60,n=420,seed=1,rot=(0,1,2,3),dark=35):
    random.seed(seed); canvas=Image.new('RGB',(size,size))
    # nền trung bình
    avg=np.mean([np.asarray(cell(*c)).reshape(-1,3).mean(0) for c in cells],0)
    canvas.paste(tuple(int(v) for v in avg),(0,0,size,size)); lavg=float(np.dot(avg,[.299,.587,.114]))
    m=Image.new('L',(px,px),0); ImageDraw.Draw(m).ellipse((6,6,px-6,px-6),fill=255); m=m.filter(ImageFilter.GaussianBlur(7))
    for i in range(n):
        c=cell(*random.choice(cells)); o=random.randint(12,30); c=c.crop((o,o,o+60,o+60))
        t=c.resize((px,px),Image.LANCZOS)
        t=t.rotate(90*random.choice(rot))
        if random.random()<.5: t=t.transpose(Image.FLIP_LEFT_RIGHT)
        L=np.asarray(t.convert('L')).astype(float); lm=np.clip((L-(lavg-dark))*8,0,255)
        mm=Image.fromarray((np.asarray(m).astype(float)*lm/255).astype('uint8'))
        x,y=random.randrange(size),random.randrange(size)
        for dx in (-size,0,size):
            for dy in (-size,0,size): canvas.paste(t,(x+dx-px//2,y+dy-px//2),mm)
    return canvas
grass=[(10,0),(15,1),(6,2),(9,2),(15,2),(5,4),(15,5),(15,6),(2,8),(6,8),(8,8),(15,8),(8,10),(11,12),(13,12),(3,13),(15,13),(14,14),(12,17),(10,20)]
dirt=[(5,3),(6,3),(10,3),(5,10),(6,10),(9,11),(9,13),(5,19),(6,19),(9,19),(10,19)]
synth(grass,px=62,n=520,dark=45).save(OUT+'hd_grass.png')
synth(dirt,px=70,n=420,seed=3,rot=(0,2),dark=28).save(OUT+'hd_sand.png')
# nền bê tông (tấm sàn) & nhựa đường
cell(7,5).resize((96,96),Image.LANCZOS).save(OUT+'hd_plate.png')
asp=im.crop((40,1100,400,1165))  # nhựa đường phía trên vạch
tiles=[asp.crop((x,0,x+60,60)) for x in range(0,300,60)]
random.seed(5); a=Image.new('RGB',(192,192),tiles[0].resize((1,1)).getpixel((0,0)))
m=Image.new('L',(60,60),0); ImageDraw.Draw(m).ellipse((5,5,55,55),fill=255); m=m.filter(ImageFilter.GaussianBlur(6))
for i in range(160):
    t=random.choice(tiles).rotate(90*random.randint(0,3)); x,y=random.randrange(192),random.randrange(192)
    for dx in (-192,0,192):
        for dy in (-192,0,192): a.paste(t,(x+dx-30,y+dy-30),m)
a.save(OUT+'hd_road.png')
# tường
for name,(c,r) in {'hd_crate':(1,9),'hd_conc':(6,9),'hd_iron':(3,7),'hd_iron2':(6,6),'hd_brick':(9,5)}.items():
    cell(c,r).convert('RGBA').resize((96,96),Image.LANCZOS).save(OUT+name+'.png')
# bụi cây: tách nền cỏ bằng mặt nạ tròn mềm
b=cell(9,8).convert('RGBA'); m=Image.new('L',(T,T),0); ImageDraw.Draw(m).ellipse((8,6,T-6,T-4),fill=255); m=m.filter(ImageFilter.GaussianBlur(4))
b.putalpha(m); b.resize((96,96),Image.LANCZOS).save(OUT+'hd_bush.png')
