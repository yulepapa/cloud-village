'use strict';
// Reviewed fragments in the 1152 px ink layer, as x,y,width,height.
// Never discard a component by size alone. A seed, nostril or an eyelash
// can be smaller than the dark colour fragments we need to remove.
const inkFragments={
 17:[855,719,18,22],
 20:[282,441,19,9],
 22:[290,613,46,21,354,636,49,15,406,649,7,4,518,693,20,9],
 45:[331,854,14,5],
 52:[514,699,12,21],
 76:[873,349,19,35,305,357,12,15,200,366,28,21,746,396,17,69,428,398,17,48,876,412,29,29,291,425,47,23,740,429,8,31,828,436,36,32,335,441,4,8,201,444,104,16,298,453,74,28,899,462,62,18,735,469,15,27,851,473,25,6,785,483,37,25,733,505,49,48,369,522,67,35,263,546,76,19,700,549,84,30,807,565,82,19,398,692,41,21,477,724,22,19,603,748,21,54,346,776,96,31,505,812,18,53,345,884,42,58],
 87:[229,668,51,12,278,668,163,16],
 88:[475,719,17,16,420,754,21,9],
 130:[747,347,3,3],
 131:[501,430,5,4],
 132:[551,585,24,9],
 133:[271,317,3,3],
 134:[163,654,9,4,959,1002,6,9],
 135:[527,272,12,9,841,349,19,18,294,444,7,6,303,447,18,12],
 136:[361,1007,4,7],
 138:[531,330,9,11,524,340,9,19,523,358,4,8,524,374,9,9,524,383,17,9,535,698,5,4,753,802,3,4],
 140:[580,950,8,6],
 141:[219,393,5,4,186,538,7,4],
 142:[557,629,11,10,535,637,14,11,390,649,10,11,509,653,14,15,522,657,3,3,386,658,11,14,468,677,32,36,376,699,10,11,454,722,13,18,499,768,13,18],
 143:[461,263,5,22],
 145:[456,390,6,4],
 153:[310,720,5,4],
 154:[682,662,3,3],
 156:[795,283,4,6,587,452,12,5,683,736,14,6,384,825,12,5,396,828,16,8],
 158:[512,209,3,3,305,846,6,4],
 162:[367,287,11,4,365,339,8,5],
 166:[389,156,4,6,220,316,12,9],
 168:[694,576,9,5,709,577,14,8],
 170:[1017,332,37,25,982,334,56,49,998,356,13,11,957,376,25,23],
 175:[807,457,9,8,807,469,3,4],
 176:[995,475,4,3,1023,868,7,5],
 180:[863,340,5,4],
 182:[464,741,12,15,656,865,3,3,658,866,3,3,660,867,3,3,663,868,30,9],
 183:[483,406,3,3,484,414,27,14],
 189:[261,961,3,4,261,979,3,4,260,987,5,7,456,988,3,4,455,993,5,5,723,993,7,7,916,994,5,4],
 190:[931,767,10,8],
 191:[752,332,4,5],
 192:[677,363,5,4,104,752,11,12],
 193:[395,803,11,11,427,804,18,10,463,813,13,41,408,814,16,16,370,874,11,11,432,878,17,14,382,884,14,14,420,888,13,12,400,899,13,10],
 197:[234,934,3,4,234,958,3,4],
 198:[553,220,9,13,585,233,6,13,600,240,22,16,584,246,12,13,596,251,5,5,585,266,10,11,366,333,10,14,347,380,13,11,730,437,12,15,315,854,20,21,331,868,22,16,711,868,11,12,679,870,21,15,666,882,12,11,679,889,5,4,674,929,19,12],
 203:[935,526,5,4,939,528,6,5],
 209:[1021,296,11,8],
 214:[303,660,3,3,302,662,3,3,803,786,5,8,212,899,4,6],
 218:[820,819,4,3,832,819,4,3],
 223:[714,266,3,3,779,364,10,8,767,366,11,8,817,366,10,15,763,371,5,4,740,377,11,11,728,389,12,18,785,400,9,15,761,402,10,15,724,409,8,14,751,416,15,17,694,587,6,5],
};

// In 384-unit paper space, trim only protrusions attached to real strokes.
// Trace the inside edge through the two intact sections of each stroke.
const inkTrims={
 17:'M272 225L278 222L294 246L285 249Z',
 198:[
  'M169 67.1Q184 64.25 192 67.2C198 70.1 206 76.7 214 79L212 84L197 78L170 74Z',
  'M102.2 101Q96 113 96.2 126L104 126L109 103Z',
  'M96.7 132C97.55 139 101 147.3 106.8 153.6L111 149L103 132Z',
  'M275.2 125C276.7 134 275.6 148 267.6 160.2L263 157L270 125Z',
  'M101.6 288Q99.55 295 98.9 301L106 301L105 289Z',
  'M98.7 304Q97.9 311 98.9 319L108 318L108 304Z',
  'M124.6 293L123.24 299L119 299L119 293Z',
  'M242.8 283Q245.1 291 246.4 301L238 301L237 285Z',
  'M246.5 302Q247.2 310 245.9 319L240 318L240 304Z'
 ].join(' ')
};

// Short decorative strokes lie within one colour. Use a continuous path
// here only when the marks are not already replaced by a colour guide.
const inkStrokes={
 17:[[3.6,'M275 221C282 232 287 242 294 254']],
 22:[[1.55,'M96 205Q119 216 149 218'],[3.25,'M145 231Q166 233 189 232']],
 76:[
  [4.1,'M150 189Q116 149 69 124M227 201Q265 163 310 120M177 226Q143 263 117 312'],
  [3.25,'M105 148Q105 133 101 120M105 148Q87 151 69 150M143 181Q147 157 144 135M143 181Q126 183 90 186M247 181Q246 155 253 134M247 181Q271 191 294 192M283 145Q286 130 294 118M274 153Q291 160 318 157M164 241Q151 230 135 236M145 265Q135 259 118 267M172 273L171 286M203 251L206 265']
 ],
 87:[[2.1,'M50 217Q106 235 159 222']],
 88:[[1.35,'M137 254C153 250 162 244 166 232']],
 132:[[1.3,'M181 194Q198 202 209 196']],
 138:[[1.05,'M182 108C174 112 171 126 180 130']],
 166:[[1.1,'M69 106Q77 104 82 109']],
 170:[[1.55,'M319 132Q332 121 350 112M330 124Q330 116 333 112M330 124Q337 123 345 127']],
 182:[[1.05,'M155 247Q156 251 160 252M216 288Q226 293 232 291']],
 192:[[1.25,'M32 246Q36 250 38 255']]
};

// Locally reconstruct damaged edges too wide for the width filter. Coordinates
// are in the original 1152 px drawing, before the contour is traced.
const strokeEdits={
 16:{add:'M126 711H144V741H126Z M555 711H573V741H555Z'},
 54:{add:[
  'M516 618C475 646 456 695 461 743L475 742C471 697 489 654 523 633Z',
  'M853 590Q871 608 872 630L885 630Q883 600 867 577Z',
  'M631 526C663 518 655 487 684 468L702 464C664 500 672 531 631 533Z',
  'M817 873Q840 830 892 815L892 821Q848 838 819 874Q815 878 817 873Z'
 ].join(' '),cut:'M811 846L871 818L870 838L812 880Z'},
 57:{add:'M442 445Q416 497 401 542L415 542Q434 495 458 446Z'},
 111:{cut:'M713 661Q726 678 749 677L744 700Q729 691 708 707Z'},
 135:{cut:[
  'M135 522Q166 496 201 494L201 509L141 529Z',
  'M142 754Q151 744 164 731L144 728Z',
  'M299 803Q306 777 315 760L288 784Z',
  'M193 835Q209 807 231 790L238 817Z',
  'M260 901Q263 875 280 850L248 873Z',
  'M118 814Q117 826 123 845L151 849L144 818Z'
 ].join(' ')},
 151:{cut:'M266 803Q246 829 231 861L263 854Z'},
 166:{cut:'M414 381Q438 370 458 357L452 387Z'},
 184:{cut:'M64 760Q68 789 78 808L81 809L93 767Z'},
 192:{cut:'M250 769C245 794 247 811 267 824L284 790Z'},
 198:{cut:[
  'M318 824Q307 850 302 875L324 863Z',
  'M320 603Q305 617 300 640L330 630Z',
  'M337 490Q354 505 377 511L341 517L324 506Z',
  'M753 521Q783 507 805 477L775 479L751 502Z'
 ].join(' ')},
 218:{cut:'M722 790Q728 815 728 839L722 835L719 798Z'}
};

// Generated during catalog sync. Each pair is a horizontal run in 1152 px
// source space. Never infer edits by number when an asset has been replaced.
function applyInkRuns(g,patch,labels){
 const cut=patch.cut||[],add=patch.add||[];
 if(labels)labels.exposed=new Set();
 for(let j=0;j<cut.length;j+=2){
  const x=cut[j]%1152,y=Math.floor(cut[j]/1152),length=cut[j+1];
  g.clearRect(x,y,length,1);
  if(labels)for(let a=Math.floor(x/3);a<(x+length)/3;a++)labels.exposed.add(Math.floor(y/3)*384+a)
 }
 g.fillStyle='#080808';
 for(let j=0;j<add.length;j+=2){
  g.fillRect(add[j]%1152,Math.floor(add[j]/1152),add[j+1],1)
 }
}

function reviewedLine(v,original,labels){
 if(v.autoInk&&!v.autoInk.cut&&!v.autoInk.add)return original;
 const boxes=inkFragments[v.i]||[],edits=strokeEdits[v.i];
 if(!v.autoInk&&!boxes.length&&!edits)return original;
 const copy=canvas(original.naturalWidth,original.naturalHeight);
 const g=copy.getContext('2d',{willReadFrequently:true});
 g.drawImage(original,0,0);
 if(v.autoInk){applyInkRuns(g,v.autoInk,labels);return copy}
 // The high bit remains set for saved-area accounting. In the exposed
 // patches it no longer means that touch should search for a nearby piece.
 if(labels)labels.exposed=new Set();
 for(let j=0;j<boxes.length;j+=4){
  const x=boxes[j],y=boxes[j+1],w=boxes[j+2],h=boxes[j+3];
  g.clearRect(x,y,w,h);
  if(labels)for(let r=Math.floor(y/3);r<(y+h)/3;r++){
   for(let c=Math.floor(x/3);c<(x+w)/3;c++)labels.exposed.add(r*384+c)
  }
 }
 g.fillStyle='#080808';
 function trimInk(path){
  const trim=new Path2D(path);
  g.globalCompositeOperation='destination-out';
  g.fill(trim);
  if(labels)for(let i=0;i<labels.length;i++){
   if(labels[i]>=128&&g.isPointInPath(trim,(i%384)*3+1.5,Math.floor(i/384)*3+1.5))
    labels.exposed.add(i)
  }
  g.globalCompositeOperation='source-over'
 }
 if(edits?.cut)trimInk(edits.cut);
 if(edits?.add)g.fill(new Path2D(edits.add));
 g.scale(3,3);
 if(inkTrims[v.i])trimInk(inkTrims[v.i]);
 g.strokeStyle='#080808';g.lineCap=g.lineJoin='round';
 for(const [width,path] of inkStrokes[v.i]||[]){
  g.lineWidth=width;g.stroke(new Path2D(path))
 }
 g.resetTransform();
 return copy
}

// Only these reviewed windows contain empty map cells INSIDE a coloured
// piece where the old ink was wide. x,y,width,height,owner in 384 space.
// The new cells are bleed, never goals. Keep real white holes excluded.
const inkBacking={
 17:[[288,244,1,1,4]],
 22:[[175,232,1,1,2]],
 76:[
  [293,118,3,8,1],[144,137,3,8,2],[100,144,5,3,2],[69,149,19,3,2],
  [112,153,2,2,2],[304,156,15,2,1],[267,164,4,2,1],[246,171,12,9,1],
  [130,176,13,8,2],[90,183,15,4,2],[238,186,16,5,1],[281,191,14,2,1],
  [135,233,9,3,5],[203,253,4,12,5],[118,260,22,7,5],[170,276,3,10,5]
 ],
 87:[[76,222,72,7,5]],
 111:[[240,232,3,2,7],[244,224,2,2,7]],
 135:[[52,167,6,2,16],[57,165,4,2,16],[69,270,1,1,35],[39,274,2,3,34]],
 151:[[79,279,2,3,22],[81,276,2,3,22]],
 184:[[23,262,1,2,31]],
 192:[[82,260,3,6,30],[83,266,3,4,30],[85,265,1,1,30]],
 198:[
  [119,167,1,1,16],[121,168,1,1,16],
  [174,66,1,2,67],[198,70,1,1,74],
  [107,288,2,1,73],[113,291,2,2,73],[99,294,3,1,73],
  [98,312,3,3,71],[246,306,2,1,40]
 ]
};

function hasInkBacking(v){return v.autoInk?v.autoInk.back:inkBacking[v.i]}

function backInk(v,labels){
 if(v.autoInk){
  if(v.autoInk.back){
   labels.backing=v.autoInk.back;
   for(const [i,donor] of labels.backing)labels[i]=labels[donor]|128
  }
  return
 }
 const patches=inkBacking[v.i];
 if(!patches)return;
 const added=[];
 for(const [x,y,w,h,id] of patches){
  for(let b=y;b<y+h;b++)for(let a=x;a<x+w;a++){
   const i=b*384+a;
   if(labels[i]||labels.excluded?.has(i))continue;
   let best=Infinity,donor=-1;
   for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
    const d=dx*dx+dy*dy,j=i+dy*384+dx;
    if(d<best&&(labels[j]&127)===id){best=d;donor=j}
   }
   if(donor>=0)added.push([i,donor])
  }
 }
 for(const [i,donor] of added)labels[i]=labels[donor]|128;
 labels.backing=added
}

// Old saves contain transparent pixels under the old black marks. Extend
// just their own neighbouring pigment, without touching the stored PNG.
function restoreBacking(pixels,labels){
 if(!labels?.backing)return;
 for(const [i,j] of labels.backing){
  const p=i*4,q=j*4;
  if(!pixels[p+3]&&pixels[q+3])pixels.copyWithin(p,q,q+4)
 }
}

// These are colour boundaries, not permanent black lines. The first
// and last points follow splitEdges in reverse just like tipCurves.
// Reuse them for the brush, the touch lookup and the stored painting.
const motifCurves={
 '142:20:38:147,193':[[125.3,230,136.5,207.5,147,193]],
 '142:20:40:196,210':[[153,237,174,211,196,210]],
 '142:40:52:173,252':[[166,262,169,256,173,252]],
 '193:30:51:123,267':[
  [112,271,118,290,135.7,301],[154,293,165,272,151,269],
  [145.6,267.9,141.5,270.7,138.4,274],[134.4,268,128,265.3,123,267]
 ],
 '198:10:67:174,66':[[188.2,94.8,174.3,96.7,174,66]],
 '198:10:74:198,70':[[200.1,97.7,191.8,93.5,198,70]],
 '198:10:63:100,105':[[106,118,123.5,116.9,123.5,112.1],[123.5,107.8,111,104.6,100,105]],
 '198:10:60:276,124':[[264,136,249.2,133.4,249.2,129.2],[249.2,123.9,261.4,123.5,276,124]],
 '198:10:62:124,131':[[108.4,128.4,122.9,123.2,124,131]],
 '198:48:62:124,131':[[122.8,134,124.3,132.5,124,131]],
 '198:10:61:243,146':[[259.5,146,247,139.4,243,146]],
 '198:48:61:243,146':[[245.4,149.5,243.7,148,243,146]],
 '198:64:73:102,284':[[116.8,292.8,108.4,287.2,102,284]],
 '198:39:73:99,295':[[113,299.8,104,298.3,99,295]],
 '198:40:69:244,286':[[236,302,223,302.4,223,298.3],[223,294.4,235.3,289.6,244,286]],
 '198:40:68:248,307':[[236.7,319.3,225.8,318.5,225.8,314.5],[225.8,310.9,238.6,306.7,248,307]],
 '198:39:71:98,312':[[105,317.5,117.2,317.7,117.2,313.4],[117.2,309.4,106.6,306.1,98,307.3],[98,308.6,98,310.5,98,312]]
};

// The two colour samples also contain mottling inside dark brown fur.
// Limit palette correction to the reviewed swatches, expressed in 384
// units, and feather it at the transitions to black ink and light fur.
const furSamples={
 135:{rgb:[99,68,68],boxes:[[96,87,202,118],[96,118,191,162],[216,79,290,118],[230,118,290,132],[23,161,107,250],[33,250,112,317]]},
 198:{rgb:[96,68,45],boxes:[[172,65,211,94],[94,103,125,151],[242,123,277,169],[96,282,124,318],[222,284,248,320]]}
};

function smoothSample(im,n){
 const spec=furSamples[n];
 if(!spec)return;
 const c=canvas(im.naturalWidth,im.naturalHeight),k=c.width/384;
 const g=c.getContext('2d',{willReadFrequently:true});
 g.drawImage(im,0,0);
 const frame=g.getImageData(0,0,c.width,c.height),data=frame.data;
 for(const [l,t,r,b] of spec.boxes){
  for(let y=Math.round(t*k);y<b*k;y++)for(let x=Math.round(l*k);x<r*k;x++){
   const p=(y*c.width+x)*4,red=data[p],green=data[p+1],blue=data[p+2];
   if(n===135&&(blue<35||red>blue+52||green<34))continue;
   const mix=Math.min(1,(red-29)/27,(148-red)/36,(120-green)/28,(120-blue)/26);
   if(mix<=0)continue;
   for(let j=0;j<3;j++)data[p+j]+=(spec.rgb[j]-data[p+j])*mix
  }
 }
 g.putImageData(frame,0,0);
 im.src=c.toDataURL();
 c.width=1
}

function showSample(im,n){
 if(!furSamples[n]||getItem(n)?.autoInk)return;
 if(im.complete&&im.naturalWidth)smoothSample(im,n);
 else im.addEventListener('load',()=>smoothSample(im,n),{once:true})
}
