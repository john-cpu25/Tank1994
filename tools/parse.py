import json,sys,glob,os
def parse(b):
    p=0
    def nx():
        nonlocal p; v=b[p]; p+=1; return v
    def s(n):
        return ''.join(chr(nx()*256+nx()) for _ in range(n))
    p+=1; p+=1; name=s(nx()//2)
    w=nx();h=nx(); p+=1
    prm=[nx() for _ in range(198)]
    data=[nx() for _ in range(w*h)]
    texts=[]
    for _ in range(9):
        try:
            n=(nx()*256+nx())//2; texts.append(s(n))
        except IndexError: texts.append('')
    return dict(name=name,w=w,h=h,prm=prm,data=data,texts=texts)
src=sys.argv[1]
out=[]
for i in range(70):
    f=os.path.join(src,'%03d.map'%i)
    m=parse(open(f,'rb').read()); out.append(m)
json.dump(out,open('/home/claude/work/maps_raw.json','w'),ensure_ascii=False)
for i,m in enumerate(out[:70]):
    from collections import Counter
    print(i,repr(m['name'][:30]),m['w'],m['h'],'en',m['prm'][1],m['prm'][2:10],'al',m['prm'][10],'diff',m['prm'][24],'vic',m['prm'][26])
