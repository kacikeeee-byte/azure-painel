"""Prepara as imagens de um tema para os relógios.
Uso: python3 ferramentas/skins.py <pasta com as imagens>
Aceita <id>-r (conta-giros) e <id>-v (velocímetro), quadradas, e <id>-s, uma folha 3 x 2 com os seis desenhos
dos relógios pequenos, nesta ordem: água, bateria, admissão, carga, pedal, avanço.
Grava em skins/ e marca o tema com desenhos próprios em src/telas/temas.js."""
import sys,os,re,glob
from PIL import Image
U=sys.argv[1];P=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def quad(im):
    w,h=im.size;m=min(w,h);im=im.crop(((w-m)//2,(h-m)//2,(w+m)//2,(h+m)//2));c=int(m*.03);return im.crop((c,c,m-c,m-c))
def encaixa(c,larg=.68,topo=.13,alt=.47):
    """acha o desenho no quadro e centraliza na metade de cima do relogio, sempre no mesmo tamanho"""
    import numpy as np,cv2
    m=(np.array(c.convert('L'))>40).astype('uint8');n,r,e,_=cv2.connectedComponentsWithStats(cv2.dilate(m,np.ones((9,9),'uint8')))
    for j in range(1,n):  # descarta sobras do quadro vizinho: pedacos pequenos encostados na borda
        x,y,w,h,ar=e[j]
        if ar<.12*e[1:,4].max() and (x==0 or y==0 or x+w==c.width or y+h==c.height):m[r==j]=0;c=Image.fromarray(np.where((r==j)[...,None],0,np.array(c)).astype('uint8'))
    b=Image.fromarray(m*255).getbbox();q=Image.new('RGB',(400,400))
    if not b:return q
    d=c.crop(b);k=min(400*larg/d.width,400*alt/d.height);d=d.resize((round(d.width*k),round(d.height*k)),Image.LANCZOS)
    q.paste(d,((400-d.width)//2,round(400*(topo+alt/2)-d.height/2)));return q
def grande(im,base=.505,raio=.455):
    """maior tamanho em que o desenho cabe no circulo do relogio, apoiado um pouco acima do centro"""
    import numpy as np
    m=np.array(im.convert('L').resize((250,250)))>45;ys,xs=np.nonzero(m)
    if not len(xs):return im
    xs=xs/250;ys=ys/250;y1=np.quantile(ys,.995);cx=(np.quantile(xs,.005)+np.quantile(xs,.995))/2
    for k in np.arange(1.25,.6,-.01):
        d=np.hypot((xs-cx)*k,(ys-y1)*k+base-.5)
        if (d>raio).mean()<.012:break
    W=im.width;c=Image.new('RGB',(W,W));n=im.resize((round(W*k),)*2,Image.LANCZOS);c.paste(n,(round(W*(.5-cx*k)),round(W*(base-y1*k))));print('  escala',round(float(k),2));return c
def sal(im,n,t):im.resize((t,t),Image.LANCZOS).save(f'{P}/skins/{n}.webp','WEBP',quality=84)
for f in sorted(glob.glob(U+'/*')):
    m=re.match(r'([a-z]+)-([rvms])\.(png|jpe?g|webp)$',os.path.basename(f).lower())
    if not m:continue
    i,t=m[1],m[2];im=Image.open(f).convert('RGB')
    if t!='s':sal(quad(im) if t=='m' or '--sem-encaixe' in sys.argv else grande(quad(im)),f'{i}-{t}',400 if t=='m' else 1024);print(i,t,im.size);continue
    W,H=im.size;assert 1.3<W/H<1.7,(f,'a folha precisa ser 3:2',im.size)
    for k in range(6):
        c=im.crop((round(k%3*W/3),round(k//3*H/2),round((k%3+1)*W/3),round((k//3+1)*H/2)));sal(encaixa(c),f'{i}-m{k+1}',400)
    import shutil;shutil.copy(f'{P}/skins/{i}-m{dict(lobo=4,koi=2).get(i,6)}.webp',f'{P}/skins/{i}-m.webp')
    print(i,'6 desenhos',im.size)
T=P+'/src/telas/temas.js';s=open(T).read();fs=os.listdir(P+'/skins')
for i in sorted({f.split('-')[0] for f in fs}):
    if not all(f'{i}-m{k}.webp' in fs for k in range(1,7)):continue
    m=re.search(r"\n  "+i+r": \{[^}]*\}",s)
    if m and 'mini: 1' not in m[0]:s=s.replace(m[0],m[0].replace('arte: 1','arte: 1, mini: 1'));print('desenhos próprios em',i)
open(T,'w').write(s);print('Agora rode: npm run monta')
