"""Register the generated novice atlases without modifying their pixels.

Shared map/combat sources; hips, ground and transparent frame bounds are
measured independently from the raised weapon. No stats/equipment changes.
"""
from pathlib import Path
from copy import deepcopy
import json
import numpy as np
from PIL import Image
from scipy.ndimage import label, distance_transform_edt
ROOT=Path(__file__).resolve().parent.parent
ASSETS=ROOT/'src/assets/tactical'
MODELS=[('young-viking','young_viking','training-axe'),('squire','squire','training-sword')]
layouts=json.loads((ASSETS/'atlas-layout.json').read_text())
anchors=json.loads((ASSETS/'combat-anchors.json').read_text())
profiles=[]; audit=[]
for slug,cls,equipment in MODELS:
 source=f'tactical/novice-refresh-{slug}.png'
 image=np.array(Image.open(ROOT/'src/assets'/source).convert('RGBA'))
 h,w=image.shape[:2];frames=[];calibration={};checks=[]
 if np.mean(image[:,:,3]<8)<.2:raise ValueError(f'{slug}: background is not transparent')
 reference=None
 all_labels,total=label(image[:,:,3]>32)
 all_sizes=np.bincount(all_labels.ravel());all_sizes[0]=0
 major=[i for i in range(1,total+1) if all_sizes[i]>1000]
 if len(major)!=24:raise ValueError(f'{slug}: expected 24 complete figures, found {len(major)}')
 parts=[]
 for number in major:
  yy,xx=np.where(all_labels==number)
  parts.append(dict(number=number,cy=float(yy.mean()),cx=float(xx.mean()),left=int(xx.min()),right=int(xx.max()+1),top=int(yy.min()),bottom=int(yy.max()+1)))
 parts.sort(key=lambda p:p['cy']);ordered=[]
 for row in range(6):
  band=sorted(parts[:4],key=lambda p:p['cx']);parts=parts[4:]
  ordered.extend((row,col,part) for col,part in enumerate(band))
 for row,col,part in ordered:
   x0,x1=max(0,part['left']-8),min(w,part['right']+8)
   y0,y1=max(0,part['top']-8),min(h,part['bottom']+8)
   cell=image[y0:y1,x0:x1];labs=all_labels[y0:y1,x0:x1]
   own=labs==part['number'];distance=distance_transform_edt(~own)
   for number in np.unique(labs):
    if number and number not in major and all_sizes[number]>=4 and distance[labs==number].min()<10:own|=labs==number
   yy,xx=np.where(own);left=x0+int(xx.min());top=y0+int(yy.min())
   width=int(xx.max()-xx.min()+1);height=int(yy.max()-yy.min()+1)
   if reference is None:reference=height
   ground=top+height
   if min(left,top,w-left-width,h-top-height)<3:raise ValueError(f'{slug}:{row}:{col}: cell edge touches art')
   # Waist/body registration stays independent from the leading boot and weapon.
   band=own.copy();gy=y0+np.indices(own.shape)[0]
   band &= (gy>=ground-reference*.52)&(gy<=ground-reference*.32)
   rgb=cell[:,:,:3].astype(float)
   blue=(rgb[:,:,2]>rgb[:,:,0]*1.15)&(rgb[:,:,2]>rgb[:,:,1]*1.02)
   core=band&~blue
   if core.sum()<40:core=band
   bx=np.where(core)[1]
   anchor=x0+float(np.median(bx)) if len(bx) else left+width*.5
   if row==5 and col==3:anchor=left+width*.5
   # Preserve soft antialiased edge pixels attached to the measured silhouette.
   soft=(cell[:,:,3]>0)&(distance_transform_edt(~own)<=1.5)
   runs=[]
   for ry,values in enumerate(soft):
    edges=np.diff(np.r_[False,values,False].astype(int))
    for a,b in zip(np.where(edges==1)[0],np.where(edges==-1)[0]):runs.append([x0+int(a),y0+ry,int(b-a)])
   frames.append(dict(row=row,column=col,x=left,y=top,width=width,height=height,ground=ground,anchorX=round(anchor,2),bodyGround=ground,bodyHeight=reference,ambiguous=False))
   calibration[f'{row}:{col}']=dict(feetX=round(anchor,2),feetY=ground,bodyHeight=reference,weaponTip=dict(x=left+width,y=top+height*.48),bounds=[left,top,width,height],maskRuns=runs,ambiguous=False,sourceDefect=False,foreignPixelsRemoved=0)
   checks.append(dict(row=row,column=col,bounds=[left,top,width,height],anchor=round(anchor,2),edgeContact=False))
 layouts[source]=dict(width=w,height=h,columns=4,rows=6,frames=frames)
 anchors[source]=calibration
 def clip(cells,fps=7,loop=False,impact=None):
  d=dict(source=source,columns=4,rows=6,row=cells[0][0],frames=[c for r,c in cells],cells=[dict(row=r,column=c) for r,c in cells],fps=fps,loop=loop,recolor='blue',recolorEdges=True,status='functional')
  if impact is not None:d['impactFrame']=impact
  return d
 p=dict(classId=cls,gender='male',equipment=equipment,state='default',referenceHeights={source:reference},note='Nouvelle proposition de novice : une seule identité, appuis bas, arme à une main, carte et combat cohérents.',clips={
 'idle':clip([(0,0),(0,1)],2,True),
 'combat_idle':clip([(0,2),(0,3)],2,True),
 'move':clip([(1,i) for i in range(4)],6,True),
 'combat_move':dict(reuse='move'),
 'attack':clip([(r,i) for r in [2,3] for i in range(4)],8,False,3),
 'counter':dict(reuse='attack'),'attack_again':dict(reuse='attack'),
 'evade':clip([(4,i) for i in range(4)],7),
 'damage':clip([(5,i) for i in range(3)],7,False,1),
 'combat_damage':dict(reuse='damage'),
 'death':clip([(5,0),(5,1),(5,3)],5),
 })
 profiles.append(p)
 audit.append(dict(source=source,classId=cls,gender='male',equipment=equipment,referenceHeight=reference,frames=checks,standingCells=23,completeFrames=24))
for suffix in ['sprite','combat']:
 (ASSETS/f'zzzzzzzzzzzzzzzzz-novice-refresh.{suffix}.json').write_text(json.dumps(dict(override=True,profiles=profiles),ensure_ascii=False,indent=2)+'\n')
(ASSETS/'atlas-layout.json').write_text(json.dumps(layouts,indent=2)+'\n')
(ASSETS/'combat-anchors.json').write_text(json.dumps(anchors,separators=(',',':'))+'\n')
(ROOT/'docs/references/novice-refresh-audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
print(json.dumps([dict(source=a['source'],poses=a['completeFrames'],reference=a['referenceHeight']) for a in audit]))
