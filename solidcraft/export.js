const fs=require('fs')
eval(fs.readFileSync('DomeCraft-CNC.html','utf8').split('<script>')[1].split('\ninit()')[0]+';[model,pages]=readPlan(params);console.log(pages.length,model.parts.map(q=>[q.label,q.w,q.h]));makeZip(params,pages,model).arrayBuffer().then(x=>fs.writeFileSync("CNC-2V.zip",new Uint8Array(x)))')
