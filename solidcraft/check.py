import json,subprocess,sys,os
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
cli=os.environ.get("SC","../cli66")
for k in sys.argv[1:]:
 xl=k=='6'
 flags=[]
 if xl:
  Path('limits.json').write_text('{"max_host_calls":2200}')
  flags=['--plugin-limits','limits.json']
 filename='DomeCraft-0.5.1'+('-XL' if xl else '')+'.zip'
 ck=json.loads(subprocess.check_output([cli,*flags,'plugin','check',filename,'--json']))
 assert ck['ok'] and not ck['problems'],ck['problems']
 base=Path('run'+k).absolute()
 base.mkdir(exist_ok=True)
 def cmd(n,**kw):return dict(command='plugin.'+n,params=kw)
 p={n:x['default'] for n,x in ck['entries'][0]['input_schema']['properties'].items()}
 if k in ['C','W']:p.update(mode='CNC',scale='1:1')
 if k in ['L','W']:p.update(view='Layout',page=0)
 if k in ['4','6']:p.update(frequency=k)
 a=[cmd('install',path=str(Path(filename).absolute()),replace=True),cmd('run',path=str(base/'domecraft'),entry='dome',approval=ck['approval'],params=p)]
 result=subprocess.run([cli,*flags,'--plugins-dir',str(base),'run','-','--save','Ready'+k+'.scasm','--results'],text=True,capture_output=True,input=json.dumps(a))
 print(k,result.returncode,result.stderr[-420:],result.stdout[-430:],flush=True)
