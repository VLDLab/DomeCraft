// Planar loops in mm. A third coordinate stores an arc centre for the outgoing edge.
const plus=(p,q)=>[p[0]+q[0],p[1]+q[1]],rot=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)]
function relief(loop,rad,all=false){
 if(!rad)return loop
 const out=[]
 loop.forEach((p,i)=>{
  const u=unit(sub(loop[(i+loop.length-1)%loop.length],p)),v=unit(sub(loop[(i+1)%loop.length],p))
  if(!all&&(![1,4,7,10,13,16,19,22].includes(i))){out.push(p);return}
  const d=rad*Math.SQRT2,a=plus(p,mul(u,d)),b=plus(p,mul(v,d))
  out.push([...a,mul(plus(a,b),.5)],b)
 })
 return out
}
function rib(l,R,t,h,b,rad){
 const s=l/2,c=Math.sqrt(1-s*s)
 const side=[ [7.4,-h],[5.1,-h],[5.1,-h-b],[2.25,-h-b],[2.25,-h],[1.4,-h],[1.4,h],[2.25,h],[2.25,h+b],[5.1,h+b],[5.1,h],[7.4,h] ]
 const end=side.map(([x,y])=>[R*s-t*x*c+y*s,t*x*s+y*c])
 // Only the four shoulders at each end have square re-entrant corners.
 const path=end.concat(end.slice().reverse().map(([x,y])=>[-x,y]))
 return relief(path,rad)
}
function plateLoops(ds,t,g,rad){
 const a=ds.map(([x,y])=>Math.atan2(y,x)).sort((a,b)=>a-b),outer=[],slots=[]
 a.forEach((q,i)=>{
  let d=((a[i+1]??a[0]+2*Math.PI)-q)
  let n=d>2.25?4:2
  for(let j=0;j<n;j++)outer.push(rot([7*t,0],q+d*j/n))
  let x=2.25*t-g,y=5.1*t+g,w=t/2+g
  slots.push(relief([[x,-w],[y,-w],[y,w],[x,w]].map(p=>rot(p,q)),rad,true))
 })
 return [outer,...slots,{radius:.85*t}]
}
const letters={A:'75755',B:'75757',C:'74447',D:'75557',E:'74647',F:'74644',G:'74757',H:'55755',I:'72227',0:'75557',1:'26227',2:'71747',3:'71717',4:'55711',5:'74717',6:'74757',7:'71222',8:'75757',9:'75717'}
function marking(label,sz,x,y,angle){
 let loops=[]
 for(let i=0;i<label.length;i++){
  // Chamfer the right corners of B and D so they differ from 8 and 0.
  let edges=new Map()
  for(let j=0;j<5;j++)for(let k=0;k<3;k++)if(+letters[label[i]][4-j]&(4>>k)){
   let v=[[k,j],[k+1,j],[k+1,j+1],[k,j+1]]
   v.forEach((p,h)=>{let q=v[(h+1)%4];if(!edges.delete(q+'_'+p))edges.set(p+'_'+q,[p,q])})
  }
  while(edges.size){
   let start=edges.values().next().value[0],p=start,path=[]
   do{
    let next=[...edges.values()].find(([a])=>String(a)===String(p))
    if(!next)fail('mark','Invalid glyph')
    let q=next[1];edges.delete(p+'_'+q);path.push(p);p=q
   }while(String(p)!==String(start))
   let clean=path.filter(([x,y],k)=>{let a=path[(k+1)%path.length],b=path[(k+path.length-1)%path.length];return a[0]!==b[0]&&a[1]!==b[1]})
   if("BD".includes(label[i])&&clean.length===4&&clean.some(([u])=>u===0)){
    clean=clean.flatMap(([u,v])=>u===3&&v===0?[[2.4,0],[3,.6]]:u===3&&v===5?[[3,4.4],[2.4,5]]:[[u,v]])
   }
   loops.push(clean.map(([u,v])=>plus([x,y],rot([(u+4*i-(4*label.length-1)/2)*sz,(v-2.5)*sz],angle))))
  }
 }
 return loops
}
function design(p){
 const f=+p.frequency,R=p.diameter/(2*Number(p.scale.split(':')[1])),wood=p.mode==='CNC'
 const t=wood?p.board:p.thickness,b=wood?p.plate:t,h=wood?p.depth/2:3*t,g=p.gap,rad=wood?(p.tool/2+.1):+p.dog
 if(!db[f]||!Number.isFinite(R)||R<=0)fail('diameter','Проверьте диаметр и масштаб')
 const [P,E,L,H,I]=db[f]
 if(L[0]*R<=2*(7.4*t+h*L[0]/2)+.05*t)fail('diameter','Рёбра слишком короткие. Увеличьте диаметр или выберите масштаб 1:1.')
 if(wood&&(rad>.31*t||rad*1.5>b||h<t))fail('tool','Уменьшите фрезу или увеличьте сечение деталей.')
 const parts=[...L.map(l=>[rib(l,R,t,h,b,wood?rad:0)]),...H.map(([ds])=>plateLoops(ds,t,g,rad))]
 .map((loops,i)=>{
  const hub=i>=L.length,label=hub?'H'+(i-L.length+1):String.fromCharCode(65+i)
  let q=hub?Math.atan2(H[i-L.length][0][0][1],H[i-L.length][0][0][0]):0
  let [x,y]=hub?rot([5.98*t,0],q):[0,7.4*t*L[i]/2]
  const marks=p.mark?marking(label,hub?.19*t:Math.min(.4*t,.2*h),x,y,hub?q-Math.PI/2:0):[]
  const X=loops[0].map(v=>v[0]),Y=loops[0].map(v=>v[1]),xmin=Math.min(...X),ymin=Math.min(...Y)
  return {label,loops,marks,z:hub?b:t,hub,poses:[],xmin,ymin,w:Math.max(...X)-xmin,h:Math.max(...Y)-ymin,
   color:(hub?['#e7b94f','#77b984','#ca83d6','#ee8476','#dba078','#c3ce60','#88bfcf']:['#138abd','#ee873a','#9587dd','#49ac93','#cf6195','#6399e5'])[hub?(i-L.length)%7:i%6]}
 })
 for(const [a,b,k] of E){
  const x=unit(sub(P[b],P[a])),y=unit(add(P[a],P[b]))
  parts[k].poses.push(place(x,y,cross(x,y),mul(add(P[a],P[b]),R/2)))
 }
 I.forEach(([k,M],i)=>{
  for(const sign of [-1,1])parts[L.length+k].poses.push(place(...M,mul(P[i],R+sign*(h+b/2))))
 })
 return {parts,f,wood,R,t,b}
}
function printBeds(d,p,turn=false){
 const W=p.bed,g=p.space,m=p.margin,limit=W-2*m+g
 const sheets=[]
 function put(page,part,rotate=false){
  const w=(rotate?part.h:part.w)+g,h=(rotate?part.w:part.h)+g
  let slot=page.free.filter(s=>s.w>=w&&s.h>=h).sort((a,b)=>a.y-b.y||a.x-b.x||a.w-b.w)[0]
  if(!slot)return false
  const x=rotate?slot.x+slot.w-w:slot.x,y=slot.y,next=[]
  page.items.push(rotate?{part,rotate,x:x+m+part.ymin+part.h,y:y+m-part.xmin}:{part,x:x+m-part.xmin,y:y+m-part.ymin})
  for(let a of page.free){
   let r=a.x+a.w,t=a.y+a.h
   if(r<=x||t<=y||a.x>=x+w||a.y>=y+h){next.push(a);continue}
   if(x>a.x)next.push({...a,w:x-a.x})
   if(y>a.y)next.push({...a,h:y-a.y})
   if(r>x+w)next.push({...a,x:x+w,w:r-x-w})
   if(t>y+h)next.push({...a,y:y+h,h:t-y-h})
  }
  page.free=next.filter((a,i)=>!next.some((b,j)=>i!==j&&a.x>=b.x&&a.y>=b.y&&a.x+a.w<=b.x+b.w&&a.y+a.h<=b.y+b.h&&(j<i||a.w*a.h<b.w*b.h)))
  return true
 }
 for(const part of d.parts.slice().sort((a,b)=>b.w-a.w||b.h-a.h)){
  for(let i=0;i<part.poses.length;i++){
   if(sheets.some(s=>(turn&&s.items.length===1&&!part.hub&&i===part.poses.length-1&&put(s,part,true))||put(s,part)))continue
   let page={W,H:W,items:[],free:[{x:0,y:0,w:limit,h:limit}]}
   if(!put(page,part))fail('bed',part.label+' не помещается на стол с полями')
   sheets.push(page)
  }
 }
 return sheets
}

function packSheets(d,p){
 if(!d.wood){const a=printBeds(d,p),b=printBeds(d,p,true);return b.length<a.length?b:a}
 let pages=[]
 for(const hub of [false,true]){
  const W=d.wood?p.length:p.bed,H=d.wood?(hub?p.sheet:p.width):p.bed
  const gap=d.wood?Math.max(p.space,p.tool+2):p.space,margin=d.wood?Math.max(p.margin,p.tool):p.margin
  let page,rows=[]
  for(const part of d.parts.filter(x=>x.hub===hub).sort((a,b)=>b.h-a.h||b.w-a.w)){
   let {w,h,xmin,ymin}=part
   if(w+2*margin>W||h+2*margin>H)fail('width',part.label+' с полями требует '+Math.ceil(w+2*margin)+' × '+Math.ceil(h+2*margin)+' мм')
   for(let i=0;i<part.poses.length;i++){
    let row=rows.find(s=>s.x+w<=W-margin&&s.h>=h)
    if(!row){
     let y=rows.length?rows.at(-1).y+rows.at(-1).h+gap:margin
     if(!page||y+h>H-margin){page={W,H,hub,items:[]};pages.push(page);rows=[];y=margin}
     row={x:margin,y,h};rows.push(row)
    }
    page.items.push({part,x:row.x-xmin,y:row.y-ymin});row.x+=w+gap
   }
  }
 }
 return pages
}
function place(x,y,z,o){return [0,1,2].flatMap(i=>[x[i],y[i],z[i],o[i]])}
