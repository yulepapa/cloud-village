"""Reference-guided decoration. Source artwork, hit IDs and saved PNGs stay immutable.

The small art-direction file is written on a 384 unit proof. All output paths
share the 672 unit coordinate system of the source. App and paper consume
the same paths. A mark never creates another fill target.
"""
import hashlib
import math
import re
import cv2 as cv
import numpy as np
from PIL import Image
from story_pen import parts, sample, fmt

S=672/384
palette=dict(ink='#482831',nose='#70312b',pink='#ff7581',lip='#842537',
             tongue='#ff7883',tooth='#fffdfa',gold='#ffda4f',amber='#ffac23',
             white='#ffffff',sky='#68daf0',blue='#3473cb',cream='#ffe1b5',
             teal='#16aa9b',leaf='#61af51',red='#ff5766',plum='#a061b2')
def transform(d, x=0, y=0, w=1, h=1, angle=0):
    """Scale/rotate paths in the proof coordinate system, including ellipses."""
    if not re.fullmatch(r'[MCLQZ0-9. \-]+',d):raise ValueError('Use absolute M/L/Q/C/Z path commands')
    a=math.radians(angle);c=math.cos(a);s=math.sin(a)
    out=[]
    for k,coords in re.findall(r'([MCLQZ])([^MCLQZ]*)',d):
        points=np.fromstring(coords.strip(),sep=' ').reshape(-1,2)
        if len(points)!={'M':1,'L':1,'Q':2,'C':3,'Z':0}[k]:raise ValueError(d)
        out.append(k)
        if len(points):
            out.append(' '.join(fmt(np.array([x+u*w*c-v*h*s,y+u*w*s+v*h*c])*S) for u,v in points))
    return ''.join(out)
circle='M1 0C1 .552 .552 1 0 1C-.552 1 -1 .552 -1 0C-1 -.552 -.552 -1 0 -1C.552 -1 1 -.552 1 0Z'

class Drawing:
    def __init__(self):
        self.layers=[]
    def path(self,color,width,d):
        if not d:return
        if color not in palette and color and not re.fullmatch('#[0-9a-f]{6}',color):
            raise ValueError(color)
        self.layers.append([palette.get(color,color),round(width*S,2),d])
    def dot(self,col,x,y,rx,ry=None,angle=0,edge=0):
        self.path(col,edge,transform(circle,x,y,rx,ry or rx,angle))
    def stroke(self,d,width=1.48):
        self.path('',width,transform(d))
    def smile(self,actor,x,y,w,h,angle=0,form=''):
        """w and h describe the opening, y is the upper lip."""
        def add(c,pen,d):
            self.path(c,pen,transform(d,x,y,w,h,angle))
        edge=max(.7,min(1.45,w*.054))
        if form=='o':
            add('lip',edge,'M-.45 .48C-.48 -.13 .38 -.14 .44 .43C.52 1.12 -.4 1.2 -.45 .48Z')
            add('tongue',0,'M-.36 .64Q0 .4 .4 .59C.36 1.03 -.29 1.08 -.36 .64Z')
            return
        if form=='tiny':
            self.path('',edge+.5,transform('M-.5 0Q0 1 .5 0',x,y,w,h,angle))
            return
        upper='M-.5 0Q-.15 .16 0 -.07Q.15 .16 .5 0' if actor in (1,3,4,8,11) else 'M-.5 0Q0 .15 .5 0'
        d=upper+'C.41 1.32 -.38 1.33 -.5 0Z'
        add('lip',edge,d)
        add('tongue',0,'M-.357 .57Q-.045 .21 .369 .51C.207 1.13 -.207 1.14 -.357 .57Z')
        add('',edge,d)
        if actor in (1,4):
            add('tooth',edge*.73,'M-.22 .035Q-.08 .03 0 -.07L0 .18Q-.05 .30 -.19 .21Z')
            add('tooth',edge*.73,'M0 -.07Q.09 .03 .22 .035L.19 .21Q.05 .30 0 .18Z')
        if actor in (3,11):
            add('tooth',edge*.65,'M.18 .04Q.31 .06 .44 .012Q.35 .36 .18 .04Z')
        if actor==10:
            add('',edge*1.2,'M-.51 .02Q0 -.69 .53 0Q.5 1.04 .03 1.10Q-.45 1.03 -.51 .02Z')
    def button(self,x,y,r):
        self.path('gold',max(.85,r*.108),transform('M-.48 -.48C-.53 -1.14 .53 -1.14 .48 -.48C1.14 -.53 1.14 .53 .48 .48C.53 1.14 -.53 1.14 -.48 .48C-1.14 .53 -1.14 -.53 -.48 -.48Z',x,y,r*1.12,r*1.12))
        self.dot('amber',x,y,r*.33,edge=max(.7,r*.08))
    def nose(self,actor,x,y,w,h,angle=0,form=''):
        if actor in (2,12) or form=='snout':
            self.dot('#ff8992',x,y,w,h,angle,1.25)
            self.path('nose',0,transform('M-.46 -.17C-.55 -.58 -.21 -.53 -.23 -.03C-.18 .42 -.50 .40 -.46 -.17ZM.22 -.17C.16 -.56 .5 -.55 .46 -.02C.48 .43 .16 .4 .22 -.17Z',x,y,w,h,angle))
        elif actor in (5,6,7) or form=='dots':
            self.path('nose',0,transform(circle,x-w,y,w*.33,h,angle)+transform(circle,x+w,y+w*.032*angle,w*.33,h,angle))
        elif actor==10 or form=='beak':
            self.path('amber',1.1,transform('M-1 0Q0 -1.6 1 0Q0 1.5 -1 0Z',x,y,w,h,angle))
        else:
            self.dot('pink' if actor in (1,4) else 'nose',x,y,w,h,angle,1.0)
    def brow(self,x,y,w,angle=0):
        self.path('ink',0,transform('M-.5 .06C-.31 -.28 .18 -.23 .47 .005Q.57 .148 .405 .125Q0 -.07 -.397 .177Q-.54 .23 -.5 .06Z',x,y,w,w,angle))
    def rose(self,x,y,w=1,angle=20,n=2):
        for i in range(n):
            t=i-.5*(n-1)
            self.dot('pink',x+t*w*9.1,y+t*w*(angle-20)*.18,2.45*w,6.35*w,angle)
    def finish(self,actor,notes):
        for d in notes.get('trim',[]):self.stroke(d,1.65)
        for d in notes.get('strokes',[]):self.stroke(d)
        for color,width,d in notes.get('paths',[]):self.path(color,width,transform(d))
        for a in notes.get('dots',[]):self.dot(*a)
        for a in notes.get('brows',[]):self.brow(*a)
        for a in notes.get('blush',[]):self.rose(*a)
        for a in notes.get('mouths',[]):self.smile(*a)
        if notes.get('nose'):self.nose(actor,*notes['nose'])
        for a in notes.get('pins',[]):self.button(*a)
        return self.layers


def safe_centers(data,raw):
    """Keep each original hint and ID accessible. A decoration over a
    paint target becomes a pen outline so the child chooses its colour.
    This includes small badges, tyres, paw pads and lamp covers.
    """
    labels=np.frombuffer(raw,dtype=np.uint8).reshape(384,384)
    targets=np.array([y*384+x for x,y,_ in data['centers']])
    sizes=np.bincount(labels.ravel())
    blocked=np.zeros_like(labels)
    # Keep a genuine crossing between regions sharing a pigment. A medal
    # or a lamp can straddle an entire seam even if both centres stay clear.
    flat=labels.ravel()
    edges={}
    for step in (1,384):
        a,b=flat[:-step],flat[step:]
        for pos in np.flatnonzero((a!=b)&(a>0)&(b>0)):
            i,j=sorted((int(a[pos]),int(b[pos])))
            if data['colors'][i-1]==data['colors'][j-1]!='#ffffff':
                edges.setdefault((i,j),[]).append((pos,pos+step))
    seams=[np.array(p) for p in edges.values() if len(p)>=3]
    cuts=list(data['shape'].get('cut',()))
    for index,layer in enumerate(data['shape']['art']):
        c,width,d=layer
        if not c:continue
        mask=np.zeros_like(labels)
        for p in parts(d):
            xy=np.rint((sample(p,.5)/S-.5)*16).astype('int32')
            cv.fillPoly(mask,[xy],1,shift=4)
        candidate=blocked|cv.dilate(mask,np.ones((3,3),'uint8'))
        left=np.bincount(labels[candidate==0],minlength=len(sizes))
        avoid=(candidate.ravel()[targets].any() or np.any(left[1:] < sizes[1:]*.55)
               or any(np.count_nonzero(~candidate.ravel()[p].any(axis=1))<3 for p in seams))
        if avoid:
            cuts.append(index)
            layer[:2]=['',max(2.15,width)]
        else:
            blocked=candidate
    if cuts:data['shape']['cut']=cuts

def decorate(data,path,entry,eyes,notes,raw):
    actor=entry['actor']
    shape=data['shape']
    if notes is not None:
        if (notes['actor']!=actor or notes['title']!=entry['title']
                or notes['image']!=hashlib.sha256(path.read_bytes()).hexdigest()):
            raise ValueError(f"Check changed original or character on sheet {entry['number']}")
        layers=Drawing().finish(actor,notes)
        if notes.get('trim'):
            shape['cut']=list(range(len(notes['trim'])))
        if notes.get('curves'):
            lines=parts(shape['detail'])
            for index,d in notes['curves'].items():
                lines[int(index)]=transform(d) if d else ''
            shape['detail']=''.join(lines)
    else:
        layers=automatic(data,path,actor,eyes)
    for name in ('dark','mouth','light','nose','cheeks'):
        shape[name]=''
    shape.update(inkStyle='warm',art=layers)
    safe_centers(data,raw)

def gold_pin(rgb,eyes,mouth):
    """Recognise only an isolated warm flower below the face, with a
    compact outline, petal valleys and specular bead highlights."""
    x,y=mouth
    hsv=cv.cvtColor(rgb,cv.COLOR_RGB2HSV)
    yellow=cv.inRange(hsv,(12,118,164),(36,255,255))
    yellow=cv.morphologyEx(yellow,cv.MORPH_CLOSE,np.ones((5,5),'uint8'))
    candidates=[]
    for contour in cv.findContours(yellow,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)[0]:
        a,b,w,h=cv.boundingRect(contour)
        cx=a+w/2;cy=b+h/2
        if not (18<=min(w,h) and max(w,h)<=68 and .73<w/h<1.34
                and y+32<cy<y+184 and abs(cx-x)<108):continue
        if any(math.hypot(cx-u,cy-v)<max(rx,ry)+w/2 for u,v,rx,ry,*_ in eyes):continue
        hull=cv.convexHull(contour)
        area=cv.contourArea(contour)
        if not (.47<area/(w*h)<.84 and .72<area/cv.contourArea(hull)<.97):continue
        lit=hsv[b:b+h,a:a+w]
        glints=(lit[:,:,2]>231)&(lit[:,:,1]<120)
        if cv.connectedComponents(glints.astype('uint8'))[0]<4:continue
        candidates.append((abs(cx-x)+abs(cy-y-90),cx/S,cy/S,(w+h)/(4*S)))
    return min(candidates)[1:] if candidates else None


def automatic(data,path,actor,eyes):
    """Rebuild the features measured at source import. Use the face axis,
    mouth aspect, actual snout and cheek shapes, including companion mouths.
    A missing or ambiguous expression is a review item, not a guessed smile.
    """
    with Image.open(path) as im:
        if im.size!=(672,672):raise ValueError('Expected a 672 square reference')
        rgb=np.array(im.convert('RGB'))
    s=data['shape']
    def bounds(d):
        p=sample(d)
        a,b=p.min(0);x,y=p.max(0)
        return ((x+a)*.5,(y+b)*.5,x-a,y-b)
    mouths=sorted((bounds(d) for d in parts(s['mouth'])),key=lambda t:t[2]*t[3],reverse=True)
    if not mouths or not (6<=mouths[0][2]<=138 and 4<=mouths[0][3]<=136):
        raise ValueError(f'Check mouth guide for {path.name} or supply a reviewed finish')
    x,y,w,h=mouths[0]
    angle=0
    if len(eyes)>=2:
        left,right=sorted(eyes[:2],key=lambda e:e[0])
        angle=math.degrees(math.atan2(right[1]-left[1],right[0]-left[0]))
        if abs(angle)>42:angle=0
    face=Drawing()
    for d in parts(s['cheeks']):
        u,v,a,b=bounds(d)
        if min(a,b)>=2 and max(a,b)<55:
            face.path('pink',0,d)
    for d in parts(s['dark']):
        u,v,a,b=bounds(d)
        if max(a,b)<4:continue
        if any(abs(u-l)<r*.47 and abs(v-t)<f*.45 for l,t,r,f in mouths):continue
        # Snout nostrils are reconstructed as a pair below.
        if s['nose'] and abs(u-x)<w*.92 and y-h*1.4<v<y:continue
        near=abs(x-u)<max(27,w*.75) and y-h*1.8<v<y-h*.3
        face.path('pink' if near and actor in (1,4) else 'nose' if near else 'ink',
                  .8 if near and a>10 else 0,d)
    for index,(cx,cy,mw,mh) in enumerate(mouths):
        if mw<4 or mh<2:continue
        roll=angle if not index else 0
        t=math.radians(roll)
        kind='o' if mw<.69*mh else 'tiny' if mh<.27*mw else ''
        face.smile(actor if not index else 0,(cx+math.sin(t)*mh*.5)/S,
                   (cy-math.cos(t)*mh*.49)/S,mw/S,mh/S,roll,kind)
    for d in parts(s['nose']):
        u,v,a,b=bounds(d)
        if actor in (2,12):face.nose(actor,u/S,v/S,a/(2*S),b/(2*S),angle)
        else:face.path('amber' if actor==10 else 'nose',1.05,d)
    pin=gold_pin(rgb,eyes,(x,y))
    if pin:face.button(*pin)
    return face.layers
