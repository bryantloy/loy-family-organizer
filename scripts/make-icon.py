# Draws the home-screen icon (LOY over a sunset and pier). Run: python3 scripts/make-icon.py public
import math, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
N=1024
def lerp(a,b,t): return tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))
img=Image.new('RGB',(N,N))
px=img.load()
horizon=640
for y in range(N):
    if y<horizon:
        t=y/horizon
        stops=[(0,(6,14,40)),(0.5,(22,40,110)),(0.8,(120,64,120)),(1.0,(255,140,50))]
        for (a,ca),(b,cb) in zip(stops,stops[1:]):
            if a<=t<=b: c=lerp(ca,cb,(t-a)/(b-a)); break
    else:
        t=(y-horizon)/(N-horizon)
        c=lerp((22,48,110),(6,14,34),t**0.8)
    for x in range(N): px[x,y]=c
d=ImageDraw.Draw(img,'RGBA')
# sun glow
glow=Image.new('L',(N,N),0); gd=ImageDraw.Draw(glow); gd.ellipse((512-330,horizon-330,512+330,horizon+330),fill=150)
glow=glow.filter(ImageFilter.GaussianBlur(90))
img.paste(Image.new('RGB',(N,N),(255,140,50)),(0,0),glow)
d=ImageDraw.Draw(img,'RGBA')
# sun (half above horizon)
sun=Image.new('RGBA',(N,N),(0,0,0,0)); sd=ImageDraw.Draw(sun)
R=170; cx,cy=512,horizon-20
for r in range(R,0,-2):
    t=r/R; sd.ellipse((cx-r,cy-r,cx+r,cy+r),fill=lerp((255,214,110),(255,130,30),t)+(255,))
mask=Image.new('L',(N,N),0); ImageDraw.Draw(mask).rectangle((0,0,N,horizon),fill=255)
img.paste(sun,(0,0),Image.composite(sun.split()[3],Image.new('L',(N,N),0),mask))
d=ImageDraw.Draw(img,'RGBA')
# sun reflection on water
for i,y in enumerate(range(horizon+14,horizon+150,22)):
    w=int(150*(1-i*0.13)); d.rounded_rectangle((512-w,y,512+w,y+7),4,fill=(255,150,60,170-i*18))
# pier silhouette
deck_y=horizon-70
d.rectangle((560,deck_y,1024,deck_y+16),fill=(10,18,34))
d.rectangle((560,deck_y-34,1024,deck_y-26),fill=(10,18,34))
for x in range(580,1024,62):
    d.rectangle((x,deck_y-34,x+8,deck_y),fill=(10,18,34))
    d.rectangle((x,deck_y+16,x+12,horizon+30),fill=(10,18,34))
# waves
def wave(y0,amp,col,width,phase):
    pts=[(x, y0+amp*math.sin(x/170+phase)) for x in range(-20,N+40,8)]
    d.line(pts,fill=col,width=width,joint='curve')
wave(800,30,(40,110,255,255),34,0.3)
wave(860,28,(255,138,30,255),26,1.4)
# text
f=ImageFont.truetype('/usr/share/fonts/opentype/inter/InterDisplay-BlackItalic.otf',290)
txt='LOY'; bb=d.textbbox((0,0),txt,font=f); tw=bb[2]-bb[0]; th=bb[3]-bb[1]
tx=(N-tw)//2-bb[0]; ty=230-bb[1]
sh=Image.new('RGBA',(N,N),(0,0,0,0)); ImageDraw.Draw(sh).text((tx+10,ty+14),txt,font=f,fill=(0,0,0,170))
img.paste(sh.filter(ImageFilter.GaussianBlur(10)),(0,0),sh.filter(ImageFilter.GaussianBlur(10)))
d=ImageDraw.Draw(img,'RGBA')
d.text((tx,ty),txt,font=f,fill=(255,255,255))
# orange underline
out=sys.argv[1]
img.save(out+'/icon-master.png')
for s,name in [(512,'icon-512.png'),(192,'icon-192.png'),(180,'apple-touch-icon.png')]:
    img.resize((s,s),Image.LANCZOS).save(out+'/'+name,optimize=True)
