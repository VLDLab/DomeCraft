function call(command,params){return JSON.parse(run(command,JSON.stringify(params)))}
function fail(field,reason){throw {tag:'invalid-input',val:{field,reason}}}
function place(x,y,z,o){return [0,1,2].flatMap(i=>[x[i],y[i],z[i],o[i]])}
function sketch(loops){
 const points=[{id:'origin',pos:[0,0],fixed:true}],curves=[],counters={p:0,a:0,l:0,c:0},outer=[]
 function pt(p){points.push({id:'p'+(++counters.p),pos:p.slice(0,2),fixed:false});return points.length-1}
 for(let loop of loops){
  if(loop.radius){curves.push({id:'c'+(++counters.c),type:'circle',c:pt([0,0]),r:loop.radius,construction:false});continue}
  const ids=loop.map(pt),lines=[]
  let area=0
  loop.forEach(([x,y,center],i)=>{
   let j=(i+1)%ids.length,a=ids[i],b=ids[j],id
   area+=x*loop[j][1]-y*loop[j][0]
   if(center){
    const prev=loop[(i+loop.length-1)%loop.length]
    // The arc must pass through the original square corner.
    if((x-center[0])*(y-prev[1])-(y-center[1])*(x-prev[0])<0)[a,b]=[b,a]
    id='a'+(++counters.a);curves.push({id,type:'arc',a,b,c:pt(center),construction:false})
   }else{id='l'+(++counters.l);curves.push({id,type:'line',a,b,construction:false})}
   lines.push(id)
  })
  if(loop===loops[0]||area>0)outer.push(lines)
 }
 return {data:{points,curves,counters,constraints:[]},outer}
}
function feature(f){
 const ret=call('timeline.add',{feature:f})
 if(ret.error)fail('geometry',f.name+' '+ret.error)
 return ret.feature
}
function makePart(part,parent,suffix){
 const n='DC-'+part.label+suffix,inst=call('component.create',{name:n,parent,activate:false,grounded:false}),component=inst.component
 for(const cut of [false,true]){
  if(cut&&!part.marks.length)continue
  const sk=sketch(cut?part.marks:part.loops)
  const id=feature({component,type:'sketch',name:n+(cut?' ID':' outline'),plane:{type:'offset',base:{type:'origin',name:'XY'},distance:(cut?1:-1)*part.z/2+' mm'},sketch:sk.data})
  const extrusion={component,type:'extrude',name:n+(cut?' engraving':' solid'),sketch:id,extent:{direction:cut?'negative':'positive',distance:(cut?Math.min(part.z*.12,1):part.z)+' mm',convention:'total_distance'},profiles:{type:'curves',loops:cut?sk.outer:[sk.outer[0]]},operation:cut?'cut':'new_body'}
  if(cut)extrusion.targets=[n];else extrusion.body_names=extrusion.requested_body_names=[n]
  feature(extrusion)
 }
 call('appearance.assign',{bodies:[n],color:part.color})
 return inst
}
function move(occurrence,to_matrix){call('occurrence.move',{occurrence,to_matrix,tolerance:.00001})}
function make(p){
 p={...defaults,...p}
 const d=design(p),{parts,f}=d,assembly=p.view==='Dome'
 let guides=[],plans=[],pageCount=0,sector,sectorUse=assembly
 if(assembly){
  for(let part of parts){
   let poses=[],top=[]
   for(let m of part.poses){
    if(Math.hypot(m[3],m[7])<1e-5)top.push(m)
    else{const a=Math.atan2(m[7],m[3])+.000013;if(a>=0&&a<2*Math.PI/5)poses.push(m)}
   }
   if(poses.length)plans.push({part,poses,sector:true})
   if(top.length)plans.push({part,poses:top,suffix:'-top'})
  }
 }else{
  let pages=packSheets(d,p);pageCount=pages.length
  if(p.page>pages.length)fail('page','Последний лист '+pages.length)
  const groups=new Map()
  let x0=0,y0=0,count=0,cols=d.wood?1:Math.ceil(Math.sqrt(pages.length))
  for(let page of p.page?[pages[p.page-1]]:pages){
   if(p.frames){
    let W=page.W,H=page.H,size=Math.min(W,H)*.012
    guides.push([[x0,y0],[x0+W,y0],[x0+W,y0+H],[x0,y0+H]],...marking(String(p.page||count+1),size,x0+W/2,y0+H+5*size,0))
   }
   for(let {part,x,y,rotate} of page.items){
    if(!groups.has(part))groups.set(part,[])
    groups.get(part).push(rotate?[0,-1,0,x0+x,1,0,0,y0+y,0,0,1,part.z/2]:[1,0,0,x0+x,0,1,0,y0+y,0,0,1,part.z/2])
   }
   count++;x0+=page.W+20;if(count%cols===0){x0=0;y0-=page.H*1.14}
  }
  plans=[...groups].map(([part,poses])=>({part,poses}))
 }
 const calls=plans.reduce((n,g)=>n+(assembly?2*g.poses.length:g.poses.length+1)+(g.suffix&&plans.some(q=>q.sector&&q.part===g.part)?0:(p.mark?5:3)),assembly?9:0)
 if(calls>budget)fail('page','Нужно '+calls+' вызовов. Выберите один лист или пакет XL.')
 if(sectorUse)sector=call('component.create',{name:'DC-72deg',activate:false,grounded:false})
 const masters=new Map()
 for(let g of plans){
  let ref=masters.get(g.part)
  const first=ref?call('occurrence.copy',{component:ref.component,parent:0}):makePart(g.part,g.sector?sector.component:0,g.suffix||'')
  masters.set(g.part,first)
  g.poses.forEach((m,i)=>{
   if(!assembly&&i&&m[0]===1&&g.poses[0][0]===1){
    call('occurrence.copy',{occurrence:first.occurrence,translate:[m[3]-g.poses[0][3],m[7]-g.poses[0][7],0]})
    return
   }
   const inst=i?call('occurrence.copy',{occurrence:first.occurrence,parent:g.sector?sector.component:0}):first
   move(inst.occurrence,m)
  })
 }
 if(sectorUse)for(let i=1;i<5;i++){
  const c=Math.cos(i*2*Math.PI/5),s=Math.sin(i*2*Math.PI/5)
  move(call('occurrence.copy',{component:sector.component}).occurrence,[c,-s,0,0,s,c,0,0,0,0,1,0])
 }
 if(guides.length){
  for(let i=0;i<guides.length;i+=90)feature({type:'sketch',name:'DC - Layout '+(i/90+1),plane:{type:'origin',name:'XY'},sketch:sketch(guides.slice(i,i+90)).data})
 }
 return {frequency:f,diameter_mm:2*d.R,pieces:plans.reduce((n,g)=>n+g.poses.length*(g.sector?5:1),0),pages:pageCount}
}
export const entry={execute(id,input){return JSON.stringify(make(JSON.parse(input)))}}
