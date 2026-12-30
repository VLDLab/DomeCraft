<!doctype html><html lang="ru"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>DomeCraft · Раскрой</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#101920;color:#e3f1f4;font:14px system-ui}header,nav{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{padding:18px 4%;border-bottom:1px solid #344550}b{font-size:22px}span,small{color:#bafa85}main{display:grid;grid-template-columns:310px 1fr;gap:28px;padding:24px 4%}section{min-width:0}aside{display:grid;grid-template-columns:1fr 1fr;gap:13px;align-content:start}label{color:#9fb8c3;font-size:12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px}input,select,button{min-width:0;background:#1d3039;color:white;font:inherit;font-size:14px;border:1px solid #405662;border-radius:7px;padding:9px}button{cursor:pointer}input,aside select{width:100%}button:hover{border-color:#bafa85}#download{font-weight:700;color:#102017;background:#bafa85;margin-left:auto}button:disabled{opacity:.4}#art{background:#1a2a34;border:1px solid #314751;border-radius:12px;margin:16px 0;padding:14px}svg{display:block;width:100%;max-height:50vh}p{color:#b4cbd5;line-height:1.5}table{border-collapse:collapse;width:100%;text-align:left}td,th{padding:7px;border-bottom:1px solid #33414a}#status{font-size:19px;font-weight:600}#bad{color:#ffb878}em{font-style:normal;color:#ffbe7b} @media(max-width:780px){main{grid-template-columns:1fr}aside{grid-template-columns:repeat(3,minmax(0,1fr))}#download{margin:0}}
</style>
<header><b>Dome<span>Craft</span></b><small>0.5 / ЧПУ</small> Раскрой по заготовкам</header>
<main><aside id=controls></aside><section>
<nav><button id=prev>←</button><select id=sheetId></select><button id=next>→</button><button id=download>Скачать все DXF и CSV</button></nav>
<p id=bad></p><div id=status></div><div id=art></div><p>Синий — внешний рез · <span>Зелёный — пазы и отверстия</span> · <em>Оранжевый — маркировка</em></p><table id=list></table>
<p>Размеры в мм. Для рёбер сохраняется продольная ориентация. Раскладка рядами без оптимизации расхода. Слой STOCK служит для справки. В CAM назначь компенсацию и проверь контуры, фрезу, прижимы, перемычки и траектории. Для гравировки нужен подходящий инструмент.</p>
<p><em>Эскиз, без расчёта несущей способности.</em> Указанные сечения и зазоры служат для демонстрации. Не используй комплект для строительства без проверки проекта конструктором.</p></section></main>
<script>
CORE_HERE
const fields=FIELDS_HERE
function fail(k,message){throw Error(message)}
const el=id=>document.getElementById(id)
let params={...defaults,mode:'CNC',scale:'1:1'},pages=[],model
function readPlan(p){let d=design(p);return [d,packSheets(d,p)]}
function entities(page){
 const all=[['STOCK',[[0,0],[page.W,0],[page.W,page.H],[0,page.H]]]]
 for(const {part,x,y} of page.items){
  for(const [i,l] of [...part.loops,...part.marks].entries()){
   const layer=i===0?'OUTER':i<part.loops.length?'INNER':'MARK'
   if(l.radius){all.push([layer,{x,y,r:l.radius}]);continue}
   all.push([layer,l.map(([a,b,c],k)=>{
    const prev=l[(k+l.length-1)%l.length]
    let bulge=c?((a-c[0])*(b-prev[1])-(b-c[1])*(a-prev[0])<0?-1:1):0
    return [a+x,b+y,bulge]
   })])
  }
 }
 return all
}
function dxf(page){
 const a=[],push=(...s)=>a.push(...s),round=v=>+v.toFixed(7)
 push(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',70,5)
 for(const [n,i] of Object.entries({'0':7,INNER:3,OUTER:5,MARK:30,STOCK:8}))push(0,'LAYER',2,n,70,0,62,i,6,'CONTINUOUS')
 push(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES')
 for(const [layer,l] of entities(page)){
  if(l.r){push(0,'CIRCLE',8,layer,10,round(l.x),20,round(l.y),30,0,40,round(l.r));continue}
  push(0,'POLYLINE',8,layer,66,1,10,0,20,0,30,0,70,1)
  for(const [x,y,b] of l)push(0,'VERTEX',8,layer,10,round(x),20,round(y),30,0,42,b||0)
  push(0,'SEQEND',8,layer)
 }
 push(0,'ENDSEC',0,'EOF');return a.join('\r\n')+'\r\n'
}
function makeZip(p,pages,model){
 const bytes=s=>new TextEncoder().encode(s),rows=['Sheet;Part;Quantity;StockLength_mm;StockWidth_mm;Thickness_mm;BlankX_mm;BlankY_mm']
 const files=pages.map((page,i)=>{
  const names=[...new Set(page.items.map(e=>e.part))]
  for(const q of names)rows.push([i+1,q.label,page.items.filter(e=>e.part===q).length,page.W,page.H,q.z,q.w.toFixed(3),q.h.toFixed(3)].join(';'))
  return [String(i+1).padStart(3,'0')+(page.hub?'_plates':'_ribs')+'.dxf',bytes(dxf(page))]
 })
 files.push(['stock.csv',bytes(rows.join('\r\n'))],['settings.json',bytes(JSON.stringify(p,null,2))],['READ-ME.txt',bytes('Design study only, NOT approved for construction. Units mm. STOCK = reference only. MARK = shallow engraving with a separate tool. INNER = apertures, OUTER = part boundaries. Verify profiles, cutter compensation, workholding and clearances before CAM. No structural checks, anchors, foundation or fastening design included.')])
 return zip(files)
}
function show(){
 const i=+el('sheetId').value,page=pages[i];if(!page)return
 el('prev').disabled=!i;el('next').disabled=i===pages.length-1
 el('status').textContent=(page.hub?'Пластины':'Рёбра')+' · '+page.W+' × '+page.H+' × '+page.items[0].part.z+' мм · '+page.items.length+' шт.'
 const colors={INNER:'#bafa85',OUTER:'#69cdfb',MARK:'#ffa75e',STOCK:'#648597'}
 let html='<svg viewBox="-8 -8 '+(page.W+16)+' '+(page.H+16)+'"><g fill="none" transform="translate(0 '+page.H+') scale(1 -1)">'
 for(let [layer,l] of entities(page)){
  const attrs=' stroke="'+colors[layer]+'" stroke-width="'+(layer==='MARK'?.8:1.3)+'" vector-effect="non-scaling-stroke"'
  if(l.r){html+='<circle cx="'+l.x+'" cy="'+l.y+'" r="'+l.r+'"'+attrs+'/>';continue}
  let path='M'+l[0][0]+','+l[0][1]
  l.forEach(([x,y,b],k)=>{const [u,v]=l[(k+1)%l.length],r=Math.hypot(u-x,v-y)/2;path+=(b?' A'+r+' '+r+' 0 0 '+(b>0?1:0)+' ':' L')+u+' '+v})
  html+='<path d="'+path+'Z"'+attrs+'/>'
 }
 el('art').innerHTML=html+'</g></svg>'
}
function update(){
 try{
  for(let input of el('controls').querySelectorAll('select,input')){
   if(!input.checkValidity())fail('','Проверь поле «'+fields[input.id].title+'»')
   params[input.id]=input.type==='number'?+input.value:input.id==='mark'?input.value==='1':input.value
  }
  ;[model,pages]=readPlan(params)
  el('bad').textContent='';el('download').disabled=false
  el('sheetId').innerHTML=pages.map((p,i)=>'<option value="'+i+'">Лист '+(i+1)+' / '+pages.length+'</option>').join('')
  el('list').innerHTML='<tr><th>Тип</th><th>Шт.</th><th>Габарит детали, мм</th></tr>'+model.parts.map(q=>'<tr><td>'+q.label+'</td><td>'+q.poses.length+'</td><td>'+q.w.toFixed(1)+' × '+q.h.toFixed(1)+' × '+q.z+'</td></tr>').join('')
  show()
 }catch(e){pages=[];el('download').disabled=true;el('bad').textContent=e.message;for(const k of ['sheetId','list','status','art'])el(k).innerHTML=''}
}
function init(){
 for(const key of ['diameter','frequency','scale','board','depth','plate','tool','gap','length','width','sheet','space','margin','mark']){
  let f=fields[key],opts=f.enum||(key==='mark'?['1','0']:null)
  let label=document.createElement('label');label.textContent=f.title.replace('CNC · ','')
  let input=document.createElement(opts?'select':'input');input.id=key
  if(opts)input.innerHTML=opts.map(a=>'<option value="'+a+'">'+(key==='mark'?(a==='1'?'Да':'Нет'):a)+'</option>').join('')
  else{input.type='number';input.step='any';input.min=f.minimum;input.max=f.maximum;input.required=true}
  input.value=key==='mark'?'1':params[key];input.onchange=update;label.append(input);el('controls').append(label)
 }
 el('sheetId').onchange=show;el('prev').onclick=()=>{el('sheetId').selectedIndex--;show()};el('next').onclick=()=>{el('sheetId').selectedIndex++;show()}
 el('download').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(makeZip(params,pages,model));a.download='DomeCraft-CNC-'+model.f+'V.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
 update()
}
init()
</script></html>
