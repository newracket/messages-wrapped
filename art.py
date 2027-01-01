"""Draw the original pixel skyline and mascot. Run with Pillow to regenerate."""
from PIL import Image, ImageDraw, ImageColor
from random import Random
from math import sin, cos, hypot, pi
rng = Random(17)
R = rng.randint
pick = rng.choice
W,H=600,140
im=Image.new('RGB',(W,H))
d=ImageDraw.Draw(im)
def box(x,y,w,h,c):
    d.rectangle((x,y,x+w-1,y+h-1),c)
def line(p,c,w=1):d.line(p,c,width=w)
def poly(p,c):d.polygon(p,c)
def oval(x,y,w,h,c):d.ellipse((x-w,y-h,x+w,y+h),c)
def color(c):return ImageColor.getrgb(c) if isinstance(c,str) else c
def mix(a,b,t):return tuple(round(x+(y-x)*min(1,max(0,t))) for x,y in zip(color(a),color(b)))
# Sunset
for y in range(H):
    gradient=['#261957','#433095','#7d46c6','#c76ad9','#ff94b3','#ffbf9a','#c253ae','#702f99','#291957']
    t=y/18
    sky=mix(gradient[int(t)],gradient[int(t)+1],t%1)
    for x in range(W):
        c=mix(sky,'#ffad99',max(0,1-hypot(x-401,(y-94)*2.8)/110)**2)
        im.putpixel((x,y),c)
for i in range(80):
    x,y=R(0,W),R(24,101)
    box(x,y,R(3,45),1,mix(im.getpixel((min(599,x),y)),'#ffa5cd',0.2))
def star(x,y,n,c):
    box(x-n,y,2*n+1,1,c);box(x,y-n-1,1,2*n+3,c)
    if n>1:box(x-1,y-1,3,3,c)
for i in range(275):
    x,y=R(0,599),R(0,78)
    box(x,y,1,1,mix(im.getpixel((x,y)),'#ffeee4',rng.uniform(.12,.94)))
for x,y,n in [(22,18,1),(72,80,2),(168,18,2),(292,28,2),(344,12,1),(390,39,1),(557,34,2),(585,12,1),(327,52,1),(242,63,1),(495,12,1),(421,17,2)]:
    star(x,y,n,pick(['#ffe398','#fff7d9','#f5caff']))
for x,y in [(320,28),(527,20),(230,14)]:
    for j in range(30):
        xx,yy=x+j,y-j//3
        box(xx,yy,2,1,mix(im.getpixel((xx,yy)),'#ffd0ef',(1-j/30)**2))
    star(x,y,1,'#fffac1')
# Moon with a graduated halo
for x in range(336,399):
    for y in range(0,58):
        a=hypot(x-367,y-27)
        c=mix(im.getpixel((x,y)),'#ffbb99',.3*max(0,1-a/28)**2)
        if a<13 and hypot(x-373,y-22)>11.8:c='#ffdf99' if a>11.7 else '#fff6bf'
        im.putpixel((x,y),color(c))
star(377,22,1,'#fff6af')
# Stepped banks of clouds
def cloud(x,y,w,h,top,mid,low):
    bumps=[(R(x,x+w),R(2,h)) for _ in range(w//5)]+[(x+w//2,h)]
    for i in range(x-h,x+w+h,2):
        hi=max([int((r*r-(i-a)**2)**.5) for a,r in bumps if abs(i-a)<r]+[0])
        if hi:
            j=y-hi//2*2
            box(i,j,2,y-j+1,top);box(i,j+2,2,y-j+1,mid)
            if hi>6:box(i,j+6,2,y-j-3,low)
    for k in range(w//3):
        box(R(x-h,x+w),y+R(0,6),R(3,19),1,pick([mid,low]))
for v in [(218,70,90,16),(317,80,37,9),(400,77,46,11),(520,58,100,18),(581,30,38,13),(180,43,65,11)]:
    cloud(*v,'#ffb4c9','#f08dd1','#e480d2')
for v in [(154,89,145,27),(299,97,42,13),(512,87,54,14),(568,82,76,26)]:
    cloud(*v,'#ffadd0','#c469ce','#a65cc8')
# Skyline layers with stepped terraces and rooftop antennas
for layer,(base,shade,light) in enumerate([(97,'#a157ac','#e984b0'),(108,'#673b99','#bc69c6'),(121,'#452777','#9764c2'),(142,'#28194f','#573493')]):
    x=-8
    while x<600:
        w=R(5,13)+layer*3
        y=base-R(0,20)-int(17*(1+cos(x*.021))*.45)
        if layer>=2 and x>545:y-=R(6,23)
        box(x,y,w,146-y,shade);box(x,y,2,146-y,light)
        box(x+2,y-2,w-4,2,shade)
        if R(0,3)==1:
            box(x+w//2,y-10,1,10,shade);box(x+w//2,y-11,1,1,'#ff7195')
        stride=3+layer//2
        for u in range(x+3,x+w-1,stride):
            for v in range(y+3,140,stride+1):
                if R(0,10)<6:box(u,v,1+layer//2,2,pick([light,light,'#ffae93','#ffd79a','#fc84bb']) if layer>0 else light)
        x+=w+R(0,3)
# Foreground water tower, rooftop and power lines
for x,y in [(315,95),(572,71)]:
    box(x,y,2,58,'#281846');box(x-4,y+4,11,2,'#291949');box(x-6,y+9,15,1,'#281746')
    for dx in [-3,4]:box(x+dx,y+2,1,2,'#25194b')
    for k in (0,5):
        line([(x-112+i,y+5+k+int(19*sin(i*pi/112))) for i in range(113)],'#301953')
        line([(x+i,y+5+k+int(12*sin(i*pi/95))) for i in range(96)],'#301953')
box(385,113,168,27,'#20133d');box(387,117,163,3,'#45237c')
box(381,111,176,6,'#211344');box(382,111,174,2,'#da7bc7');box(383,113,172,2,'#6635a0')
for x in range(388,550,19):
    box(x,121,16,2,'#331f65');box(x+1,128,14,12,'#130f2e')
    for i in range(3):
        box(x+3+i*4,130,2,10,pick(['#6c42b1','#422875','#b564c1']))
# Fade left skyline into the text area
for x in range(425):
    for y in range(H):
        t=max(0,min(1,(x-83-y*.18)/308))
        weight=(.93-.86*(t*t*(3-2*t)))
        bg=mix('#281962','#1e123f',y/H)
        c=mix(im.getpixel((x,y)),bg,weight)
        im.putpixel((x,y),c)
for i in range(125):
    x,y=R(0,321),R(0,139);box(x,y,1,1,mix(im.getpixel((x,y)),'#b9aeff',rng.uniform(.1,.6)))
for x,y,n in [(11,73,1),(132,14,1),(217,122,1),(270,45,1),(285,105,2),(304,66,1),(248,21,2),(165,101,1)]:
    star(x,y,n,pick(['#ad86fb','#ffd5a7','#eee3ff']))
# Cat sprite
ink='#221540'; purple='#5942ae';white='#fff6ed';shadow='#c1b4ff';pink='#ff92b1'
def rr(x,y,w,h,r,c):
    d.rounded_rectangle((x,y,x+w-1,y+h-1),radius=r,fill=c)
oval(466,111,49,3,'#251348')
# Curved tail
for width,c in [(14,ink),(10,shadow),(7,white)]:
    yy=-1 if width==7 else 0
    for x,y in [(486,102),(499,103),(505,102),(511,99),(514,94),(515,88),(514,85),(511,83),(508,83)]:
        oval(x,y+yy,width//2,width//2,c)
# Body
rr(432,68,62,43,18,ink);rr(435,71,56,38,16,shadow);rr(437,72,50,34,15,white)
# Headset band
oval(460,58,40,36,ink);oval(460,58,38,34,'#be99ff');oval(460,60,36,34,'#754ccd');oval(460,61,34,33,ink)
# Outer ears and head
for s in [-1,1]:
    def shape(coords,c):
        poly([(460+s*x,y) for x,y in coords],c)
    shape([(7,40),(22,24),(29,24),(32,31),(34,55),(7,56)],ink)
    shape([(9,42),(23,27),(27,27),(29,32),(31,55),(9,56)],white)
    shape([(16,43),(24,32),(26,32),(28,47)],pink)
    shape([(23,37),(26,36),(27,44),(21,43)],'#f76e9e')
rr(424,36,72,48,21,ink)
rr(427,39,66,42,18,shadow)
rr(427,38,63,40,17,white)
for s in (-1,1):
    shape([(12,41),(23,28),(27,29),(29,45),(25,42),(25,34),(22,34),(16,42)],white)
# Ear cups
for x in (417,486):
    rr(x,46,18,28,7,ink);rr(x+2,48,14,23,6,'#8051df')
    rr(x+3,49,11,17,4,'#b88aff');rr(x+4,51,9,16,4,'#5833a6')
    box(x+5,50,6,2,'#efccff');box(x+6,55,4,8,'#9672ff')
# Face
for x in (441,466):
    rr(x,53,7,11,3,ink);box(x+1,54,3,3,'#ffffff');box(x+4,61,2,1,'#8e61ce')
    rr(x+(-5 if x==441 else 2),65,9,4,2,pink)
    box(x+(-3 if x==441 else 4),65,1,2,'#ffd0cd')
line([(451,63),(451,65),(453,67),(455,67),(457,65),(457,63),(457,65),(459,67),(461,67),(463,65),(463,63)],ink,2)
# Controller
poly([(439,84),(444,81),(472,81),(479,87),(481,99),(477,104),(471,104),(466,99),(450,99),(445,104),(437,104),(434,100)],ink)
rr(440,84,35,12,4,'#635293');rr(438,89,9,12,3,'#493472');rr(469,89,9,12,3,'#493472')
box(442,88,8,3,ink);box(445,85,3,9,ink);box(466,89,3,3,'#57edcc');box(470,86,3,3,'#ff91af')
box(455,91,5,2,'#cabfff')
for x in (431,475):
    rr(x,85,12,13,5,ink);rr(x+2,87,8,9,4,white)
for x in (438,465):
    rr(x,100,18,13,6,ink);rr(x+2,102,14,9,5,shadow);rr(x+2,102,12,7,4,white)
    box(x+6,107,2,3,shadow);box(x+10,107,2,3,shadow)
# Heart, musical notes and sparkles
for i,row in enumerate(['01100110','12211221','13222221','12222221','01222210','00122100','00011000']):
    for j,k in enumerate(row):
        if k!='0':box(507+j*2,34+i*2,2,2,['',ink,'#ff698f','#ffdae5'][int(k)])
for x,y in [(396,54),(531,66)]:
    box(x,y,2,10,ink);box(x,y,9,3,ink);box(x+7,y,2,9,ink)
    rr(x-4,y+7,6,5,2,ink);rr(x+3,y+6,6,5,2,ink)
for x,y in [(416,78),(502,23),(534,98),(390,87),(552,56)]:
    star(x,y,2,'#ffed99')
im.save('assets/night.png')
# A data URL keeps the downloadable canvas origin-clean on file://.
import base64
from pathlib import Path
Path('assets/sky.js').write_text("window.sky='data:image/png;base64,"+
    base64.b64encode(Path('assets/night.png').read_bytes()).decode()+"';")
