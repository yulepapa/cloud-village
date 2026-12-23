"""Fit the build-time line layer in the reference's 672-unit coordinate space.

Quadratic paths in the source field are measurements, not drawing commands.
Fit one stroke per shared boundary. Fixed eye polygons, region IDs and saved
ink stay in their original coordinate system.
"""
from collections import Counter
import json,hashlib
import math
import re
import numpy as np
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
from scipy.spatial import cKDTree
import cv2 as cv

OPS=re.compile(r'([MQLCZ])([^MQLCZ]*)')
def fmt(p):
    # Whole coordinates for straight spans, hundredths for spline handles.
    return ' '.join(f'{z:.2f}'.rstrip('0').rstrip('.') or '0' for z in p)

def length(b):
    return np.hypot(b[...,0],b[...,1])

def sample(d, step=1.0):
    """Arclength samples with a single copy of the closing vertex."""
    seq=[]
    for op,coords in OPS.findall(d):
        a=np.fromstring(coords.strip(),sep=' ').reshape(-1,2)
        if op=='M':
            p=a[0]
            seq.append(p[None])
            continue
        if op=='Z':
            if length(p-seq[0][0])>.001:seq.append(seq[0])
            break
        u=np.linspace(0,1,9)[1:,None]
        if op=='L':seq.append(a)
        elif op=='Q':seq.append((1-u)**2*p+2*u*(1-u)*a[0]+u*u*a[1])
        elif op=='C':
            u=np.linspace(0,1,33)[1:,None]
            seq.append((1-u)**3*p+3*u*(1-u)**2*a[0]+3*u*u*(1-u)*a[1]+u**3*a[2])
        p=a[-1]
    xy=np.concatenate(seq)
    arc=np.r_[0,np.cumsum(length(np.diff(xy,axis=0)))]
    t=np.linspace(0,arc[-1],max(3,round(arc[-1]/step))+1)
    pts=np.column_stack([np.interp(t,arc,col) for col in xy.T])
    return pts[:-1] if d.endswith('Z') else pts

def oval(p,limit,cheek=False):
    if len(p)<13:return
    (x,y),(a,b),angle=cv.fitEllipse(p.astype('float32'))
    # Foreshortened cheek dashes can collapse into jagged needles. Preserve
    # the direction and centre, with a minimum width for a rounded brush dab.
    slim=cheek and 1.4<a<5.5 and 7<b<22 and b>2.2*a
    if not slim and (a<=4.6 or b>3.9*a):return
    c=np.array([x,y]);s=math.sin(math.radians(angle));t=math.cos(math.radians(angle))
    basis=np.array([[t,s],[-s,t]])
    xy=(p-c)@basis.T
    error=abs(length(xy/[a*.5,b*.5])-1)*a*.5
    if not slim and (error.max()>limit or error.mean()>.42*limit):return
    # Reject self-folded loops, not just point clouds with a low residual.
    if abs(abs(cv.contourArea(p.astype('float32')))/(math.pi*a*b*.25)-1)>(.33 if slim else .055):return
    if slim:a,b=max(a,3.65),min(b,4.0*max(a,3.65))
    q=np.array([[a*.5,0],[0,b*.5]])@basis
    v=[*q,*-q,*q]
    out='M'+fmt(c+v[0])
    for i in range(4):
        end=c+v[i+1]
        out+='C'+' '.join(map(fmt,[c+v[i]+.55228475*v[i+1],end+.55228475*v[i],end]))
    return out+'Z'

def blur(p,s,closed):
    if closed:return gaussian_filter1d(p,s,axis=0,mode='wrap')
    # Odd reflection keeps the exact joints and avoids hooked endpoints.
    pad=math.ceil(4*s)
    return gaussian_filter1d(np.pad(p,((pad,pad),(0,0)),mode='reflect',reflect_type='odd'),s,axis=0)[pad:-pad]

def corners(p,closed):
    """A lasting change of direction, not a rapid alternating edge wobble."""
    if len(p)<13:return []
    xy=blur(p,.94,closed)
    def bend(d):
        idx=np.arange(len(p))
        a=xy-np.take(xy,idx-d,axis=0,mode='wrap' if closed else 'clip')
        b=np.take(xy,idx+d,axis=0,mode='wrap' if closed else 'clip')-xy
        return np.arccos(((a*b).sum(1)/(length(a)*length(b)+1e-9)).clip(-1,1))
    quick=bend(4);wide=bend(10)
    score=quick+.16*wide
    peaks=score==maximum_filter1d(score,11,mode='wrap' if closed else 'nearest')
    hot=(quick>0.76)&(quick>.47*wide)&(wide>.88)&peaks
    if not closed:hot[:4]=hot[-4:]=False
    return list(np.nonzero(hot)[0])

def fair(p,closed,scale,limit):
    if len(p)<5:return p
    width=min(scale,len(p)/4.7)
    # Cancel the O(sigma^2) radius shrinkage of Gaussian smoothing. Wide
    # low-curvature bends keep their silhouette instead of losing volume.
    q=2*blur(p,width,closed)-blur(p,width*math.sqrt(2),closed)
    offset=length(q-p)
    if offset.max()>limit:
        # Blend in a shorter fair curve around tight motifs only.
        near=2*blur(p,width*.48,closed)-blur(p,width*.48*math.sqrt(2),closed)
        local=maximum_filter1d(offset,7,mode='wrap' if closed else 'nearest')
        k=gaussian_filter1d(((local-limit*.75)/limit).clip(0,1),2,mode='wrap' if closed else 'nearest')
        q+=k[:,None]*(near-q)
    if not closed:q[0],q[-1]=p[0],p[-1]
    return q

def cubics(p,closed):
    """Compress a fair stroke to C1 cubic spans with end tangent continuity."""
    if closed:
        deriv=(np.roll(p,-1,0)-np.roll(p,1,0))/2
        p=np.vstack((p,p[0]));deriv=np.vstack((deriv,deriv[0]))
    else:
        deriv=np.gradient(p,axis=0,edge_order=2)
    out=[]
    def segment(i,j):
        a,b=p[i],p[j];n=j-i
        if n>110:
            m=(i+j)//2;segment(i,m);segment(m,j);return
        t=np.arange(n+1)[:,None]/n
        u=1-t
        if not closed and i==0 and j==len(p)-1:
            if length(p-(u*a+t*b)).max() < min(.63,.035*n):
                out.append('L'+fmt(b));return
        c=a+deriv[i]*n/3;d=b-deriv[j]*n/3
        approx=u**3*a+3*u*u*t*c+3*u*t*t*d+t**3*b
        err=length(approx-p[i:j+1])
        if n>4 and err.max()>.135:
            m=(i+j)//2;segment(i,m);segment(m,j)
        else:out.append('C'+' '.join(map(fmt,(c,d,b))))
    segment(0,len(p)-1)
    return ''.join(out)

def fit(p,closed,kind):
    isface=kind not in ('detail','outline')
    if closed:
        ellipse=oval(p,1.2 if isface else 2.05,kind=='cheeks')
        if ellipse:return ellipse
    scale,limit=(3.55,1.15) if isface else (9.4,2.0) if kind=='detail' else (10.5,2.4)
    breaks=corners(p,closed)
    if closed and not breaks:
        q=fair(p,True,scale,limit)
        return 'M'+fmt(q[0])+cubics(q,True)+'Z'
    if closed:
        m=breaks[0]
        p=np.vstack((p[m:],p[:m+1]))
        breaks=[n-m for n in breaks[1:]]
    indices=[0,*breaks,len(p)-1]
    parts=[cubics(fair(p[a:b+1],False,scale,limit),False) for a,b in zip(indices,indices[1:])]
    return 'M'+fmt(p[0])+''.join(parts)+('Z' if closed else '')

def parts(d):
    return ['M'+s for s in d.split('M')[1:]]

def prepare(shape,review=None):
    result=dict(shape)
    for name in ('outline','dark','mouth','nose','cheeks','light'):
        result[name]=''.join(fit(sample(d),True,name) for d in parts(shape[name]))
    rim=np.concatenate([sample(d,.25) for d in parts(result['outline'])])
    near=cKDTree(rim)
    spans=[(sample(d),d.endswith('Z')) for d in parts(shape['detail'])]
    tips=Counter(tuple(x) for p,loop in spans if not loop for x in (p[0],p[-1]))
    for p,loop in spans:
        if loop:continue
        for x in (p[0],p[-1]):
            if tips[tuple(x)]>1:continue
            gap,i=near.query(x)
            # Isolated detail ends meet the perimeter. Shared ends stay fixed.
            if gap<10:x[:]=rim[i]
    result['detail']=''.join(fit(p,loop,'detail') for p,loop in spans)
    if review:
        if hashlib.sha256(json.dumps(shape,sort_keys=True).encode()).hexdigest()!=review['source']:
            raise ValueError('Source changed. Check the reviewed lines before fitting.')
        for layer,edits in review.items():
            if layer in ('source','accent'):continue
            if layer=='inkStyle':
                if edits!='warm' or not all(review.get(k) for k in ('mouth','tongue','light','nose')):
                    raise ValueError('Warm ink requires separate mouth, tongue, teeth and nose paths')
                result[layer]=edits
                continue
            if isinstance(edits,list):result[layer]=''.join(edits)
            else:
                runs=parts(result[layer])
                for i,path in edits.items():runs[int(i)]=path
                result[layer]=''.join(runs)
        if 'accent' in review:result['accent']=review['accent']
    return result
