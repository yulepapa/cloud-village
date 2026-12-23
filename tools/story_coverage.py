"""Determine which saved samples are visible under a fitted stroke.
This only produces sparse indices, never a bitmap, a new fill target or a
replacement for the original 384x384 save, hit or 1152x1152 relief map.
"""
import base64
import cv2 as cv
import numpy as np
from story_pen import parts,sample

SIZE=768

def fit_insets(shape,assignments,labels,solid,dst,src,ref):
    """Bring a reviewed inset's fill to its actual pen line. Nested insets
    override their parent. Only borrow nearby samples from the named material.
    """
    from scipy.spatial import cKDTree
    patch=np.zeros_like(solid)
    for k,identifiers in assignments:
        path=shape['art'][k][2]
        if k not in shape['cut'] or not path.endswith('Z') or not identifiers:
            raise ValueError('Insets require a closed, paintable contour')
        poly=[np.rint((sample(p,.4)*SIZE/672-.5)*16).astype('int32') for p in parts(path)]
        cv.fillPoly(patch,poly,int(k)+1,shift=4)
    lookup=np.full(SIZE*SIZE,-1,dtype='int32')
    lookup[dst]=src
    for k,identifiers in assignments:
        y,x=np.nonzero((patch==k+1)&(solid!=0))
        ay,ax=np.nonzero(np.isin(labels,identifiers))
        if not len(ay) or 0 in identifiers:raise ValueError('Missing inset material')
        distances,nearest=cKDTree(np.c_[ay,ax]).query(np.c_[y//2,x//2])
        if not len(y) or distances.max()>48:
            raise ValueError('Check inset and material alignment before registering')
        idx=y*SIZE+x
        donor=ay[nearest]*384+ax[nearest]
        lookup[idx]=donor
        ref.ravel()[idx]=labels.ravel()[donor]
    where=np.flatnonzero(lookup>=0)
    return where,lookup[where]


def coverage(shape,raw,insets=()):
    # Compare on a double-resolution display grid. A narrow barrier through
    # the shared stroke centre separates cells even at acute T junctions.
    def projected(layer):
        pts=[sample(s,.65) for s in parts(shape[layer])]
        return [np.rint((p*SIZE/672-.5)*16).astype('int32') for p in pts]
    outer=projected('outline')
    inner=projected('detail')
    solid=np.zeros((SIZE,SIZE),np.uint8)
    cv.fillPoly(solid,outer,1,shift=4)
    wall=np.zeros_like(solid)
    cv.polylines(wall,outer,True,1,1,shift=4)
    cv.polylines(wall,inner,False,1,1,shift=4)
    for poly,d in zip(inner,parts(shape['detail'])):
        if d.endswith('Z'):cv.polylines(wall,[poly],True,1,1,shift=4)
    # Give junctions the same round overlap as Canvas stroke caps. Then
    # restore the nearest interior up to the centre of each separating stroke.
    padded=cv.dilate(wall,cv.getStructuringElement(cv.MORPH_ELLIPSE,(5,5)))
    region=solid & (1-padded)
    count,component=cv.connectedComponents(region,connectivity=4)
    for _ in range(3):
        outside=(component==0)&(solid!=0)&(wall==0)
        spread=cv.dilate(component.astype('uint16'),cv.getStructuringElement(cv.MORPH_CROSS,(3,3)))
        component[outside]=spread[outside]
    labels=np.frombuffer(raw,np.uint8).reshape(384,384)
    original=labels.repeat(2,axis=0).repeat(2,axis=1)
    # A white facial feature is not a piece of uncoloured paper. Its pixels
    # are rendered after the brush, and don't vote on nearby materials.
    hist=np.bincount((component*128+original).ravel(),minlength=count*128).reshape(-1,128)
    hist[:,0]=0
    owners=np.argmax(hist,axis=1).astype('uint8')
    totals=hist.sum(1)
    reliable=hist.max(1)>=np.maximum(6,.78*totals)
    reliable[0]=False
    ref=owners[component]
    # Keep the original material in ambiguous regions. A donor must be
    # local and in the very same component. This also protects small islands.
    valid=reliable[component]
    fixed=np.zeros_like(solid)
    for name in ('eyes','cheeks','mouth','dark','nose'):
        if shape[name]:cv.fillPoly(fixed,projected(name),1,shift=4)
    hidden=cv.erode(fixed,np.ones((3,3),'uint8'))>0
    want=valid & (ref!=original) & ~hidden
    # Removing old solid expressions can uncover empty samples deep in the
    # face, including on the wall between two materials. Extend only the
    # nearest pigment into those interior voids. Never replace active texels.
    if shape.get('art'):
        void=(solid!=0)&(original==0)&~hidden
        yy,xx=np.nonzero(void)
        if len(yy):
            # Nearest points are needed only at uncovered positions.
            from scipy.spatial import cKDTree
            rim=(labels!=0)&(cv.erode(labels,np.ones((3,3),'uint8'))==0)
            ay,ax=np.nonzero(rim)
            dist,indices=cKDTree(np.c_[ay,ax]).query(np.c_[yy//2,xx//2])
            ok=dist<15.8
            extra=yy[ok]*SIZE+xx[ok]
            sources=ay[indices[ok]]*384+ax[indices[ok]]
        else:extra=sources=np.empty(0,dtype=int)
    else:extra=sources=np.empty(0,dtype=int)
    if not want.any() and not len(extra):return ''
    donor=valid & (ref==original)
    # One ring of unchanged donors prevents bilinear colour seams in the album.
    halo=(cv.dilate(want.astype('uint8'),np.ones((3,3),np.uint8))>0)&donor
    y,x=np.nonzero(want|halo)
    dst=y*SIZE+x
    target=component[y,x]
    src=np.full(len(y),-1,dtype='int32')
    anchored=donor[y,x]
    src[anchored]=(y[anchored]//2)*384+x[anchored]//2
    if want.any():
        from scipy.spatial import cKDTree
        for part in np.unique(component[want]):
            k=np.flatnonzero((target==part)&~anchored)
            left=max(0,x[k].min()-18);right=min(SIZE,x[k].max()+19)
            top=max(0,y[k].min()-18);bottom=min(SIZE,y[k].max()+19)
            patch=np.s_[top:bottom,left:right]
            dy,dx=np.nonzero((component[patch]==part)&donor[patch])
            if not len(dx):continue
            dy+=top;dx+=left
            dist,nearest=cKDTree(np.column_stack((dy,dx))).query(np.column_stack((y[k],x[k])))
            keep=dist<=17
            src[k[keep]]=dy[nearest[keep]]//2*384+dx[nearest[keep]]//2
    keep=src>=0
    if len(extra):
        # The same-component mapping, when available, always wins.
        more=~np.isin(extra,dst[keep])
        extra=extra[more];sources=sources[more]
        ref.ravel()[extra]=labels.ravel()[sources]
        dst=np.r_[dst[keep],extra];src=np.r_[src[keep],sources]
        order=np.argsort(dst)
        dst=dst[order];src=src[order]
        keep=src>=0
    if not keep.any():return ''
    dst,src=dst[keep],src[keep]
    if insets:dst,src=fit_insets(shape,insets,labels,solid,dst,src,ref)
    dx=src%384-(dst%SIZE)//2
    dy=src//384-(dst//SIZE)//2
    assert max(abs(dx).max(),abs(dy).max())<=48
    assert np.all(labels.ravel()[src]==ref.ravel()[dst])
    # Consecutive relative offsets are identical along long projected edges.
    # Run length and address gap are unsigned varints. Only store a displacement
    # when a border sample is borrowed from a different texel.
    delta=dx+32*dy
    # The compact representation occupies -495..495. Reserve a separate
    # range for reviewed details such as an ear extending past an old face.
    wide=(abs(dx)>=16)|(abs(dy)>=16)
    delta[wide]=512+(dx[wide]+64)+128*(dy[wide]+64)
    cuts=np.flatnonzero((np.diff(dst)!=1)|(np.diff(delta)!=0))+1
    begin=np.r_[0,cuts]
    end=np.r_[cuts,len(dst)]
    result=bytearray()
    def put(n):
        while n>=128:
            result.append((n&127)|128)
            n>>=7
        result.append(n)
    for gap,span,off in zip((dst[begin]-np.r_[0,dst[end[:-1]-1]+1]).tolist(),
                             (end-begin).tolist(),delta[begin].tolist()):
        put((gap<<2)|(2 if span>1 else 0)|(1 if off else 0))
        if span>1:put(span-2)
        if off:put(2*off if off>0 else -2*off-1)
    return base64.b64encode(result).decode('ascii')
