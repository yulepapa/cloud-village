"""Register fixed expressions for future additions. No camera access or runtime CV.
The reviewed first edition keeps its original masks and poses. Subsequent
artwork needs neither a numbered anchor nor an entry in the JS painter.
"""
from itertools import combinations
import math
import re

import cv2 as cv
import numpy as np
from PIL import Image
from catalog import packed


def outlines(d):
    """Sample the M Q... Z quadratic paths produced by story_zones.contours."""
    if not d:
        return []
    paths = []
    for chunk in d.strip().split('Z'):
        if not chunk.strip():
            continue
        if not re.fullmatch(r'\s*M[-\d. ,]+(?:Q[-\d. ,]+)+', chunk):
            raise ValueError('Expected the story eye layer in closed quadratic paths')
        def points(s):
            return np.array([float(t) for t in s.replace(',', ' ').split()])
        values = chunk.strip()[1:].split('Q')
        a = points(values[0])
        t = np.arange(8)[:, None] / 8
        curve = []
        for value in values[1:]:
            b, c = points(value).reshape(2, 2)
            curve.extend(a * (1-t)**2 + 2*b*t*(1-t) + c*t**2)
            a = c
        p = np.asarray(curve, dtype=np.float32)
        if (len(p)<24 or not np.isfinite(p).all() or p.min()<1 or p.max()>671
                or np.linalg.norm(a-p[0]) > 1 or cv.contourArea(p) < 40):
            raise ValueError('Invalid eye contour')
        paths.append(p)
    if not d.rstrip().endswith('Z'):
        raise ValueError('Unclosed eye contour')
    return paths


def fit(p):
    (x,y),(w,h),theta = cv.fitEllipse(p)
    # The pupil painter expects the horizontal radius first, even for a smiling eye.
    theta = (theta+90)%180-90
    if abs(theta)>45:
        theta += -90 if theta>0 else 90
        w,h = h,w
    ratio = cv.contourArea(p)/(math.pi*w*h/4)
    if not (.82 < ratio < 1.18 and min(w,h)>=9 and max(w,h)<=186 and .37<w/h<1.65):
        raise ValueError('Uncertain oval on eye layer. Review the expression.')
    return [round(x-.5,2),round(y-.5,2),round(w/2,2),round(h/2,2),round(theta,2)]


def glints(rgb):
    """Compact white reflection enclosed by a dark iris, not a white background."""
    hot = (rgb.min(2)>185).astype('uint8')
    _,_,stats,centers = cv.connectedComponentsWithStats(hot)
    angles = np.arange(48)*math.pi/24
    result = []
    for (_,_,w,h,a),(x,y) in zip(stats[1:],centers[1:]):
        if not (11<=a<=760 and 3<=min(w,h) and max(w,h)<=36 and .46<w/h<1.65
                and a/(w*h)>.46 and min(x,y,671-x,671-y)>24):
            continue
        radius = math.sqrt(a/math.pi)
        rings = np.arange(1.1,2.2,.2)[:,None]*radius
        ix = np.rint(x+rings*np.cos(angles)).astype(int).clip(0,671)
        iy = np.rint(y+rings*np.sin(angles)).astype(int).clip(0,671)
        ring = rgb[iy,ix]
        dark = (ring[:,:,1]<93)&(ring[:,:,0]<147)
        if dark.any(axis=0).mean()>=.72:
            result.append((float(x),float(y),radius))
    # Ignore the second, smaller catchlight within the same pupil.
    return [s for s in sorted(result,key=lambda s:-s[2])
            if not any(r>s[2] and math.hypot(s[0]-x,s[1]-y)<3.6*r for x,y,r in result)]


def detect(rgb, expected):
    """Conservative fallback for a 672 px 3D portrait supplied without an eye layer."""
    spots = glints(rgb)
    if not spots:
        raise ValueError('No confident pupils. Mark closed eyes or provide an eye layer.')
    # A bead, bow or glossy tail may also carry a highlight. Select the
    # unique plausible pair instead of blindly taking the two largest dots.
    candidates = sorted((s for s in spots if s[2]>=4.5),key=lambda s:s[0])
    angle = 0.
    pairs = []
    for left,right in combinations(candidates,2):
        (x,y,r),(u,v,s) = left,right
        tilt = math.atan2(v-y,u-x)
        if min(r,s)/max(r,s)>=.71 and abs(tilt)<=.62 and 6.35<(u-x)/max(r,s)<19:
            pairs.append((left,right,tilt))
    if expected==2 and len(pairs)==1:
        left,right,angle=pairs[0]
        major=[left,right]
    elif expected==1 and not pairs and spots[0][2]>=4.5 and (
            len(spots)==1 or spots[1][2]<.7*spots[0][2]):
        major=[spots[0]]
    else:
        raise ValueError('Uncertain number of open eyes. Check wink or add an eye layer.')
    # Remove thin lashes and find the dark pupil around each glint. Do not
    # extrapolate missing eyes or paint guessed marks on other characters.
    dark = ((rgb[:,:,1]<113)&(rgb[:,:,0]<159)).astype('uint8')
    paths = []
    for x,y,r in major:
        side = round(4.7*r)
        x0,y0 = round(x)-side,round(y)-side
        if min(x0,y0)<0 or max(x0,y0)+side*2>=672:
            raise ValueError('Cropped face. Provide a reviewed eye layer.')
        patch = dark[y0:y0+2*side,x0:x0+2*side].copy()
        cv.circle(patch,(side,side),round(1.28*r),1,-1)
        d = 2*round(.81*r)+1
        patch = cv.morphologyEx(patch,cv.MORPH_OPEN,cv.getStructuringElement(cv.MORPH_ELLIPSE,(d,d)))
        _,labels,stats,centers = cv.connectedComponentsWithStats(patch)
        k = labels[side,side]
        if not k or not 9<stats[k,4]/r**2<46:
            raise ValueError('Check the pupils against the 3D reference.')
        cx,cy = centers[k] + [x0+.5,y0+.5]
        if math.hypot(cx-x,cy-y)>2.5*r:
            raise ValueError('Iris and reflection too far apart.')
        w,h = np.clip(stats[k,2:4]/2,[2.38*r,2.78*r],[3.32*r,3.75*r])
        ang = np.arange(32)*math.pi/16
        c,s = math.cos(angle),math.sin(angle)
        p = np.stack((w*np.cos(ang),h*np.sin(ang)),axis=1) @ np.array([[c,s],[-s,c]])+[cx,cy]
        mid = (p+np.roll(p,-1,axis=0))*.5
        pair = lambda q:'%.2f %.2f'%tuple(q)
        paths.append('M'+pair(mid[-1])+''.join('Q'+pair(a)+' '+pair(b) for a,b in zip(p,mid))+'Z')
    return ''.join(paths)


def protect(data, paths, small, large):
    """Carve out the pen layer in both maps, never modifying the input files."""
    old_count = data['count']
    touch = None
    for size,raw,key in [(384,small,'packed'),(1152,large,'large')]:
        ids = np.frombuffer(raw,dtype='uint8').reshape(size,size).copy()
        seen = np.zeros_like(ids)
        for p in paths:
            # A subpixel safety margin also excludes antialiased contour pixels.
            points = np.rint((p*size/672-.5)*16).astype('int32')
            mask = np.zeros_like(ids)
            cv.fillPoly(mask,[points],1,shift=4)
            if not mask.any() or (seen&mask).any():
                raise ValueError('Overlapping eye masks')
            seen |= mask
        ids[cv.dilate(seen,np.ones((3,3),'uint8'))>0] = 0
        if size==384:
            touch=ids
        else:
            # The renderer samples this texel for each touch. Never restore a
            # label on the pupil even if rasterization rounds in another way.
            core=ids[1::3,1::3]
            if np.any((core==0)&(touch!=0)):
                raise ValueError('Touch and display masks disagree')
            core[:]=touch
        if set(np.unique(ids)) != set(range(old_count+1)):
            raise ValueError('An eye covers a whole paint cell. Review the segmentation.')
        if size==384:
            for i,(x,y,r) in enumerate(data['centers'],1):
                # Recheck the radius of the brush and the tap target after masking.
                dist = cv.distanceTransform((ids==i).astype('uint8'),cv.DIST_L2,5)
                if dist[y,x]+.1<r:
                    y,x = map(int,np.unravel_index(dist.argmax(),dist.shape))
                    if dist[y,x]<3:
                        raise ValueError('Eye left a paint cell too small to reach.')
                    data['centers'][i-1]=[x,y,round(float(dist[y,x]),1)]
        data[key] = packed(ids.tobytes())


def register(data, image, entry, small, large):
    """Use a reviewed mask if supplied. Closed eyes are not paint targets."""
    expected=entry.get('openEyes')
    if expected is not None and (type(expected) is not int or not 0<=expected<=8):
        raise ValueError('openEyes must be an integer from 0 to 8')
    layer = data['shape'].get('eyes','')
    if expected==0:
        if layer:
            raise ValueError('Closed expression conflicts with an eye mask')
        data['shape']['eyes']=''
        return []
    if not layer:
        with Image.open(image) as f:
            if f.size!=(672,672):
                raise ValueError('Expected the 672px original')
            rgb=np.asarray(f.convert('RGB'))
        layer=detect(rgb, 2 if expected is None else expected)
        data['shape']['eyes']=layer
    paths=outlines(layer)
    if not 1<=len(paths)<=8 or (expected is not None and len(paths)!=expected):
        raise ValueError('The number of eyes differs from the expression')
    # Prefer the largest pair and keep smaller companions separate.
    poses=sorted((fit(p) for p in paths),key=lambda e:-e[2]*e[3])
    if len(poses)>1:
        poses[:2]=sorted(poses[:2],key=lambda e:e[0])
    for i,pose in enumerate(poses):
        # A subtle inward gaze works without a hand-authored offset table.
        pose.append(0.0 if len(poses)==1 else (.32 if i%2==0 else -.32))
    protect(data,paths,small,large)
    return poses
