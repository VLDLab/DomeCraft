from pathlib import Path
import json,sys,os,subprocess,zipfile
os.chdir(Path(__file__).resolve().parent)
s=Path('index.html').read_text(encoding='utf8')
db=json.loads(s.split('const db=')[1].split(';')[0])
for p,e,l,h,i in db.values():
 for group in h:del group[1:]
m=json.load(open('domecraft/plugin.json',encoding='utf8'))
props=m['runtime']['entries'][0]['input_schema']['properties']
defs={k:a['default'] for k,a in props.items()}
core='const defaults='+json.dumps(defs)+';\nconst db='+json.dumps(db,separators=(',',':'))+';\n'+s[s.index('const mul='):s.index('axis=[[1,0,0]')].rstrip().rstrip(',')+';\n'+Path('core.js').read_text(encoding='utf8')
code='import {run} from "craft:plugin/commands@0.1.0";\nconst budget=2200;\n'+core+Path('adapter.js').read_text(encoding='utf8')
Path('generated.js').write_text(code,encoding='utf8')
if '--js-only' in sys.argv:sys.exit()
if '--pack-only' not in sys.argv:
 tool=next(p/'node_modules/@bytecodealliance/jco/dist/jco.js' for p in [Path('.'),Path('..')] if (p/'node_modules/@bytecodealliance/jco/dist/jco.js').exists())
 subprocess.run(['node',str(tool),'componentize','generated.js','-w','api.wit','-o','domecraft/dome.wasm','-d','all'],check=True)
for xl in [False,True]:
 if xl:m['runtime']['limits']['host_calls']=2200
 with zipfile.ZipFile('DomeCraft-0.5.1'+('-XL' if xl else '')+'.zip','w',zipfile.ZIP_DEFLATED) as z:
  z.writestr('plugin.json',json.dumps(m,ensure_ascii=False))
  for n in ['dome.wasm','dome.svg']:z.write('domecraft/'+n,n)
