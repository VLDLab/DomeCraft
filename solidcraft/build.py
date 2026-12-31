"""Build the SolidCraft component and the two installation archives."""
import copy
import json
from pathlib import Path
import subprocess
import sys
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent


def read(path):
    return path.read_text(encoding="utf-8")


def manifest():
    return json.loads(read(HERE / "domecraft/plugin.json"))


def model_source(plugin):
    table = read(ROOT / "geometry-data.js").strip()
    if not table.startswith("const db=") or not table.endswith(";"):
        raise ValueError("Expected a geometry table in geometry-data.js")
    db = json.loads(table.removeprefix("const db=")[:-1])
    # The solid model builds its own faces. Keep only hub directions.
    for _, _, _, hubs, _ in db.values():
        for hub in hubs:
            del hub[1:]
    fields = plugin["runtime"]["entries"][0]["input_schema"]["properties"]
    defaults = {k: v["default"] for k, v in fields.items()}
    return (
        "const defaults=" + json.dumps(defaults) + ";\n"
        "const db=" + json.dumps(db, separators=(",", ":")) + ";\n"
        + read(ROOT / "vectors.js")
        + read(HERE / "core.js")
    )


def main():
    plugin = manifest()
    code = (
        'import {run} from "craft:plugin/commands@0.1.0";\nconst budget=2200;\n'
        + model_source(plugin)
        + read(HERE / "adapter.js")
    )
    (HERE / "generated.js").write_text(code, encoding="utf-8")
    if "--js-only" in sys.argv:
        return
    if "--pack-only" not in sys.argv:
        tool = Path("node_modules/@bytecodealliance/jco/dist/jco.js")
        jco = next((p / tool for p in (HERE, ROOT) if (p / tool).is_file()), None)
        if not jco:
            sys.exit("Run npm ci in solidcraft/ first")
        subprocess.run(["node", str(jco), "componentize", "generated.js",
                        "-w", "api.wit", "-o", "domecraft/dome.wasm",
                        "-d", "all"], cwd=HERE, check=True)
    for suffix in ("", "-XL"):
        config = copy.deepcopy(plugin)
        if suffix:
            config["runtime"]["limits"]["host_calls"] = 2200
        path = HERE / f"DomeCraft-{plugin['version']}{suffix}.zip"
        with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("plugin.json", json.dumps(config, ensure_ascii=False))
            for name in ("dome.wasm", "dome.svg"):
                archive.write(HERE / "domecraft" / name, name)


if __name__ == "__main__":
    main()
