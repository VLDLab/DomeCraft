import numpy as np,json
from scipy.spatial import ConvexHull
from collections import Counter
out={}
for f in (2,4,6):
 v=[[0,0,1],[0,0,-1]]+[[2*np.cos(k*np.pi/5)/np.sqrt(5),2*np.sin(k*np.pi/5)/np.sqrt(5),(-1)**k/np.sqrt(5)] for k in range(10)]
 v=np.array(v); pts={}; edges=set()
 for a,b,c in v[ConvexHull(v).simplices]:
  grid={}
  for i in range(f+1):
   for j in range(f-i+1):
    p=a*i+b*j+c*(f-i-j);p/=np.linalg.norm(p)
    if p[2]<-1e-7:continue
    k=pts.setdefault(tuple(p.round(9)),len(pts));grid[i,j]=k
    for t in [(i-1,j),(i,j-1),(i-1,j+1)]:
     if t in grid:edges.add(tuple(sorted([k,grid[t]])))
 P=np.array(list(pts)); E=sorted(edges); L=sorted(set(round(np.linalg.norm(P[i]-P[j]),6) for i,j in E))
 hubs={};ids=[];N=16
 for idx,p in enumerate(P):
  ds=np.array([P[i+j-idx]-p for i,j in E if idx in (i,j)])
  ds/=np.linalg.norm(ds,axis=1)[:,None]
  opts=[]
  for x in ds:
   z=p/np.linalg.norm(p); y=np.cross(z,x);y/=np.linalg.norm(y);x=np.cross(y,z)
   M=np.array([x,y,z]); d=(ds@M.T).round(6);d=d[np.argsort(np.arctan2(d[:,1]+1e-8,d[:,0]))]
   opts.append((tuple(d.flatten()),M))
  key,M=min(opts,key=lambda t:t[0]); ds=np.array(key).reshape(-1,3)
  if key not in hubs:
   rings=[]
   for d in ds:
    u=np.cross([0,0,1],d);u/=np.linalg.norm(u);w=np.cross(d,u)
    rings.extend([2*d+np.cos(t)*u+np.sin(t)*w for t in np.arange(N)*2*np.pi/N])
   # inner core keeps rim nodes solid
   rings.extend(np.vstack([np.eye(3),-np.eye(3)])*1.12)
   R=np.array(rings); h=ConvexHull(R); faces=[]
   for (a,b,c),eq in zip(h.simplices,h.equations):
    if a//N==b//N==c//N and a<len(ds)*N:continue
    if np.dot(np.cross(R[b]-R[a],R[c]-R[a]),eq[:3])<0:b,c=c,b
    faces.append([a,b,c])
   assert set(range(len(ds)*N))<=set(np.ravel(faces))
   hubs[key]=[ds.tolist(),faces]
  ids.append([list(hubs).index(key),M.round(8).tolist()])
 print(f,len(P),len(E),L,Counter(x[0] for x in ids))
 out[f]=[P.tolist(),[[i,j,L.index(round(np.linalg.norm(P[i]-P[j]),6))] for i,j in E],L,list(hubs.values()),ids]
from pathlib import Path
page = Path(__file__).with_name("index.html")
before, marker, rest = page.read_text(encoding="utf-8").partition("const db=")
old, sep, after = rest.partition(";")
if not marker or not sep:
    raise ValueError("Missing geometry table")
json.loads(old)
page.write_text(before + marker + json.dumps(out,default=int,separators=(',',':')) + sep + after,encoding="utf-8")
