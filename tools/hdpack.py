import json, colorsys, sys
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance, ImageChops
import numpy as np
SRC=sys.argv[1]; OUT=sys.argv[2]
im=Image.open(SRC).convert('RGBA'); W,H=im.size
M=json.loads(open('/home/claude/work/maps.js').read()[len('const MAPS='):-1])[0]
w,h=M['w'],M['h']; codes=[int(M['d'][i*2:i*2+2],16)+1 for i in range(w*h)]
T=64
def tile(j,i):
    box=(round(j*W/w),round(i*H/h),round((j+1)*W/w),round((i+1)*H/h))
    return im.crop(box).resize((T,T),Image.LANCZOS)
def pick(pred, n=1):
    c=[tile(k%w,k//w) for k in range(w*h) if pred(codes[k],k%w,k//w)]
    arr=np.stack([np.asarray(x,dtype=np.float32) for x in c]); med=np.median(arr,axis=0)
    d=[((a-med)**2).mean() for a in arr]; order=np.argsort(d)
    return [c[o] for o in order[:n]], c
crate,_=pick(lambda c,x,y: 130<=c<=137)
conc,_=pick(lambda c,x,y: 138<=c<=139)
bushs,_=pick(lambda c,x,y: c==145, 3)
import random
random.seed(7)
A=np.asarray(im.convert('RGB'),dtype=np.float32)/255
mx=A.max(2); mn=A.min(2); sat=(mx-mn)/(mx+1e-6)
R,G,B=A[...,0],A[...,1],A[...,2]
orange=(R>0.45)&(R>G*1.35)&(sat>0.45)
grayish=(sat<0.18)&(mx>0.45)
def patches(regions, n, bad, size=52, tries=4000):
    out=[]
    for _ in range(tries):
        x0,y0,x1,y1=random.choice(regions)
        if x1-x0<size or y1-y0<size: continue
        x=random.randint(x0,x1-size); y=random.randint(y0,y1-size)
        if bad[y:y+size,x:x+size].mean()>0.002: continue
        out.append(im.crop((x,y,x+size,y+size)).resize((T,T),Image.LANCZOS))
        if len(out)>=n: break
    return out
dark=(mx<0.2)
badg=orange|grayish|((R>G)&(sat>0.3))|dark
grass=patches([(55,60,140,340),(195,60,250,200),(450,60,690,130),(450,230,690,300),(60,400,200,440),(350,400,440,640)],28,badg)
badd=((mx>0.7)&(sat>0.5))|((sat<0.2)&(mx>0.5))|(G>R*1.02)|(mx<0.26)
dirt=patches([(55,860,300,950),(55,1000,200,1055),(160,860,300,960)],16,badd,size=40,tries=20000)
def normalize(lst):
    arrs=[np.asarray(t,dtype=np.float32) for t in lst]
    means=np.array([a[...,:3].reshape(-1,3).mean(0) for a in arrs]); target=np.median(means,axis=0)
    out=[]
    for a,m in zip(arrs,means):
        b=a.copy(); b[...,:3]=np.clip(b[...,:3]*(target/(m+1e-6)),0,255); out.append(Image.fromarray(b.astype(np.uint8),'RGBA'))
    return out
def strip(lst,name):
    s=Image.new('RGBA',(T*len(lst),T))
    for i,t in enumerate(lst): s.paste(t,(i*T,0))
    s.save(f'{OUT}/{name}.png'); return len(lst)
def tint(t, mul, sat=None, bright=1.0):
    a=np.asarray(t,dtype=np.float32)
    g=a[...,:3].mean(axis=2,keepdims=True)
    if sat is not None: a[...,:3]=g+(a[...,:3]-g)*sat
    a[...,:3]=np.clip(a[...,:3]*np.array(mul)*bright,0,255)
    return Image.fromarray(a.astype(np.uint8),'RGBA')
# cát từ đất: bớt đỏ, ngả vàng
sand=[tint(t,[1.0,0.93,0.72],sat=0.45,bright=1.3) for t in dirt]
dirt2=[tint(t,[0.95,1.0,1.0],sat=0.7,bright=1.0) for t in dirt]
def splat(lst, name, size=384, n=420, seed=3):
    rnd=random.Random(seed); lst=normalize(lst)
    acc=np.zeros((size,size,3),np.float32); wsum=np.zeros((size,size,1),np.float32)
    P0=lst[0].size[0]; yy,xx=np.mgrid[0:P0,0:P0]; c=(P0-1)/2
    m=(np.exp(-(((xx-c)**2+(yy-c)**2)/(2*(P0*0.3)**2)))**6)[...,None].astype(np.float32)
    for k in range(n):
        t=np.asarray(rnd.choice(lst).rotate(rnd.choice([0,90,180,270])),dtype=np.float32)[...,:3]
        x=rnd.randrange(size); y=rnd.randrange(size)
        for dx in (0,-size):
            for dy in (0,-size):
                x0,y0=x+dx,y+dy; xs=slice(max(0,x0),min(size,x0+P0)); ys=slice(max(0,y0),min(size,y0+P0))
                if xs.start>=xs.stop or ys.start>=ys.stop: continue
                sx=slice(xs.start-x0,xs.stop-x0); sy=slice(ys.start-y0,ys.stop-y0)
                acc[ys,xs]+=t[sy,sx]*m[sy,sx]; wsum[ys,xs]+=m[sy,sx]
    img=(acc/np.maximum(wsum,1e-6)).clip(0,255).astype(np.uint8)
    Image.fromarray(img,'RGB').filter(ImageFilter.UnsharpMask(radius=1.2, percent=70, threshold=1)).save(f'{OUT}/{name}.png')
grass52=[g.resize((52,52),Image.LANCZOS) for g in grass[:28]]
sand52=[g.resize((52,52),Image.LANCZOS) for g in sand]
splat(grass52,'hd_grass'); splat(sand52,'hd_sand',seed=5)
n_g=len(grass); n_s=len(sand)
c0=crate[0]; c0.save(f'{OUT}/hd_crate.png')
k0=conc[0]; k0.save(f'{OUT}/hd_conc.png')
tint(k0,[0.75,0.9,1.25],sat=0.35,bright=1.0).save(f'{OUT}/hd_iron.png')
tint(k0,[0.85,0.85,0.9],sat=0.1,bright=0.7).save(f'{OUT}/hd_iron2.png')
# bụi cây: mặt nạ tròn mềm
mask=Image.new('L',(T,T),0); ImageDraw.Draw(mask).ellipse((4,4,T-4,T-4),fill=255); mask=mask.filter(ImageFilter.GaussianBlur(3))
b=bushs[0].copy(); b.putalpha(mask); b.save(f'{OUT}/hd_bush.png')
# khóa nền xanh/đỏ
def key(box, extra=lambda h,s,v,r,g,b:False):
    c=im.crop(box); px=c.load()
    for y in range(c.size[1]):
        for x in range(c.size[0]):
            r,g,b_,a=px[x,y]; hh,s,v=colorsys.rgb_to_hsv(r/255,g/255,b_/255)
            if (0.2<hh<0.5 and s>0.2 and v>0.1) or extra(hh,s,v,r,g,b_): px[x,y]=(0,0,0,0)
    # bỏ điểm lẻ
    a=c.split()[3].filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3)); c.putalpha(ImageChops.multiply(c.split()[3],a))
    return c
tank=key((522,130,618,226), lambda h,s,v,r,g,b: (0.08<h<0.2 and s>0.5 and v<0.75))
S=128; tk=Image.new('RGBA',(S,S)); t2=tank.resize((int(tank.size[0]*1.3),int(tank.size[1]*1.3)),Image.LANCZOS)
tk.alpha_composite(t2,((S-t2.size[0])//2,(S-t2.size[1])//2-4)); tk.save(f'{OUT}/hd_tank.png')
flag=key((138,140,205,215), lambda h,s,v,r,g,b: (0.03<h<0.15 and s>0.25 and v<0.55))
fy=Image.new('RGBA',(T,T)); f2=flag.resize((int(flag.size[0]*0.95),int(flag.size[1]*0.95)),Image.LANCZOS); fy.alpha_composite(f2,((T-f2.size[0])//2,T-f2.size[1]))
fy.save(f'{OUT}/hd_flag.png')
hg=tile(2,19); hg.save(f'{OUT}/hd_hangar_e.png')
a=np.asarray(hg,dtype=np.float32); r,g_,b_=a[...,0].copy(),a[...,1].copy(),a[...,2].copy()
a[...,0]=g_*0.9+r*0.35; a[...,1]=r*0.95; a[...,2]=b_*0.6
Image.fromarray(np.clip(a,0,255).astype(np.uint8),'RGBA').save(f'{OUT}/hd_hangar_a.png')
print(n_g,n_s)
