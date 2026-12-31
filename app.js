const $=id=>document.getElementById(id),canvas=$('cv'),ctx=canvas.getContext('2d'),colors=['#ff994a','#54caff','#bc9aff','#86dd84','#ef718b','#ffdb56','#68ebcf','#88a4ff','#f6a4da'],white='#e1eaf0'
let f=2,r,R,P,E,L,H,I,parts,items,sel=-1,yaw=.31,pitch=.39,zoom=1,exp=false,anim=false,ok,scheduled=false
const axis=[[1,0,0],[0,1,0],[0,0,1]],name=i=>i<L.length?String.fromCharCode(65+i):'H'+(i-L.length+1)
// Extrude a planar mesh. Internal edges cancel, leaving walls and holes.
function slab(faces){
 const T=[],edges=new Map(),snap=p=>p.map(v=>Math.round(v*1e6)/1e6)
 for(let F of faces){
  let [a,b,c]=F.map(snap)
  if((b[0]-a[0])*(c[1]-a[1])<(b[1]-a[1])*(c[0]-a[0]))[b,c]=[c,b]
  T.push([[...a,r],[...b,r],[...c,r]],[[...c,-r],[...b,-r],[...a,-r]])
  for(let [p,q] of [[a,b],[b,c],[c,a]])if(!edges.delete(q+'_'+p))edges.set(p+'_'+q,[p,q])
 }
 for(let [p,q] of edges.values())T.push([[...p,-r],[...q,-r],[...q,r]],[[...p,-r],[...q,r],[...p,r]])
 return T
}
function quad(F,a,b,c,d){F.push([a,b,c],[a,c,d])}
function ribMesh(l){
 let s=l/2,c=Math.sqrt(1-s*s),t=2*r,F=[],ends=[]
 for(let sign of [-1,1]){
  function xy(u,v){return [sign*(R*s-t*(u*c-v*s)),t*(u*s+v*c)]}
  let X=[1.4,2.25,5.1,7.4]
  for(let i=0;i<3;i++){
   let a=X[i],b=X[i+1]
   quad(F,xy(a,-3),xy(b,-3),xy(b,3),xy(a,3))
   if(i===1)for(let h of [-1,1])quad(F,xy(a,h*3),xy(b,h*3),xy(b,h*4),xy(a,h*4))
  }
  ends.push([xy(7.4,-3),xy(7.4,3)])
 }
 quad(F,...ends[0],...ends[1].reverse())
 return slab(F)
}
function widthOf(l){return R*l-4*r*(1.4*Math.sqrt(1-l*l/4)-3*l/2)}
function triangulate(F,V){
 const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
 if(V.reduce((s,p,i)=>s+area([0,0],p,V[(i+1)%V.length]),0)<0)V.reverse()
 while(V.length>3){
  let n=V.length
  let i=V.findIndex((b,i)=>{
   let a=V[(i+n-1)%n],c=V[(i+1)%n]
   return area(a,b,c)>1e-8&&!V.some(p=>p!==a&&p!==b&&p!==c&&area(a,b,p)>=-1e-9&&area(b,c,p)>=-1e-9&&area(c,a,p)>=-1e-9)
  })
  if(i<0)throw Error("Некорректный контур")
  F.push([V[(i+n-1)%n],V[i],V[(i+1)%n]]);V.splice(i,1)
 }
 F.push(V)
}
// Each corner arc passes through the nominal sharp corner.
function slotHalf(F,N,A,B,M,pt,left,right,h,sign,radius){
 function corner(x,k){
  if(!radius)return [pt(x,sign*h)]
  let d=radius/Math.SQRT2
  return Array.from({length:9},(_,j)=>{
   let a=Math.PI*(j/8-.25)
   return pt(x+k*(radius*Math.cos(a)-d),sign*(h-d+radius*Math.sin(a)))
  })
 }
 triangulate(F,[N,A,B,M,pt(right,0),...corner(right,1),...corner(left,-1).reverse(),pt(left,0)])
}
function sample(){
 let t=2*r,F=[],step=2.8*t,rad=+$('dog').value
 for(let i=0;i<3;i++){
  let y=(i-1)*step,g=[.1,.15,.2][i],pt=(u,v)=>[u,y+v]
  for(let s of [-1,1])slotHalf(F,pt(-3*t,0),pt(-3*t,s*step/2),pt(3*t,s*step/2),pt(3*t,0),pt,-1.425*t-g,1.425*t+g,r+g,s,rad)
 }
 F.push([[-3*t,-1.5*step],[3*t,-1.5*step],[0,-1.5*step-t]])
 let handle=[]
 triangulate(handle,[[-2.3,-2],[2.3,-2],[2.3,2],[1.425,2],[1.425,3],[-1.425,3],[-1.425,2],[-2.3,2]].map(([x,y])=>[x*t,y*t]))
 return [slab(F),slab(handle)]
}
function plate([ds]){
 let angles=ds.map(([x,y])=>Math.atan2(y,x)).sort((a,b)=>a-b),tau=2*Math.PI,F=[],t=2*r,g=+$('gap').value/t
 let sectors=[]
 angles.forEach((a,i)=>{
  let next=angles[i+1]??angles[0]+tau
  sectors.push([a,true])
  if(next-a>2.25)sectors.push([(a+next)/2,false])
 })
 sectors.forEach(([a,slot],i)=>{
  let lo=((i?sectors[i-1][0]:sectors.at(-1)[0]-tau)+a)/2,hi=((sectors[i+1]?.[0]??sectors[0][0]+tau)+a)/2
  let pt=(u,v)=>[t*(u*Math.cos(a)-v*Math.sin(a)),t*(u*Math.sin(a)+v*Math.cos(a))]
  let arc=(rad,angle)=>[t*rad*Math.cos(angle),t*rad*Math.sin(angle)]
  let A=arc(.85,lo),B=arc(7,lo),C=arc(7,hi),D=arc(.85,hi),M=arc(7,a),N=arc(.85,a)
  if(!slot){quad(F,A,B,M,N);quad(F,N,M,C,D);return}
  let rad=+$('dog').value/t
  slotHalf(F,N,A,B,M,pt,2.25-g,5.1+g,.5+g,-1,rad)
  slotHalf(F,N,D,C,M,pt,2.25-g,5.1+g,.5+g,1,rad)
 })
 return slab(F)
}
function assembly(spread){
 let out=[]
 for(let [a,b,k] of E){
  let x=unit(sub(P[b],P[a])),y=unit(add(P[a],P[b])),z=cross(x,y),o=mul(add(P[a],P[b]),R/2)
  out.push([k,parts[k].map(t=>t.map(([u,v,w])=>add(o,add(mul(x,u),add(mul(y,v),mul(z,w))))) )])
 }
 I.forEach(([k,M],i)=>{
  for(let sign of [-1,1])out.push([L.length+k,parts[L.length+k].map(t=>t.map(([u,v,w])=>add(mul(P[i],R+sign*(7*r+spread)+w),add(mul(M[0],u),mul(M[1],v)))))])
 })
 return out
}
function build(){
 ;[P,E,L,H,I]=db[f];R=+$('diam').value/(2*+$('scale').value.slice(2));r=+$('thick').value/2
 let fmt=v=>v.toFixed(2).replace('.',','),t=2*r,delta=2*+$('gap').value
 $('fit').innerHTML='Шип '+fmt(2.85*t)+' × '+fmt(t)+' мм<br>Паз '+fmt(2.85*t+delta)+' × '+fmt(t+delta)+' мм<br>Разница по каждой оси '+fmt(delta)+' мм'
 ok=$('diam').checkValidity()&&R>0&&L[0]*R>32*r
 let sizes=L.map(widthOf)
 $('warn').textContent=!ok?'Увеличь диаметр макета или уменьши толщину рёбер. Пластинам не хватает места.':sizes.at(-1)>250?'Есть рёбра длиннее 250 мм. Для A1 уменьши макет.':''
 $('save').disabled=!ok;$('save').style.opacity=ok?1:.4
 if(!ok){$('bom').innerHTML='';$('title1').textContent='Проверь размеры';$('stats').textContent='';ctx.clearRect(0,0,canvas.width,canvas.height);return}
 parts=[...L.map(ribMesh),...H.map(plate)]
 $('bom').innerHTML=parts.map((_,i)=>'<button><span><i style="background:'+(colors[i]&&i<L.length?colors[i]:white)+'"></i>'+name(i)+'</span><span>'+(i<L.length?sizes[i].toFixed(2)+' мм':'Пластина · '+H[i-L.length][0].length+' паз.')+'</span><span>'+count(i)+' шт.</span></button>').join('')
 Array.from($('bom').children).forEach((b,i)=>b.onclick=()=>select(i));scene()
}
function count(i){return i<L.length?E.filter(e=>e[2]==i).length:2*I.filter(a=>a[0]==i-L.length).length}
function select(i){sel=i;exp=false;zoom=1;pitch=i<0?.39:1.16;yaw=i<0?.31:.08;scene()}
function scene(){
 if(!ok)return
 $('tag').textContent=f+'V  /  '+$('scale').value+'  /  '+(sel<0?'ПОЛУСФЕРА':'ДЕТАЛЬ '+name(sel))
 $('title1').textContent=sel<0?'Ø '+ +(2*R).toFixed(2)+' × '+ +R.toFixed(2)+' мм':(sel<L.length?'Ребро ':'Пластина ')+name(sel)
 $('stats').textContent=sel<0?E.length+' рёбер  ·  '+P.length+' узлов  ·  '+(E.length+2*P.length)+' дет.':sel<L.length?'Длина '+(widthOf(L[sel])).toFixed(2)+' мм':H[sel-L.length][0].length+' пазов · толщина '+(2*r)+' мм'
 $('explode').disabled=sel>=0;$('explode').classList.toggle('on',exp)
 Array.from($('bom').children).forEach((b,i)=>b.classList.toggle('sel',sel==i))
 let a=sel<0?assembly(exp?R*.10:0):[[sel,parts[sel]]]
 items=a.map(([k,t])=>[parseInt((k<L.length?colors[k]:white).slice(1),16),new Float32Array(t.flat(2))]);request()
}
function request(){if(!scheduled){scheduled=true;requestAnimationFrame(draw)}}
function draw(){
 scheduled=false;if(!ok)return
 if(anim){yaw+=.01;request()}
 let d=Math.min(devicePixelRatio,1.6),W=canvas.width=Math.max(1,Math.round(canvas.clientWidth*d)),B=canvas.height=Math.max(1,Math.round(canvas.clientHeight*d))
 let im=ctx.createImageData(W,B),pix=new Uint32Array(im.data.buffer),depth=new Float32Array(W*B).fill(-Infinity)
 let co=Math.cos(yaw),si=Math.sin(yaw),c=Math.cos(pitch),s=Math.sin(pitch),rib=sel>=0&&sel<L.length
 let rad=sel<0?(R+8*r)*(exp?1.12:1):rib?(widthOf(L[sel]))/2:14*r
 let scale=Math.min(W*.425,B*(sel<0?.33:.31))*zoom/rad,ox=W/2,oy=B*.54+(sel<0?.5*(1-Math.abs(s))*scale*R:0)
 function proj(x,y,z){return [ox+scale*(x*co-y*si),oy+scale*((x*si+y*co)*s-z*c)]}
 if(sel<0){
 ctx.strokeStyle='#80c0df24';ctx.lineWidth=d;ctx.beginPath()
 for(let i=-10;i<=10;i++){
 let n=R*i/10,l=Math.sqrt(Math.max(0,R*R-n*n))
 ctx.moveTo(...proj(n,-l,0));ctx.lineTo(...proj(n,l,0));ctx.moveTo(...proj(-l,n,0));ctx.lineTo(...proj(l,n,0))}
 ctx.stroke();ctx.beginPath();ctx.ellipse(ox,oy,scale*R,scale*R*Math.abs(s),0,0,Math.PI*2);ctx.strokeStyle='#96cce55a';ctx.stroke()
 }
 // Keep thin members readable in the full-scale preview only.
 if(sel<0 && 2*r*scale<1.4*d){
  const spread=0
  ctx.lineCap='round';ctx.lineWidth=2.5*d
  for(const [a,b,k] of E){
   const shift=mul(add(P[a],P[b]),.5*spread)
   ctx.strokeStyle=colors[k];ctx.beginPath()
   ctx.moveTo(...proj(...add(mul(P[a],R),shift)))
   ctx.lineTo(...proj(...add(mul(P[b],R),shift)))
   ctx.stroke()
  }
  ctx.fillStyle=white
  for(const point of P){
   ctx.beginPath();ctx.arc(...proj(...mul(point,R)),2.4*d,0,Math.PI*2);ctx.fill()
  }
 }
 let p=new Float64Array(9)
 for(let [rgb,T] of items)for(let i=0;i<T.length;i+=9){
 for(let j=0;j<9;j+=3){
 let x=T[i+j],y=T[i+j+1],z=T[i+j+2]
 
 let q=x*si+y*co
 p[j]=ox+scale*(x*co-y*si);p[j+1]=oy+scale*(q*s-z*c);p[j+2]=scale*(z*s+q*c)
 }
 let x=p[0],y=p[1],z=p[2],u=p[3]-x,v=p[4]-y,w=p[5]-z,a=p[6]-x,b=p[7]-y,g=p[8]-z
 let det=u*b-v*a;if(det<.00001)continue
 let nx=v*g-w*b,ny=w*a-u*g,nz=det,h=Math.sqrt(nx*nx+ny*ny+nz*nz)
 let light=.53+.6*Math.max(0,(-.36*nx-.76*ny+.54*nz)/h)+.12*(1-nz/h)
 let col=0xff000000|(Math.min(255,(rgb&255)*light)<<16)|(Math.min(255,((rgb>>8)&255)*light)<<8)|Math.min(255,(rgb>>16)*light)
 let left=Math.max(0,Math.ceil(Math.min(x,p[3],p[6]))),right=Math.min(W-1,Math.max(x,p[3],p[6])),end=Math.min(B-1,Math.max(y,p[4],p[7]))
 for(let Y=Math.max(0,Math.ceil(Math.min(y,p[4],p[7])));Y<=end;Y++)for(let X=left;X<=right;X++){
 let m=(X-x)*b-(Y-y)*a,n=(Y-y)*u-(X-x)*v
 if(m<0||n<0||m+n>det)continue
 let Z=z+(w*m+g*n)/det,k=Y*W+X
 if(Z>depth[k]){depth[k]=Z;pix[k]=col}
 }
 }
 let temp=document.createElement('canvas');temp.width=W;temp.height=B;temp.getContext('2d').putImageData(im,0,0);ctx.drawImage(temp,0,0)
}
const fingers=new Map()
function pinchDistance(){
 let [a,b]=fingers.values()
 return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
}
canvas.onpointerdown=e=>{
 if(fingers.size>=2)return
 canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)
 anim=false;$('spin').classList.toggle('on',false)
}
canvas.onpointermove=e=>{
 let old=fingers.get(e.pointerId);if(!old)return
 let before=fingers.size===2?pinchDistance():0
 fingers.set(e.pointerId,e)
 if(fingers.size===2){let after=pinchDistance();if(before>3&&after>3)magnify(after/before);return}
 yaw-=(e.clientX-old.clientX)*.009
 pitch=Math.max(-1.57,Math.min(1.57,pitch+(e.clientY-old.clientY)*.009));request()
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>fingers.delete(e.pointerId)
window.onblur=()=>fingers.clear()
function magnify(v){zoom=Math.max(.5,Math.min(12,zoom*v));request()}
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001))}
$('plus').onclick=()=>magnify(1.2);$('minus').onclick=()=>magnify(1/1.2)
$('reset').onclick=()=>select(sel);$('top').onclick=()=>{pitch=Math.PI/2;yaw=0;zoom=.84;request()}
$('spin').onclick=()=>{$('spin').classList.toggle('on',anim=!anim);request()}
$('explode').onclick=()=>{exp=!exp;scene()};$('all').onclick=()=>select(-1)
for(let b of $('freq').children)b.onclick=()=>{f=parseInt(b.textContent);$('freq').querySelector('.on').classList.remove('on');b.classList.add('on');sel=-1;zoom=1;build()}
for(let e of document.querySelectorAll('input,select'))e.oninput=build
window.onresize=request
function stl(tris){
 let data=new Uint8Array(84+50*tris.length),v=new DataView(data.buffer);v.setUint32(80,tris.length,true)
 tris.forEach(([a,b,c],i)=>{let n=unit(cross(sub(b,a),sub(c,a)));[...n,...a,...b,...c].forEach((q,j)=>v.setFloat32(84+i*50+4*j,q,true))});return data
}
function pack(){
 let files=parts.map((p,i)=>[name(i)+'_x'+count(i)+'.stl',stl(p.map(t=>t.map(([x,y,z])=>[x,y,z+r])))])
 let csv=(n,rows)=>files.push([n+'.csv',new TextEncoder().encode('\ufeff'+rows.map(a=>a.join(';')).join('\r\n'))])
 csv('Parts',[['Тип','Количество','Длина ребра мм','Пазы'],...parts.map((_,i)=>[name(i),count(i),i<L.length?(widthOf(L[i])).toFixed(3):'',i<L.length?'':H[i-L.length][0].length])])
 csv('Nodes',[['Номер','Тип','X мм','Y мм','Z мм'],...P.map((p,i)=>[i+1,name(L.length+I[i][0]),...p.map(v=>(v*R).toFixed(4))])])
 csv('Edges',[['От узла','До узла','Тип'],...E.map(([a,b,k])=>[a+1,b+1,name(k)])])
 files.push(['Assembly.stl',stl(assembly(0).flatMap(a=>a[1]))]);return zip(files)
}
function trialZip(){
 return zip(sample().map((p,i)=>[i?'Tab.stl':'Slots_010_015_020.stl',stl(p.map(t=>t.map(([x,y,z])=>[x,y,z+r]))) ]))
}
$('sample').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(trialZip());a.download='Fit-'+(2*r)+'mm-R'+$('dog').value+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
$('save').onclick=()=>{if(!ok)return;let a=document.createElement('a');a.href=URL.createObjectURL(pack());a.download='DomeCraft-'+f+'V-'+(R*2).toFixed(1)+'mm-G'+$('gap').value+'-R'+$('dog').value+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
build()
