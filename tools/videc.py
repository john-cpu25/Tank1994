import unicodedata,re
BASE={'Б':'â','Г':'ă','Е':'ê','З':'ô','К':'ơ','М':'ư','О':'đ','П':'Đ','И':'Ô','Р':'i','Л':'Ơ'}
TONE={}
for c in 'СХЩг': TONE[c]='́'
for c in 'ТЦЫ': TONE[c]='̀'
for c in 'УЧЭеб': TONE[c]='̉'
for c in 'ФШЮ': TONE[c]='̃'
for c in 'лм': TONE[c]='̣'
def vdec(s):
    out=[];tone=None
    for ch in s:
        if ch in TONE: tone=TONE[ch]; continue
        c=BASE.get(ch,ch)
        if tone and c.isalpha(): c=c+tone; tone=None
        out.append(c)
    r=unicodedata.normalize('NFC',''.join(out))
    for k,v in {'#J':'[WASD]','#0':'[S]','#*':'[Q/E]','#3':'[K]','#7':'[Tab]','#5':'[Space]','#F':'','#>':'','#<':'','#C':'','#S':'','#L':''}.items(): r=r.replace(k,v)
    r=re.sub(r'#[A-Za-z0-9<>]','',r); r=re.sub(r'\^[A-Za-z]','',r)
    r=r.replace('~','\n')
    return r.replace('\r','')
