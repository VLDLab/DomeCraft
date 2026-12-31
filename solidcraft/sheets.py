"""Build the standalone CNC sheet tool without parsing the web page."""
import json

from build import HERE, ROOT, manifest, model_source, read

plugin = manifest()
fields = plugin["runtime"]["entries"][0]["input_schema"]["properties"]
source = model_source(plugin) + read(ROOT / "zip.js")
html = read(HERE / "sheets.tpl").replace("CORE_HERE", source).replace(
    "FIELDS_HERE", json.dumps(fields, ensure_ascii=False)
)
(HERE / "DomeCraft-CNC.html").write_text(html, encoding="utf-8")
