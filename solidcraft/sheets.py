from pathlib import Path
import json
js=Path('generated.js').read_text(encoding='utf8')
web=Path('index.html').read_text(encoding='utf8')
s=js[js.index('const defaults='):js.index('function call(')]+next(l for l in js.splitlines() if l.startswith('function place('))+'\n'+web[web.index('function zip('):web.index('function pack(')]
fields=json.load(open('domecraft/plugin.json',encoding='utf8'))['runtime']['entries'][0]['input_schema']['properties']
Path('DomeCraft-CNC.html').write_text(Path('sheets.tpl').read_text(encoding='utf8').replace('CORE_HERE',s).replace('FIELDS_HERE',json.dumps(fields,ensure_ascii=False)),encoding='utf8')
